// Startup/interaction contract smoke test. A DOM/Canvas stub, not visual browser QA.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const elements=new Map(),cards=[],filters=[];const context2d=new Proxy({createPattern:()=>({}),createLinearGradient:()=>({addColorStop(){}})},{get:(t,k)=>k in t?t[k]:(()=>{}),set:(t,k,v)=>(t[k]=v,true)});
class Element{constructor(id=''){this.id=id;this.style={setProperty(){}};this.dataset={};this.value='';this.listeners={};this.classList={add(){},remove(){},toggle(){}};this.clientWidth=980;this.clientHeight=700;this.hidden=false;this.innerHTML='';this.textContent='';}addEventListener(k,f){(this.listeners[k]??=[]).push(f);}setAttribute(){}appendChild(c){cards.push(c);}querySelector(){return null;}getContext(){return context2d;}toDataURL(){return "data:image/png;base64,";}getBoundingClientRect(){return {left:0,top:0,width:980,height:700};}setPointerCapture(){}showModal(){this.open=true;}close(){this.open=false;}click(){if(this.disabled)return;this.onclick?.();for(const f of this.listeners.click||[])f({target:this});}}
for(const m of html.matchAll(/id="([^"]+)"/g)){assert.ok(!elements.has(m[1]),'Unique ID '+m[1]);elements.set(m[1],new Element(m[1]));}
for(const f of ['all','melee','ranged']){const e=new Element();e.dataset.filter=f;filters.push(e);}
for(const [id,v]of Object.entries({formation:'single',scenario:'balanced',battleMode:'classic',budgetInput:'300'}))elements.get(id).value=v;
let nextFrame;const storage=new Map();const document={getElementById:id=>{assert.ok(elements.has(id),'Existing element '+id);return elements.get(id);},createElement:()=>new Element(),querySelectorAll:s=>s==='[data-filter]'?filters:s==='.unit-card'?cards:[],body:{classList:{toggle(){},contains(){return false;}}}};
const ctx=vm.createContext({console,document,Math,performance:{now:()=>1000},window:{devicePixelRatio:1,addEventListener(){}},innerWidth:1440,innerHeight:900,ResizeObserver:class{constructor(f){this.f=f;}observe(){this.f();}},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},requestAnimationFrame:f=>nextFrame=f,setTimeout:()=>0,clearTimeout(){},Set});
for(const m of html.matchAll(/<script src="([^"]+)"/g))vm.runInContext(fs.readFileSync(path.join(root,m[1]),'utf8'),ctx,{filename:m[1]});
function run(s){return vm.runInContext(s,ctx);}nextFrame(1000);assert.equal(cards.length,20,'Entire roster builds');
assert.equal(run('W.Menu.isHome'),true);elements.get('levelSelect').value='0';elements.get('btnEnter').click();nextFrame(1017);assert.equal(run('W.Campaign.active'),true);elements.get('btnStart').click();nextFrame(1034);assert.equal(run('W.Game.state.phase'),'battle');elements.get('btnReset').click();assert.equal(run('W.Game.state.phase'),'setup');
run('W.Campaign.leave();W.Game.createUnit("duelist","red",-100,0);W.Game.recomputeCosts();');elements.get('btnInspect').click();
run('W.Renderer.s2w=(x,y)=>({x,y});');const canvas=elements.get('canvas');const ev={clientX:-100,clientY:0,pointerId:1,currentTarget:canvas};ctx.ev=ev;run('W.Interaction.down(ev);');ctx.ev={...ev,clientX:-200,clientY:50};run('W.Interaction.move(ev);W.Interaction.up(ev);');assert.equal(run('W.Game.state.units[0].pos.x'),-200);run('W.Interaction.hud();');assert.equal(elements.get('inspectPanel').hidden,false);
// Real rendering code executes against canvas API stub for every new unit/projectile style.
run('W.Game.clearAll();Object.keys(W.Config.UNIT_TYPES).forEach((id,i)=>W.Game.createUnit(id,i%2?"red":"blue",i*30-300,0));W.Renderer.render();');
run('W.Menu.open();');assert.equal(run('W.Menu.isHome'),true);const unitsBefore=run('W.Game.state.units.length');nextFrame(1068);elements.get('btnResume').click();assert.equal(run('W.Game.state.units.length'),unitsBefore,'Resume preserves army');
elements.get('btnHome').click();elements.get('modeSandbox').click();elements.get('battleMode').value='storm';elements.get('btnEnter').click();assert.equal(run('W.Campaign.active'),false);assert.equal(run('W.Game.state.units.length'),0,'Sandbox starts empty');assert.equal(elements.get('battleMode').value,'storm');
elements.get('btnHome').click();elements.get('battleMode').value='control';elements.get('btnResume').click();assert.equal(elements.get('battleMode').value,'storm','Resume restores original rules');elements.get('btnHome').click();elements.get('modeExperiment').click();elements.get('scenario').value='swarm';elements.get('btnEnter').click();assert.equal(run('W.Game.state.units.length'),31,'Experiment loads preset');assert.equal(run('W.Menu.isHome'),false);
console.log('PASS: main menu, three mode routes, resume preserves battlefield.');
console.log('PASS: complete entrypoint, 20 cards, campaign buttons, start/reset, drag repositioning, inspection and render API calls. Visual layout is not covered.');
// A tactical order must affect the simulated march, not just a label.
run(`W.Game.clearAll();W.Orders.set({red:'flank',blue:'ambush'});
  const rider=W.Game.createUnit('lancer','red',-260,-30);
  const infantry=W.Game.createUnit('roman_swordsman','blue',110,-30);
  const rear=W.Game.createUnit('archer','blue',220,-30);
  W.Game.startBattle();W.Game.step(1/60);`);
assert.equal(run('W.AI.findNearestEnemy(rider).id===rear.id'),true);
assert.ok(run('rider.vel.vy<0'),'upper wing advances around the line');
assert.equal(run('infantry.vel.vx'),0,'waiting melee holds position');
run('for(let i=0;i<270;i++)W.Game.step(1/60);');
assert.ok(run('Math.abs(infantry.pos.x-110)>0.01'),'waiting army eventually attacks');
run('for(let i=0;i<10810&&!W.Game.state.winner;i++)W.Game.step(1/60);');
const outcome=run('JSON.stringify([W.Game.state.winner,W.Lab.time,W.Game.state.units])');
elements.get('btnReview').click();
elements.get('seekReview').value='0';elements.get('seekReview').oninput();
assert.equal(run('W.Review.current.units.length'),3);
assert.equal(run('W.Review.current.units[0].pos.x'),-260);
elements.get('seekReview').value=elements.get('seekReview').max;elements.get('seekReview').oninput();
assert.equal(run('W.Review.current.time'),run('W.Lab.time'));
assert.equal(run('JSON.stringify([W.Game.state.winner,W.Lab.time,W.Game.state.units])'),outcome);
elements.get('btnCloseReview').click();
assert.equal(run('W.Review.current'),null);
elements.get('btnBannerReset').click();
elements.get('btnSave').click();
assert.equal(JSON.parse(storage.get('war-lab-v1')).orders.red,'flank');
run('W.Orders.set()');elements.get('btnLoad').click();
assert.equal(run('W.Orders.plan.blue'),'ambush');
console.log('PASS: flank targeting, delayed advance, playback isolation, saved orders.');
