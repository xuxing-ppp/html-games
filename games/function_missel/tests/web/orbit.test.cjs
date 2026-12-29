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
        const seen=[], preview=g.plan.pickups.map(p=>p.star.x);
        Orbit.launch(g);
        for(let tick=0;tick<600&&g.shot;tick++) {
          Orbit.tick(g,dt,(event,p)=>{if(event==='star') seen.push(p.x);});
        }
        assert.deepEqual(seen,preview);
        assert.equal(g.shot,null);
        if(!g.score) assert.equal(g.plan.blocked.broken,true);
      }
      assert.equal(g.score,3,level.name);
      assert.equal(g.result,'win');
      assert.equal(g.attempts,shots);
      assert.equal(Orbit.create(i).rocks.some(r=>r.broken),false);
    }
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
