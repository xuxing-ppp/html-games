const {test}=require('node:test');
const assert=require('node:assert/strict');
const {ArenaForge:F,ArenaLeague:L,BallBattle:B,ForgeBoard:G}=require('./load.cjs').load();

test('workshop data stays inside its budget and private roster',()=>{
 const count=B.ballRegistry.list().length;
 const d=F.blueprint({name:'  试作  ',paint:'8'.repeat(169),weapon:'__proto__',life:900,speed:-1});
 assert.equal(d.name,'试作');
 assert.equal(d.paint.length,169);
 assert.equal(d.weapon,F.base.weapon);
 assert.equal(d.life,8);
 assert.equal(d.speed,0);
 assert.equal(F.blueprint({paint:'red'}).paint,undefined);
 for(const preset of F.presets)assert.ok(F.cost(preset)<=100);
 assert.throws(()=>F.privateRegistry({forgeA:{...F.base,power:8}}),/100/);
 assert.equal(F.privateRegistry({forgeA:F.base,forgeB:{...d,life:4}}).list().length,count+2);
 assert.equal(B.ballRegistry.list().length,212);
 assert.ok(!B.ballRegistry.list().some(v=>v.id.startsWith('forge')));
});

test('two private builds and each board reproduce the same fixed-step history',()=>{
 for(const [i,title] of Object.keys(G.layouts).entries()){
  const layout=G.preset(title);
  assert.equal(JSON.stringify(G.read(layout)),JSON.stringify(layout));
  const both=[1,2].map(()=>F.battle(F.trialState('forgeB'),731+i,{
   forgeA:F.presets[i],forgeB:F.presets[(i+1)%4],layout
  }));
  for(const sim of both)for(let n=0;n<480;n++)sim.step();
  const values=sim=>sim.engine.game.balls.map(b=>[b.hp,b.x,b.y,b.vx,b.vy]);
  assert.deepEqual(values(both[0]),values(both[1]));
  both.forEach(s=>s.dispose());
 }
});

test('paired portals, collision and five-second replay wall remember hits after expiry',()=>{
 const items=G.read([{kind:'portal',x:40,y:40},{kind:'portal',x:41,y:40},
  {kind:'portal',x:185,y:185},{kind:'unknown',x:80,y:40}]);
 assert.equal(items.length,2);
 const sim=F.battle(F.trialState('forgeB'),8,{forgeA:F.base,forgeB:F.base,layout:items});
 const field=sim.mechanisms.workshop,ball=sim.engine.game.teams[0].balls[0];
 Object.assign(ball,{x:40,y:40,vx:140,vy:0});
 field.step(.01);field.step(.01);
 assert.equal(ball.x,185);
 field.line({x1:120,y1:80,x2:120,y2:150});
 Object.assign(ball,{x:115,y:110});
 field.step(.01);
 assert.equal(ball.vx,-140);
 assert.equal(field.hits,1);
 field.step(5);
 assert.equal(field.stroke,null);
 assert.equal(field.hits,1);
 sim.dispose();
});

test('season restores a signed creation, trains within limits and credits each match once',()=>{
 let run=L.create(908);
 run.star=F.presets[0];
 for(const id of ['forgeA',...run.draft.slice(0,2)])L.sign(run,id);
 L.kickoff(run);
 for(let week=0;week<3;week++){
  L.train(run,'forgeA');
  run=L.restore(JSON.stringify(run));
  assert.equal(run.levels.forgeA,week+1);
  const {state,seed,workshop}=L.next(run);
  const sim=F.battle(state,seed,workshop);
  assert.equal(sim.engine.game.teams[0].balls[0].maxHp,104+week*4);
  while(!sim.done)sim.step();
  const outcome=L.result(sim.engine);
  sim.dispose();
  assert.ok(L.finish(run,week,outcome));
  assert.equal(L.finish(run,week,outcome),false);
 }
 assert.equal(run.archive.length,1);
 assert.ok(run.archive[0].champions.length>=1);
 assert.ok(L.table(run).every(t=>t.w+t.l+t.d===3));
 const next=L.create(914,run);
 assert.equal(next.levels.forgeA,2);
 assert.equal(next.season,2);
 assert.equal(next.archive.length,1);
 next.signed=['not-a-role'];
 assert.equal(L.restore(JSON.stringify(next)),null);
});
