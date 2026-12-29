import test from 'node:test';
import assert from 'node:assert/strict';
import {loadProfile, driftKey, equip, buildSpec, series, pendingCup, scoreStage, CUPS} from '../src/features/career.js';
import {CARS} from '../src/config.js';

test('club coins carry over and purchases charge once',()=>{
  const p=loadProfile({coins:80,records:{legacy:42},races:4});
  assert.equal(equip(p,'model',3),false);
  assert.equal(equip(p,'model',1),true);
  assert.ok(equip(p,'model',0)&&equip(p,'model',1));
  assert.equal(p.coins,35);
  assert.equal(equip(p,'part',2),true);
  assert.deepEqual(loadProfile(JSON.parse(JSON.stringify(p))),p);
  assert.equal(p.coins,5); assert.equal(p.records.legacy,42);
});
test('drift keeps the highest legacy score across laps and AI, separately per setup',()=>{
  const old={
    'arcade-v4:8:drift:0:0:normal:3':5250,
    'arcade-v4:8:drift:0:0:hard:2':5123,
    'arcade-v4:8:drift:0:0:novice:5:1:2:0':6000,
    'arcade-v4:8:drift:0:0:easy:1:1:2:0':6300,
    'arcade-v4:8:drift:0:1:normal:3':7000,
    'arcade-v4:8:drift:1:0:normal:3':7100,
    'arcade-v4:9:drift:0:0:normal:3':7200,
    'arcade-v4:8:race:0:0:normal:3':44.6
  };
  const {records}=loadProfile({records:{...old}});
  for(const [key,score] of Object.entries(old))assert.equal(records[key],score);
  assert.equal(records[driftKey(8,0,0)],5250);
  assert.equal(records[driftKey(8,0,0,1,2)],6300);
  assert.equal(records[driftKey(8,0,0,1,0)],undefined);
  assert.equal(records[driftKey(8,0,1)],7000);
  assert.equal(records[driftKey(8,1,0)],7100);
  assert.equal(records[driftKey(9,0,0)],7200);
  records[driftKey(8,0,0)]=8000;
  assert.equal(loadProfile({records}).records[driftKey(8,0,0)],8000);
});
test('the tune stacks with chassis, part and surface',()=>{
  const stock=buildSpec(0,CARS[0],0,0),ice=buildSpec(0,CARS[0],0,2);
  assert.ok(ice.grip<stock.grip&&ice.slip>stock.slip);
  assert.deepEqual(buildSpec(2,CARS[1],2,2),buildSpec(2,CARS[1],2,0));
  assert.ok(buildSpec(1,CARS[0],1,0).accel>stock.accel);
  assert.ok(buildSpec(3,CARS[0],3,0).boost>stock.boost);
});
test('cup progress survives reload by cup and player count, awards the best human',()=>{
  const p=loadProfile(null),ranks=[8,1,2,3,4,5,6,7];
  assert.equal(new Set(CUPS.flatMap(c=>c.tracks)).size,12);
  scoreStage(p,'2p',ranks);
  assert.equal(series(p,'1p').stage,0);
  p.cup=2;assert.equal(series(p,'2p').stage,0);p.cup=0;
  const saved=loadProfile(JSON.parse(JSON.stringify(p)));
  assert.equal(series(saved,'2p').stage,1);
  scoreStage(saved,'2p',ranks);
  const result=scoreStage(saved,'2p',ranks);
  assert.equal(result.place,1);assert.equal(result.prize,CUPS[0].prize);
  assert.equal(result.board[0].total,45);
  assert.equal(series(saved,'2p').stage,0);assert.equal(saved.coins,70);
  for(let i=0;i<3;i++)assert.equal(scoreStage(saved,'2p',ranks).prize,'');
  assert.equal(saved.trophies[0],1);
});
test('tied points use latest finish, damaged profiles recover',()=>{
  const p=loadProfile({cup:99,model:-1,cups:{'1p-0':{stage:2,scores:[45]}},coins:-123});
  assert.deepEqual(series(p,'1p').scores,Array(8).fill(0));
  scoreStage(p,'1p',[1,2,3,4,5,6,7,8]);
  const r=scoreStage(p,'1p',[2,1,3,4,5,6,7,8]);
  assert.equal(r.place,2);assert.equal(p.coins,0);
});

test('resume offers an unfinished cup and identifies both the stage and player count',()=>{
  const p=loadProfile(null), ranks=[1,2,3,4,5,6,7,8];
  assert.equal(pendingCup(p,'1p'),null);
  scoreStage(p,'2p',ranks);p.cup=2;
  assert.deepEqual(pendingCup(p,'1p'),{players:'2p',cup:0,stage:1});
  scoreStage(p,'1p',ranks);scoreStage(p,'1p',ranks);
  assert.deepEqual(pendingCup(p,'1p'),{players:'1p',cup:2,stage:2});
  scoreStage(p,'1p',ranks);
  assert.deepEqual(pendingCup(p,'1p'),{players:'2p',cup:0,stage:1});
  assert.equal(p.cup,2);
});
