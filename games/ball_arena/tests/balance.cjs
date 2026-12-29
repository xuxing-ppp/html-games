// Optional, slow combat benchmark. Keep the opponents and seeds fixed when tuning.
const assert=require('node:assert/strict');
const {ArenaForge:F,ForgeBoard:G,BallBattle:B}=require('./load.cjs').load();
const sample=[
 'arenaSpring','arenaBattery','arenaBubble','arenaBoomerang','oldWoodMaster','steelCoil','arenaCourier','arenaPainter',
 'arenaRiveter','rubberBand','starfield','loom','cactusV2','oldModel','billiards','guzheng',
 'windmill','vcd','spear','hiveV2','grenade','gunnerX','embroideryNeedle','blitz'
];
const totals={};
function game(id,seed,forgeA,layout){
 const sim=F.battle(F.trialState(id),seed,{forgeA,layout});
 try{
  while(!sim.done)sim.step();
  assert.ok(sim.engine.game.balls.every(b=>Number.isFinite(b.x+b.y+b.hp)),id);
  return sim.winner==='left'?1:sim.winner==='draw'?.5:0;
 }finally{sim.dispose();}
}
function add(k,points){
 const t=totals[k]??={games:0,score:0};
 t.games++;t.score+=points;
}
if(process.argv.includes('--all-roles')){
 const names=Object.keys(G.layouts);
 for(const [i,d] of B.ballRegistry.listByRosterType('normal').entries()){
  add('all',game(d.id,8251+i,F.presets[i%4],G.preset(names[i%4])));
 }
}else{
 for(const weapon of Object.keys(F.parts.weapon)){
  for(const special of Object.keys(F.parts.special)){
   for(const passive of Object.keys(F.parts.passive)){
    const d={...F.base,weapon,special,passive};
    while(F.cost(d)>100)d.life--;
    for(const [i,id] of sample.entries()){
     const points=game(id,8765+i,d);
     for(const key of ['all',weapon,passive,special])add(key,points);
    }
   }
  }
  console.log(weapon,totals[weapon]);
 }
}
console.table(totals);
