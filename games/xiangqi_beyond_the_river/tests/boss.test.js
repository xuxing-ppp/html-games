'use strict';
const {test}=require('node:test'),A=require('node:assert/strict'),G=require('../game/engine');

function boss(chapter,turn=1){
 const s=G.newRun({school:'finger',seed:17});
 const node=s.maps[chapter-1].find(n=>n.type==='boss');
 s.chapter=chapter;s.row=node.row;s.nodeId=node.id;s.completed=12*chapter-1;
 G.setup(s,node);
 s.turn=turn;s.enemies=s.enemies.slice(0,1);s.formation=null;
 s.board.fill('floor');s.mask.fill(true);s.props=[];s.fieldPlan=null;s.shrines=[];
 Object.assign(s.hero,{x:3,y:4});Object.assign(s.beacon,{x:2,y:4});
 Object.assign(s.enemies[0],{x:3,y:1});
 G.refresh(s,true);
 return s;
}

test('千机侯的枢提前标出十字，击碎发招的枢可躲过冲击',()=>{
 const s=boss(2,5);
 // The previous volley lost one core. The replacement now fires.
 s.props.push({id:'old',kind:'core',owner:s.enemies[0].id,x:0,y:1,hp:6,ttl:99});
 G.refresh(s);
 const preview=s.enemies[0].intent.future[0];
 const ready=G.endTurn(s),e=ready.enemies[0];
 A.notEqual(e.charge.source,'old');
 A.deepEqual(e.charge.cells,preview.cells);
 A.deepEqual(e.intent.cells,preview.cells);
 A.ok(preview.cells.every(q=>q.x===s.hero.x||q.y===s.hero.y));
 A.equal(G.forecast(ready).loss,9);
 ready.props=ready.props.filter(q=>q.id!==e.charge.source);
 G.refresh(ready);
 A.equal(e.intent.label,'强招已拆');
 A.equal(G.forecast(ready).loss,0);
});

test('断河预告锁住侠灯两线，迁灯与行步共享行动，重叠只扣一次',()=>{
 const s=boss(3,3),future=s.enemies[0].intent.future[0];
 A.ok([s.hero,s.beacon].every(p=>future.cells.some(q=>G.same(q,p))));
 const ready=G.endTurn(s);
 A.deepEqual(ready.enemies[0].intent.cells,future.cells);
 const strike=state=>G.executeEnemy(state,state.enemies[0].id);
 A.equal(ready.hero.hp-strike(ready).hero.hp,12);
 const moved=G.act(ready,'beaconMove',1,4);
 A.ok(moved.ok);
 A.deepEqual(moved.state.enemies[0].intent.cells,future.cells);
 A.equal(moved.state.freeMove,false);
 A.equal(moved.state.hero.hp-strike(moved.state).hero.hp,12);
});

test('棋主半血后预告和实际車馬次序一致',()=>{
 for(const t of [1,2]){
  const s=boss(3,t),e=s.enemies[0];e.hp=e.maxHp/2;
  G.refresh(s,true);
  A.equal(e.plan.kind,t===1?'knight':'rook');
  A.equal(e.intent.label,t===1?'馬占势':'車压阵');
  A.equal(G.D.bossCycle(e)[t-1],e.intent.label);
 }
});

test('封脉或绝技命中破绽仍只算一次，松纹剑每回合只加一次伤害',()=>{
 for(const first of [0,'ultimate']){
  const s=boss(2),e=s.enemies[0];
  Object.assign(s.hero,e.intent.weak[0]);
  s.beacon=null;s.momentum=4;s.hand=['seal','seal'].map(k=>G.J.card(s,k));s.relics=['sword'];
  const a=G.act(s,first,e.x,e.y);A.ok(a.ok);
  A.equal(a.state.enemies[0].breakHits,1);
  A.equal(a.state.enemies[0].cancelled,false);
  A.equal(e.hp-a.state.enemies[0].hp,first===0?4:8);
  const b=G.act(a.state,0,e.x,e.y);A.ok(b.ok);
  A.equal(b.state.enemies[0].cancelled,true);
  A.equal(a.state.enemies[0].hp-b.state.enemies[0].hp,4); // 2伤，留穴的1枚穴印另加2。
 }
});

test('第三章首领倒下直接结局，保留试招与战果，不再生成用不到的选项',()=>{
 const s=boss(3),e=s.enemies[0];
 Object.assign(e,{x:3,y:3,hp:1});G.refresh(s,true);
 s.hand=[G.J.card(s,'jab')];s.trial={kind:0,feats:[],paid:0};
 const done=G.act(s,0,3,3).state;
 A.equal(done.phase,'victory');A.equal(done.completed,36);A.equal(done.kills,1);
 A.equal(done.reward,null);A.equal(done.rng,s.rng);
 A.equal(done.trial.complete,true);A.equal(done.trial.paid,8);
 A.ok(G.validSave(G.clone(done)));A.equal(G.next(done),done);
 A.deepEqual(G.endTurn(done),done);
});

test('惊堂木只强化第一次碰撞，连推仍保留基础碰撞伤害',()=>{
 const s=boss(2,4),e=s.enemies[0];
 Object.assign(e,{x:3,y:3});s.board[2*s.width+3]='wall';G.refresh(s,true);
 s.hand=['push','push'].map(k=>G.J.card(s,k));s.relics=['impact'];
 const first=G.act(s,0,3,3).state,second=G.act(first,0,3,3).state;
 A.equal(e.hp-first.enemies[0].hp,6);
 A.equal(first.enemies[0].hp-second.enemies[0].hp,4);
});
