const {test}=require('node:test');
const assert=require('node:assert/strict');
const Orbit=require('../../web/orbit.js');

test('interpolation passes through endpoints and all handles',()=>{
  for(const level of Orbit.levels) {
    for(const ys of [level.solution,level.initial,level.initial.map((_,i)=>i%2?10:-10)]) {
      const path=Orbit.curve(level,ys);
      for(const p of [{x:-20,y:level.start}, ...path.anchors, {x:20,y:level.end}]) {
        assert.ok(Math.abs(path.value(p.x)-p.y)<1e-10);
      }
    }
  }
});

test('nine levels admit a three-star route, identical at short and long timesteps',()=>{
  assert.equal(Orbit.levels.length,9);
  for(const [i,level] of Orbit.levels.entries()) {
    for(const dt of [1/60,.1,10]) {
      const g=Orbit.create(i);
      g.handles=level.solution;
      let shots=0;
      while(!g.score&&shots++<4) {
        Orbit.plan(g);
        const impact=Orbit.intercept(g);
        const seen=[], preview=g.plan.pickups.filter(p=>!impact||p.distance<=impact.distance).map(p=>p.star.x);
        Orbit.launch(g);
        for(let tick=0;tick<600&&g.shot;tick++) {
          Orbit.tick(g,dt,(event,p)=>{if(event==='star') seen.push(p.x);});
        }
        assert.deepEqual(seen,preview);
        assert.equal(g.shot,null);
        if(impact) {
          assert.equal(g.patrol.down,true);
          assert.equal(g.score,undefined);
          assert.match(g.result,/曙光号/);
        } else if(!g.score) assert.equal(g.plan.blocked.broken,true);
      }
      assert.equal(g.score,3,level.name);
      assert.equal(g.result,'win');
      assert.equal(g.attempts,shots);
      assert.equal(Orbit.create(i).rocks.some(r=>r.broken),false);
    }
  }
});

test('a well-timed shot can clear the corridor and finish the gate after one breach',()=>{
  for(const i of [7,8]){
    const g=Orbit.create(i);
    g.handles=g.level.solution;
    Orbit.plan(g);
    if(i===8) {
      Orbit.launch(g);
      Orbit.tick(g,5,()=>{});
      assert.equal(g.rocks.filter(r=>r.broken).length,1);
      Orbit.plan(g);
    }
    assert.equal(g.plan.blocked,null);
    for(let frame=0;frame<60&&Orbit.intercept(g);frame++)Orbit.advance(g,.1);
    Orbit.launch(g);
    Orbit.tick(g,5,()=>{});
    assert.equal(g.score,3);
    assert.equal(g.attempts,i===7?1:2);
  }
});
test('Patrol timing changes the result of the same shot, with and without escort power',()=>{
  for(const dt of [1/60,.1,10]) {
    const g=Orbit.create(6);
    g.handles=g.level.solution;
    Orbit.plan(g);
    assert.equal(g.plan.forecast.size,2);
    assert.equal(Orbit.intercept(g),null);
    Orbit.advance(g,1.35);
    const hit=Orbit.intercept(g);
    assert.ok(hit);
    Orbit.launch(g);
    const events=[];
    while(g.shot)Orbit.tick(g,dt,e=>events.push(e));
    assert.deepEqual(events,['star','star','repel']);
    assert.ok(g.patrol.down);
    Orbit.plan(g);
    assert.equal(g.plan.forecast.size,3);
    Orbit.launch(g);Orbit.tick(g,10,()=>{});
    assert.equal(g.score,3);

    const empty=Orbit.create(6);
    empty.handles=[-5,0,0];
    Orbit.plan(empty);
    assert.equal(empty.plan.forecast.size,0);
    assert.ok(empty.plan.crossing.length);
    for(let i=0;i<60&&!Orbit.intercept(empty);i++)Orbit.advance(empty,.1);
    Orbit.launch(empty);
    while(empty.shot)Orbit.tick(empty,dt,()=>{});
    assert.match(empty.result,/拦下/);
    assert.equal(empty.patrol.down,false);
    assert.ok(empty.rocks.every(r=>!r.broken));
  }
});

test('shield rejects empty path, boundary stops steep shots, stars reset each launch',()=>{
  const first=Orbit.create(0);
  Orbit.plan(first);
  Orbit.launch(first);
  Orbit.tick(first,5,()=>{});
  assert.match(first.result,/护盾/);
  assert.equal(first.score,undefined);
  const g=Orbit.create(8);
  g.handles=[10,-10,10];
  g.rocks.forEach(r=>r.broken=true);
  Orbit.plan(g);
  assert.equal(g.plan.blocked,'edge');
  Orbit.launch(g);
  assert.equal(g.shot.stars,0);
  Orbit.tick(g,5,()=>{});
  assert.match(g.result,/飞出航道/);
  g.handles=g.level.solution;
  Orbit.plan(g);
  Orbit.launch(g);
  assert.equal(g.shot.stars,0);
  Orbit.tick(g,5,()=>{});
  assert.equal(g.score,3);
});
