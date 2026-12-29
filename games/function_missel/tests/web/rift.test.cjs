const {test}=require('node:test');
const assert=require('node:assert/strict');
const R=require('../../web/rift.js');
const fullScore=[
  [[0,[0,0,0]]],
  [[1,[0,4,4]]],
  [[2,[7,10,10]]],
  [[3,[0,0,0],0,[0,1,0]]],
  [[4,[9,-4,10]]],
  [[1,[-5,0,10]]],
  [[1,[-2,0,0],0,[0,2,0]]],
  [[0,[0,0,9],25]],
  [[0,[0,0,0],25],[3,[-8,-4,2]],[0,[-8,-4,6],20],[0,[-8,-4,-8]]]
];

function prepare(g,[ammo,handles,timing=0,forms=[0,0,0]]) {
  Object.assign(g,{ammo,handles,timing,forms});
  R.plan(g);
}
test('all nine expeditions can be cleared at par, with the same events in fast and slow playback',()=>{
  for(const [i,shots] of fullScore.entries()) {
    for(const seconds of [1/60,.1,5]) {
      const g=R.create(i);
      const phases=[];
      for(const shot of shots) {
        prepare(g,shot);
        const preview=g.plan.events;
        const seen=[];
        const before=g.items.length;
        const damage=g.plan.hits.size;
        const phase=g.phase;
        R.launch(g);
        for(let step=0;g.shot&&step<300;step++) R.tick(g,seconds,e=>seen.push(e));
        assert.deepEqual(seen,preview);
        assert.equal(g.shot,null);
        if(phase===g.phase) assert.equal(g.items.length,before-damage);
        phases.push(g.phase);
      }
      if(g.mission.boss) assert.deepEqual(phases,[1,1,2,2]);
      assert.equal(g.score,3,g.mission.name);
      assert.equal(g.result,'win');
    }
  }
});
test('piecewise functions stay connected, reflection, gravity, split, warp, chain and shields alter the actual route',()=>{
  const g=R.create(0);
  g.forms=[1,2,3];
  for(const [i,x] of [-7,7,21].entries()) {
    assert.ok(Math.abs(R.profile(g,x)-g.handles[i])<1e-8);
    assert.ok(Math.abs(R.profile(g,x-.000001)-g.handles[i])<1e-5);
  }
  const plans=fullScore.map((shots,i)=>{
    const scene=R.create(i);
    prepare(scene,shots[0]);return scene.plan;
  });
  assert.equal(plans[0].paths.length,3);
  assert.equal(plans[1].events.filter(e=>e.type==='rock').length,3);
  assert.equal(plans[2].events.filter(e=>e.type==='bounce').length,2);
  assert.ok(plans[3].events.some(e=>e.type==='target'&&e.from));
  assert.equal(plans[4].events.filter(e=>e.from).length,5);
  assert.ok(!plans[4].hits.has(0)&&!plans[4].hits.has(1));
  assert.ok(plans[5].paths[0].points.some(p=>p.jump));
  const gravity=R.create(6);
  prepare(gravity,fullScore[6][0]);
  gravity.items=gravity.items.filter(o=>o.kind!==3);
  assert.notEqual(R.plan(gravity).targets,plans[6].targets);
  assert.equal(R.create(7).plan.targets,0);
  assert.equal(plans[7].targets,3);
  assert.ok(R.create(8).plan.events.some(e=>e.type==='shield'));
  assert.equal(plans[8].targets,2);
});
test('late missions reward different routes and still permit a bank shot around the portal',()=>{
  for(const i of [4,5,6,7]) {
    const g=R.create(i);
    const count=g.items.filter(o=>o.kind===0).length;
    for(const ammo of g.mission.kit)for(let y=-100;y<=100;y++) {
      prepare(g,[ammo,Array(3).fill(y/10)]);
      assert.ok(g.plan.targets<count,g.mission.name);
    }
  }
  const portal=R.create(5);
  prepare(portal,[2,[8,-6,-4]]);
  assert.equal(portal.plan.targets,2);
  assert.ok(portal.plan.events.some(e=>e.type==='bounce'));
  assert.ok(!portal.plan.events.some(e=>e.type==='warp'));
  const quarry=R.create(7);
  prepare(quarry,[0,[0,0,9]]);
  assert.ok(quarry.plan.targets<3);
  quarry.timing=25;
  assert.equal(R.plan(quarry).targets,3);
});
test('workshop codes round-trip numeric layouts and reject invalid input before use',()=>{
  for(const m of R.missions.filter(m=>m.map)) {
    const code=R.encode(m.map);
    assert.deepEqual(R.decode(code),m.map);
    assert.ok(!/[\s<>]/.test(code));
  }
  for(const bad of [null,{},'', 'XM2.', 'XM2.XXX','XM2.0AA0AA','XM2.0AA4KK','XM2.0AA5AZ',
    'XM2.0AA6AA','XM2.0AA4EK4EK','XM2.0AA4AK4BK', 'XM2.0AA<script>', 'XM2.'+'0AA'.repeat(25)])
    assert.throws(()=>R.decode(bad));
  for(const bad of [[],[[0,0,NaN]],[[0,'0',2]],[[0,-18,0]],[[0,1,.3]],
    [[0,19,-11]],[[0,-1,0],[5,5,10]],[[0,1,4],[4,3,1]],Array.from({length:9},(_,i)=>[0,i*2,0])])
    assert.throws(()=>R.encode(bad));
  assert.deepEqual(R.validate([],true),[]);
  assert.deepEqual(R.validate([[4,0,0]],true),[[4,0,0]]);
});
