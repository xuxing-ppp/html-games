// Seeded 60 Hz extraction runs using real combat, collection and upgrade choices.
const {load,state,step}=require('./combat_harness');
const assert=require('node:assert/strict');
function simulate(core,weapon,seed,difficulty,full){
  const SV=load(undefined,seed,['transit']);
  const s=state(SV,{difficulty,weapon}),R=SV.Transit;
  R.init(s,core);
  SV.Game.onXP=()=>{
    while(!s.dead&&s.xp>=s.xpNext){
      s.xp-=s.xpNext;s.level++;s.xpNext=SV.Config.CURVES.xpForLevel(s.level);
      const choices=SV.Upgrades.rollChoices(s);
      SV.Upgrades.apply(s,SV.Auto.pickUpgrade(s,choices)||choices[0]);
    }
  };
  let linked=0,firstTrain=null,fullAt=null;
  const T=SV.Config.TRANSIT;
  for(let i=0;i<T.limit*60&&!s.dead;i++){
    step(SV,s);
    const n=R.count(s.city);
    if(n>linked){
      linked=n;
      if(n===4)fullAt=Math.ceil(s.time);
      if(n===2&&full)R.cycle(s);
    }
    if(R.canBoard(s)&&!s.dead){
      if(!firstTrain)firstTrain=Math.ceil(s.time);
      if(!full||n===T.points.length&&s.time>=T.limit/2||s.city.final){
        assert.ok(R.board(s));
        break;
      }
    }
  }
  assert.ok(Number.isFinite(s.player.hp)&&Number.isFinite(R.score(s)));
  assert.ok(s.enemies.length<=SV.Config.CONST.MAX_ENEMIES+4);
  const won=s.city.status==='aboard';
  return {core,weapon,seed,difficulty,full,linked,firstTrain,fullAt,won,seconds:Math.round(s.time),hp:Math.round(s.player.hp),kills:s.kills,level:s.level};
}
const quick=process.argv.includes('--quick');
for(const difficulty of quick?['normal']:['chill','normal','hard','nightmare']){
  const seeds=process.argv.includes("--audit")?[4732,4744,10885,26468]:[4732];
  for(const seed of seeds)for(const weapon of quick?['blade','missile']:['blade','missile','aura']){
    for(const full of [false,true]){
      for(let core=0;core<3;core++){
        const row=simulate(core,weapon,seed,difficulty,full);
        console.log(JSON.stringify(row));
      }
    }
  }
}
