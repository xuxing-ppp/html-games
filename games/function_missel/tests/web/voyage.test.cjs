const {test}=require('node:test');
const assert=require('node:assert/strict');
const Orbit=require('../../web/orbit.js');
const Rift=require('../../web/rift.js');
const Voyage=require('../../web/voyage.js');

test('legacy score tables continue at the first gap, including prior expedition wins',()=>{
  const orbit=Array(9).fill(2), rift=Array(9).fill(3);
  orbit[8]=0;rift[3]=0;
  let progress=Voyage.progress(orbit,rift);
  assert.equal(progress.next,8);
  assert.equal(progress.done,16);
  assert.equal(progress.stars,40);
  orbit[8]=1;
  assert.equal(Voyage.progress(orbit,rift).next,12);
  rift[3]=1;
  assert.equal(Voyage.progress(orbit,rift).complete,true);
  assert.equal(Voyage.total,orbit.length+rift.length);
  assert.equal(Voyage.number(Rift.create(-1,[[0,12,0]])),-1);
  for(let i=0;i<Voyage.total;i++) assert.ok(Voyage.title(i));
});

test('guidance completes all missions, retaining broken rocks, persistent targets and boss phases across reloads',()=>{
  for(let n=0;n<Voyage.total;n++) {
    const rift=n>=9, engine=rift?Rift:Orbit;
    const create=()=>engine.create(n%9);
    let g=create();
    for(let shot=0;shot<6;shot++) {
      if(rift) {
        const ref=Voyage.reference(g);
        assert.ok(ref);
        Object.assign(g,ref);
      } else g.handles=g.level.solution.slice();
      engine.plan(g);
      engine.launch(g);
      engine.tick(g,10,()=>{});
      if(g.result==='win') break;
      const data=JSON.parse(JSON.stringify(Voyage.checkpoint(g)));
      const restored=create();
      assert.equal(Voyage.restore(restored,data),true);
      assert.deepEqual(Voyage.checkpoint(restored),data);
      assert.deepEqual(restored.items, g.items);
      assert.deepEqual(restored.rocks?.map(o=>!!o.broken),g.rocks?.map(o=>!!o.broken));
      g=restored;
    }
    assert.equal(g.score,3,Voyage.title(n));
  }
});

test('invalid checkpoints cannot inject a stage, score, target set or unsafe trajectory',()=>{
  const g=Rift.create(8), clean=Voyage.checkpoint(g);
  for(const bad of [{stage:0},{phase:3},{ammo:17},{timing:100},{attempts:-1},{forms:[0,7,0]},
    {remaining:[]},{remaining:[false]},{handles:[null,0,1]},{handles:[0,0,11]}]) {
    assert.equal(Voyage.restore(g,{...clean,...bad}),false);
    assert.deepEqual(Voyage.checkpoint(g),clean);
  }
  assert.equal(Voyage.restore(g,{...clean,score:3}),true);
  assert.equal(g.score,0);
  const orbit=Orbit.create(4);
  assert.equal(Voyage.restore(orbit,{...Voyage.checkpoint(orbit),broken:[true]}),false);
});

test('An old checkpoint still opens and a repelled patrol stays down on return',()=>{
  const g=Orbit.create(6);
  const old=Voyage.checkpoint(g);
  delete old.patrolTime;delete old.repelled;
  assert.equal(Voyage.restore(g,old),true);
  assert.equal(Voyage.restore(g,{...old,patrolTime:Infinity,repelled:false}),false);
  g.handles=g.level.solution;
  Orbit.advance(g,1.35);Orbit.plan(g);Orbit.launch(g);Orbit.tick(g,10,()=>{});
  const h=Orbit.create(6);
  assert.equal(Voyage.restore(h,Voyage.checkpoint(g)),true);
  assert.equal(h.patrol.down,true);
  assert.equal(h.patrol.time,g.patrol.time);
  Orbit.launch(h);Orbit.tick(h,10,()=>{});
  assert.equal(h.score,3);
});
