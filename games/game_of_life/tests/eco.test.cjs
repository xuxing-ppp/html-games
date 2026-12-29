const {test}=require('node:test');
const assert=require('node:assert/strict');
const E=require('../web/eco-world.js'), saves=require('../web/eco-save.js');
const run=(w,n)=>{for(let i=0;i<n;i++) E.step(w);};
const copy=w=>saves.read(JSON.stringify(w));

test('A planted pattern remembers the ground it visited, its first grazer and their next kit',()=>{
  const w=E.create();
  E.plant(w,[[-1,0],[0,0],[1,0]],26,16,'初醒');
  run(w,E.FPS*2);
  assert.equal(w.plot.tiles.length,5);
  assert.equal(w.plot.guest,0);
  run(w,E.DAY);
  assert.ok(!w.patch);
  assert.ok(w.plot.meals>0 && w.plot.guest);
  w.favorite=w.plot.guest;
  const resumed=copy(w);
  run(w,E.DAY*2);run(resumed,E.DAY*2);
  assert.deepEqual(w,resumed);
  const kit=[...w.animals,...w.dead].find(a=>a.id===w.plot.child);
  assert.ok(kit && [kit.parent,kit.mate].includes(w.favorite));
  assert.throws(()=>copy({...w,plot:{...w.plot,tiles:[E.N]}}));
  assert.throws(()=>copy({...w,favorite:w.next+1}));
  E.plant(w,[[0,0]],26,16);
  assert.equal(w.plot.guest,0);
  assert.ok(w.favorite);
});

test('Full ecosystem survives a long run with a bounded family archive and population curves',()=>{
  const w=E.create();
  let variant=false;
  const counts=[];
  for(let i=0;i<100;i++){
    run(w,E.DAY);
    if(i>=5 && i<48) counts.push(w.history.at(-1).slice(2));
    variant ||= w.animals.some(a=>a.mutant);
    assert.ok(w.animals.length<=E.MAX);
    assert.ok(w.dead.length<=E.ARCHIVE);
    assert.ok(w.history.length<=E.HISTORY);
    assert.ok(w.log.length<=E.LOG);
    for(const a of w.animals) {
      assert.ok([E.TREES,E.LAND].includes(w.terrain[E.index(a.x,a.y)]));
      if(a.generation>1) {
        assert.ok(a.parent>0 && a.mate>0 && a.parent!==a.mate);
        assert.ok(a.parent<a.id && a.mate<a.id);
      }
    }
  }
  assert.ok(variant);
  for(const k of [0,1]){
    const series=counts.map(point=>point[k]);
    assert.ok(Math.max(...series)-Math.min(...series)>=(k?2:10),'populations should fluctuate across seasons');
    assert.ok(series.filter(n=>n===Math.max(...series)).length<series.length*.8,'avoid long plateaus');
  }
  assert.ok(w.dead.some(a=>a.cause==='捕食'));
  assert.ok(w.animals.some(a=>a.kind===1 && a.generation>2));
  assert.ok(w.animals.some(a=>a.kind===0 && a.generation>2));
  assert.ok(w.births>E.ARCHIVE);
  assert.ok(JSON.stringify(w).length<450000);
  assert.deepEqual(copy(w),w);
});

test('Blank world stays empty until seeded. Sun, drought, grazing and terrain affect the food web',()=>{
  const w=E.create(true,2);
  run(w,E.DAY);
  assert.equal(w.animals.length,0);
  assert.equal(w.grass.reduce((a,b)=>a+b),0);
  E.intervene(w,'sow',18,14);
  E.intervene(w,'sow',21,14);
  E.intervene(w,'sow',24,14);
  const dry=copy(w);
  dry.temperature=45;dry.rainfall=0;
  for(const x of [17,19,20,22]) E.intervene(w,'rabbit',x,14);
  run(w,4*E.DAY);run(dry,4*E.DAY);
  assert.ok(w.births);
  assert.ok(w.animals.some(a=>a.meals));
  assert.ok(w.history.at(-1)[1]>dry.history.at(-1)[1]);
  const {x,y}=w.animals[0];
  E.intervene(w,'pond',x,y);
  assert.equal(w.terrain[E.index(x,y)],E.WATER);
  assert.equal(E.intervene(w,'fox',x,y),null);
  assert.ok(!w.animals.some(a=>w.terrain[E.index(a.x,a.y)]===E.WATER));
});

test('Fire removes trees, rain extinguishes it and a meteor leaves a crater',()=>{
  const w=E.create(true);
  E.intervene(w,'forest',18.5,14.5);
  E.intervene(w,'sow',18.5,14.5);
  E.intervene(w,'fire',18.5,14.5);
  run(w,E.FPS);
  const i=E.index(18,14);
  assert.equal(w.terrain[i],E.LAND);
  assert.equal(w.grass[i],0);
  E.intervene(w,'shower',18.5,14.5);
  assert.equal(w.events.length,0);
  const a=E.intervene(w,'fox',18.5,14.5);
  E.intervene(w,'meteor',18.5,14.5);
  assert.equal(w.terrain[i],E.WATER);
  assert.equal(w.dead.at(-1).id,a.id);
  assert.equal(w.dead.at(-1).cause,'陨石');
});

test('Resuming a world with active fire preserves the RNG and subsequent evolution',()=>{
  const w=E.create();
  run(w,442);
  E.intervene(w,'fire',22,17);
  run(w,34);
  const resumed=copy(w);
  run(w,E.DAY*3);run(resumed,E.DAY*3);
  assert.deepEqual(resumed,w);
});
test('Reject partial saves, invalid ranges, duplicate identities and impossible terrain',()=>{
  for(const breakIt of [w=>w.version++,w=>w.terrain.pop(),w=>w.grass[0]=-1,
    w=>w.animals[0].id=w.animals[1].id,w=>w.animals[0].x=E.W,w=>w.terrain.fill(E.WATER),
    w=>w.animals[0].speed=8,w=>w.animals[0].coat=6,w=>w.events=[{}],w=>w.history=[]]){
    const w=E.create();breakIt(w);assert.throws(()=>copy(w));
  }
});

test('Transplanted garden cells blink in the habitat, become food and persist through a save',()=>{
  const w=E.create(true);
  const center=E.index(25,15);
  assert.equal(E.plant(w,[[0,-1],[0,0],[0,1]],25,15),3);
  assert.deepEqual(E.cut(w,25,15),[[0,-1],[0,0],[0,1]]);
  run(w,E.FPS*2);
  assert.deepEqual(w.patch.cells,[center-E.W,center,center+E.W]);
  assert.ok(w.grass[center-E.W]>.5);
  const reloaded=copy(w);
  run(w,E.FPS*2);run(reloaded,E.FPS*2);
  assert.deepEqual(w,reloaded);
  assert.deepEqual(w.patch.cells,[center-1,center,center+1]);
  run(w,E.DAY);
  assert.ok(!w.patch);
  assert.ok(w.grass[center]>.1);
});

test('Habitat limits, water and grazed grass interrupt a crop, invalid patch data is rejected',()=>{
  const w=E.create(true);
  w.terrain[0]=E.WATER;
  assert.equal(E.plant(w,[[0,-1],[0,0]],0,0),0);
  assert.equal(E.plant(w,[[0,-1],[0,0],[0,1]],10,10),3);
  const broken={...w,patch:{...w.patch,cells:[E.N]}};
  assert.throws(()=>copy(broken));
  assert.throws(()=>copy({...w,patch:{...w.patch,planted:w.tick+10}}));
  w.grass[E.index(10,10)]=0;
  run(w,2*E.FPS);
  assert.ok(!w.patch);
});
