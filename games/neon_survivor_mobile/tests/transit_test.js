// Run the extraction rules against real combat entities. No browser required.
const assert=require("node:assert/strict");
const {load,state}=require("./combat_harness");
const SV=load(undefined,884,["transit"]), T=SV.Config.TRANSIT, R=SV.Transit;
function run(core=0){
  const s=state(SV,{difficulty:"normal"});
  R.init(s,core);
  return s;
}
function move(s,q) {s.player.x=q.x;s.player.y=q.y;}
function tick(s,dt) {s.time+=dt;R.update(s,dt);}
function link(s,i) {
  const c=s.city,n=R.count(c);
  move(s,T.points[i]);
  tick(s,T.repair[n]+.01);
  assert.equal(R.count(c),n+1);
}
{
  const s=run(),c=s.city;
  assert.ok(R.valid(c));
  assert.ok(!R.valid({...c,progress:[1,-1,0,0]}));
  assert.ok(!R.valid({...c,readyAt:0}));
  assert.ok(!R.board(s));
  move(s,T.points[0]);tick(s,T.repair[0]/2);
  move(s,T.station);tick(s,1);
  assert.equal(c.progress[0],.5);
  s.player.hp=20;
  link(s,0);
  assert.ok(s.player.hp>20);
  assert.equal(c.readyAt,null);
  link(s,1);
  assert.equal(R.target(s),T.station);
  assert.ok(!R.ready(s));
  R.cycle(s);assert.equal(R.target(s),T.points[2]);
  move(s,T.points[2]);tick(s,.1);
  const start=s.enemies.length;
  assert.equal(c.squads.length,T.guards[2].length);
  assert.ok(R.valid(JSON.parse(JSON.stringify(c))));
  tick(s,T.alertTime*.5);
  assert.equal(s.enemies.length,start);
  move(s,c.squads[0]);tick(s,T.alertTime);
  assert.equal(s.enemies.length,start+T.guards[2].length-1,"no spawn on top of player");
  link(s,2);
  const partial=R.score(s);
  link(s,3);
  assert.equal(c.people,T.points.reduce((sum,q)=>sum+q.people,0));
  assert.ok(R.score(s)>=partial+T.sealBonus);
  assert.ok(R.ready(s)&&!R.canBoard(s));
  move(s,T.station);assert.ok(R.board(s));
  assert.ok(!R.board(s),"cannot extract twice");
}
{
  const s=run(), c=s.city;
  link(s,0);link(s,1);
  move(s,T.station);
  tick(s,T.trainDelay-.01);assert.ok(!R.canBoard(s));
  tick(s,.02);assert.ok(R.canBoard(s));
  R.cycle(s);
  s.time=T.limit-T.finalCall;R.update(s,0);
  assert.ok(c.final&&R.target(s)===T.station);
  s.time=T.limit;R.update(s,0);
  assert.equal(c.status,"missed");assert.ok(!R.board(s));
}
{
  const s=run();
  s.time=T.limit-T.finalCall;
  link(s,0);link(s,1);
  assert.ok(s.city.readyAt<=T.limit-T.expressWindow);
}
{
  const s=run(), c=s.city, types=[];
  link(s,0);
  for(let i=0;i<T.events.length;i++){
    s.time=c.nextEvent;R.update(s,0);
    const e=c.event;
    types.push(e.type);
    const before=R.score(s);
    if(e.type==="outage"){
      assert.equal(i,1);
      move(s,T.station);assert.ok(!R.overdrive(s));
      move(s,T.points[0]);assert.ok(R.overdrive(s));
      c.cooldown=1;R.discharge(s,.2);
      assert.equal(c.cooldown,1-.2*T.chargeFactor);
      s.time=e.end;
    }else if(e.type==="rush")s.kills=e.goal;
    else{
      for(let j=0;j<5&&R.target(s)!==e;j++)R.cycle(s);
      assert.equal(R.target(s),e);move(s,e);
    }
    R.update(s,0);
    assert.equal(c.event,null);
    if(e.type!=="outage")assert.ok(R.score(s)>before);
    const after=R.score(s);
    R.update(s,0);assert.equal(R.score(s),after);
  }
  assert.equal(new Set(types).size,T.events.length);
}
for(const [core,m] of T.cores.entries()){
  const s=run(core),c=s.city;
  s.enemies=[];
  for(let i=0;i<m.count+4;i++)SV.Entities.addEnemy(s,"brute",i*5,0);
  const first=s.enemies[0],last=s.enemies.at(-1);
  SV.Entities.rebuildGrid(s);
  SV.Entities.damageEnemy(s,first,1,{wid:"blade",nocrit:true});
  assert.equal(c.pending,null,"no mod before first beacon");
  c.progress[0]=1;
  s.eshots=Array.from({length:9},(_,i)=>({x:3,y:4,boss:i===8}));
  SV.Entities.damageEnemy(s,first,1,{wid:"blade",nocrit:true});
  const before=s.weaponDamage.blade, firstHealth=first.hp;
  R.discharge(s,.01);
  assert.equal(c.flash.to.length,m.count);
  assert.ok(s.weaponDamage.blade>before);
  assert.equal(last.hp,last.maxHp);
  if(core===0)assert.equal(first.hp,firstHealth,"a prism must split to other targets");
  if(core===1){
    assert.equal(s.eshots.length,9-m.intercept);
    assert.ok(s.eshots.some(v=>v.boss));
    assert.ok(s.enemies[1].x<5);
  }
  assert.equal(c.pending,null,"no recursive discharge");
  R.hook(s,last,"blade");assert.equal(c.pending,null);
  R.discharge(s,m.cooldown);R.hook(s,last,"blade");
  assert.equal(c.pending.id,last.id);
}
console.log("Transit rules, station order, alerts, event rewards and mod limits passed.");
