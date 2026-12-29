const {test} = require('node:test');
const assert = require('node:assert/strict');
const core = require('../web/core.js');
const {simulate,levels,rules,diagnose} = require('../web/garden-levels.js');

test('Failure explanations point to the live neighbors before the missed bloom, thorn or loss',()=>{
  for(const [id,pos,n] of [[0,26,1],[3,24,2],[8,25,3]]) {
    const frames=simulate(levels[id],[pos]);
    const review=diagnose(levels[id],frames);
    assert.equal(review.neighbors.length,n);
    assert.ok(review.neighbors.every(i=>frames[review.turn].cells[i]));
    assert.equal(frames[review.turn+1].cells[review.pos],Number(n===3));
    if(id===8)assert.equal(review.pos,frames.at(-1).thorn);
    if(id===3)assert.equal(review.turn,8);
  }
});

test('Every garden has a legal, complete solution and needs player input', () => {
  assert.equal(levels.length,12);
  for (const level of levels) {
    const used=[...level.plants,...level.buds,...level.seeds,...(level.thorns||[])];
    assert.ok(used.every(i=>Number.isInteger(i) && i>=0 && i<rules.rows*rules.cols));
    assert.equal(new Set(used).size,used.length,level.name);
    assert.ok(simulate(level,[]).at(-1).flowers.length<level.buds.length, level.name);
    const frames=simulate(level,level.seeds);
    const end=frames.at(-1);
    assert.equal(end.thorn,null,level.name);
    assert.deepEqual(end.flowers,level.buds,level.name);
    assert.ok(frames.length<=level.turns+1);
    // Visiting a bud must not change how future generations evolve.
    for (let t=1;t<frames.length;t++) {
      assert.deepEqual(frames[t].cells,core.step(frames[t-1].cells,rules));
      assert.ok(frames[t-1].flowers.every(i=>frames[t].flowers.includes(i)));
    }
  }
});
test('The finale rewards both a faster three-seed route and the single-seed shortcut',()=>{
  const level=levels.at(-1);
  const shortcut=simulate(level,[27]), guided=simulate(level,level.seeds);
  assert.deepEqual(shortcut.at(-1).flowers,level.buds);
  assert.equal(shortcut.at(-1).thorn,null);
  assert.ok(guided.length < shortcut.length);
  for(const omit of level.seeds) {
    const end=simulate(level,level.seeds.filter(i=>i!==omit)).at(-1);
    assert.ok(end.thorn!==null || end.flowers.length<level.buds.length);
  }
});
test('Flowers can outlive their leaves. Thorns stop growth at first contact.', () => {
  const voyage = simulate(levels[3],levels[3].seeds).at(-1);
  assert.ok(voyage.flowers.some(i=>!voyage.cells[i]));
  const trap=simulate(levels[8],[25]);
  assert.equal(trap.length,3);
  assert.equal(trap[1].thorn,null);
  assert.equal(trap.at(-1).thorn,16);
});
