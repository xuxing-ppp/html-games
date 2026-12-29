(function(){
'use strict';
const B=globalThis.BallBattle,M=globalThis.ArenaModel,$=id=>document.getElementById(id);
const registry=B.ballRegistry,roles=registry.list(),storageKey='ball-arena-settings-v1',reduced=matchMedia('(prefers-reduced-motion: reduce)');
const teamColors={left:'#ed796b',right:'#78b5e7'};
const clarified=globalThis.ArenaDescriptions||{};
let saved;try{saved=JSON.parse(localStorage.getItem(storageKey));}catch{}
let state=M.sanitize(saved,registry),editing={side:state.mode==='brawl'?'brawl':'left',index:0},session=null,engine=null,renderer=null,mechanisms=null,series=null,matchState=null,paused=false,speed=state.speed,replaying=false,settled=false,roundSeed=0,rosterScroll=0,detailId=null,accumulator=0,lastFrame=0,lastHud=0;
let skillsAutoResume=false,lineupAutoResume=false,matchTimeLimit=M.timeLimit(state),roundTimedOut=false;
const duelPool=roles.filter(d=>d.rosterType==='normal'&&!['daYun','daYunV2'].includes(d.id));
// Pick a readable opening matchup. Only the pair is curated, never the seed or winner.
const openers=[['arenaSpring','windmill'],['arenaPainter','arenaBoomerang'],['windmill','vcd'],['arenaSpring','vcd']];
const traits={arenaSpring:'撞墙蓄力，近身重拳',windmill:'布下风车，叶片扫击',arenaPainter:'沿路泼漆，减速耗血',arenaBoomerang:'双镖出手，撞墙反弹',vcd:'留下残影，连线切割'};
let duelStats=null;
let soundOn=state.soundOn,toastTimer,previewObserver,battleContext=null,homeDemo=null,previousDemoIds=[];
let mapPanel={settings:state,mode:state.mode,locked:false},camera=null,cameraMinimum=0,dynamicCamera=false;
try{const ids=JSON.parse(sessionStorage.getItem('ball-arena-home-demo-v1'));if(Array.isArray(ids)&&ids.length===2&&ids.every(id=>typeof id==='string'))previousDemoIds=ids;}catch{}
const audio=new B.BattleAudio({voiceLimit:24}),previewCache=new Map();let previewEngine,previewRenderer;
const filters=[['all','全部'],['normal','普通'],['zako','杂鱼'],['elite','精英'],['outOfSpec','规格外'],['boss','Boss'],['original','原创'],['favorites','收藏']];
function save(){try{localStorage.setItem(storageKey,JSON.stringify(state));}catch{}}
function summaryOf(d){return clarified[d.id]?.summary||d.description;}
function detailOf(d){return clarified[d.id]?.detail||d.description;}
function activeWheelBall(index){const team=engine.game.teams[index];return engine.game.competitiveMode?.activeFor(team.id)||null;}
function visibleTeam(balls,index){return matchState.mode==='wheel'?[activeWheelBall(index)].filter(b=>b&&b.hp>0):balls;}
function statusOf(ball){return ball.hp<=0?'已退场':matchState?.mode==='wheel'?(engine.game.teams.some((t,i)=>activeWheelBall(i)===ball)?'当前上场':'候场'):ball.isModeBench?'候场':'场上';}
function clockText(totalSeconds){const seconds=Math.max(0,Math.floor(totalSeconds));return `${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function toast(text){$('toast').textContent=text;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3000);}
function openDialog(id){if(session&&!settled)pause(true);if(!$(id).open)$(id).showModal();}
function closeDialogs(){document.querySelectorAll('dialog[open]').forEach(d=>d.close());}
function showScreen(name){
 clearTimeout(toastTimer);$('toast').hidden=true;
 if(!$('selection').hidden&&name!=='selection')rosterScroll=$('roster').scrollTop;
 if(name!=='home')disposeHomeDemo();
 closeDialogs();
 if(name!=='battle')dropReplaySession();
 if(name!=='battle'&&session&&!settled)pause(true);
 for(const id of ['home','selection','battle','tournament','studio','club'])$(id).hidden=id!==name;
 $('app').classList.toggle('on-home',name==='home');$('home-back').hidden=name==='home';
 if(name==='home')prepareSpotlight();
 window.dispatchEvent(new CustomEvent('arena:navigate',{detail:{screen:name}}));
 if(name==='selection')renderSettings();
 if(name==='battle')resizeArena();
}
function goHome(){showScreen('home');$('home-duel').focus({preventScroll:true});}
function enterFree(){showScreen('selection');renderSelection();$('roster').scrollTop=rosterScroll;}
function startExternalMatch(options){
 options.replay=options.replay===true;battleContext=options;matchState=M.clone(options.state);series=new M.Series(1);return startRound(options.seed,options.replay);
}
function resumeExternalMatch(){if(!battleContext||battleContext.replay===true||replaying||!session||settled)return false;showScreen('battle');pause(false);return true;}
function discardExternalMatch(){if(battleContext){teardown();battleContext=null;}}
function disposeHomeDemo(){
 if(!homeDemo)return;
 homeDemo.dispose();homeDemo=null;
}
function prepareSpotlight(){
 const resume=session&&!battleContext&&!settled;
 $('home-continue-free').hidden=!resume;
 $('home-play').hidden=!!resume;
 $('home-shuffle').hidden=!!resume;
 $('home-duel').setAttribute('aria-labelledby','home-demo-label '+(resume?'home-continue-free':'home-play'));
 if(!resume){drawHomeDemo(0,true);return;}
 // Preserve the paused match and its RNG. Copy both layers rather than simulating it again.
 const canvas=$('home-arena'),ctx=canvas.getContext('2d'),field=$('arena');
 const scale=Math.min(canvas.width/field.width,canvas.height/field.height);
 const w=field.width*scale,h=field.height*scale;
 ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);
 for(const layer of [field,$('hazards')])ctx.drawImage(layer,(canvas.width-w)/2,(canvas.height-h)/2,w,h);
 $('home-demo-label').textContent=M.MODES[matchState.mode]+'已暂停 · '+clockText(session.steps/60);
}
function startSpotlight(){
 if(!$('home-continue-free').hidden){showScreen('battle');pause(false);return;}
 if(!homeDemo)return;
 battleContext=null;
 matchState=homeDemo.settings;
 series=new M.Series(1);
 startRound(homeDemo.seed);
}
function opponents(random,featured){
 const pick=list=>list[Math.floor(random()*list.length)];
 if(featured){
  const pair=pick(openers.filter(ids=>!ids.every(id=>previousDemoIds.includes(id))));
  return pair.map(id=>registry.get(id));
 }
 const left=pick(duelPool);
 const right=pick(duelPool.filter(d=>d.id!==left.id&&!(previousDemoIds.includes(left.id)&&previousDemoIds.includes(d.id))));
 return [left,right];
}
function contender(d){
 const trait=traits[d.id]||summaryOf(d).split(/[；，。/（]/)[0].trim();
 return '<span title="'+esc(summaryOf(d))+'"><b>'+esc(d.name)+'</b><small>'+esc(trait)+'</small></span>';
}
function drawHomeDemo(dt,featured=false){
 if(!$('home-continue-free').hidden)return;
 if(!homeDemo||!reduced.matches&&!$('home-duel').matches(':active')&&!$('home-play').matches(':active')&&((homeDemo.session.engine.game.state==='ended'&&homeDemo.visibleSeconds>=6)||homeDemo.session.steps>=1200)){
  disposeHomeDemo();
  const seed=newSeed(),[left,right]=opponents(B.createSeededRandom(seed),featured);
  previousDemoIds=[left.id,right.id];try{sessionStorage.setItem('ball-arena-home-demo-v1',JSON.stringify(previousDemoIds));}catch{}
  $('home-demo-label').innerHTML=contender(left)+'<i>VS</i>'+contender(right);
  $('home-arena').dataset.leftId=left.id;$('home-arena').dataset.rightId=right.id;
  const settings={...M.defaults(),left:[left.id],right:[right.id],spotlight:true};
  const {session:demo,dispose}=ArenaForge.battle(settings,seed);
  homeDemo={session:demo,seed,settings,dispose,visibleSeconds:0,renderer:new B.CanvasRenderer($('home-arena'),demo.engine,{enableGpu:false,targetPixelSize:640,teamColors:state.teamRings?teamColors:null})};
  homeDemo.renderer.readArenaShakeOffset=()=>({x:0,y:0});for(let i=0;i<180&&demo.engine.game.state==='running';i++)demo.advance(1/60);
 }
 homeDemo.visibleSeconds+=Math.min(.1,dt);
 if(!reduced.matches&&homeDemo.session.engine.game.state==='running')homeDemo.session.advance(Math.min(.1,dt)*.6);
 const {left:x,top:y,width,height}=homeDemo.session.engine.arena;
 homeDemo.renderer.draw({x,y,width,height},ForgeArt.field);
}
function isOriginal(id){return M.ORIGINAL_IDS.includes(id);}
function listFor(side){return state[side];}
function normalizeForMode(){
 if(state.mode==='duel'){state.left=state.left.slice(0,1);state.right=state.right.slice(0,1);}
 if(state.mode==='boss'){
  const boss=roles.find(d=>d.rosterType==='boss');state.left=[state.left.find(id=>id&&registry.get(id).rosterType==='boss')||boss.id];
 }else state.left=state.left.map(id=>id&&registry.get(id).rosterType==='boss'?'oldWoodMaster':id);
 editing={side:state.mode==='brawl'?'brawl':'left',index:0};
}
function modeChanged(){state.mode=$('mode').value;normalizeForMode();save();renderSelection();renderRoster();}
function sideName(side){return side==='brawl'?'混战名单':side==='left'?'红方':'蓝方';}
function renderSelection(){
 $('mode').value=state.mode;$('series').value=String(state.series);$('series-label').hidden=state.mode==='brawl';
 const group=(side,blue=false)=>{const arr=listFor(side),multi=arr.length>1,min=side==='brawl'?2:1,max=side==='brawl'?12:state.mode==='duel'||state.mode==='boss'&&side==='left'?1:6;
  return `<section class="team-panel ${blue?'blue':''}"><div class="team-head"><span>${sideName(side)}${state.mode==='boss'?(side==='left'?' · BOSS':' · 挑战者'):''}</span><div class="team-ops">${max>1?`<button data-count="${side}" data-delta="-1" aria-label="减少${sideName(side)}人数" ${arr.length<=min?'disabled':''}>−</button><span>${arr.length}</span><button data-count="${side}" data-delta="1" aria-label="增加${sideName(side)}人数" ${arr.length>=max?'disabled':''}>＋</button>`:''}<button data-random="${side}" aria-label="随机${sideName(side)}">随机</button><button data-clear="${side}" aria-label="清空${sideName(side)}">清空</button></div></div><div class="team-slots" style="--slots:${arr.length}">${arr.map((id,index)=>{const d=id?registry.get(id):null;return `<button class="slot ${multi?'multi':''} ${editing.side===side&&editing.index===index?'selected':''}" data-side="${side}" data-slot="${index}" aria-pressed="${editing.side===side&&editing.index===index}" aria-label="${sideName(side)}第${index+1}位：${esc(d?.name||'空位')}" title="${esc(d?.name||'空位')}"><span class="slot-dot" style="background:${d?.color||'#666'}"></span><span class="slot-label">${esc(d?.name||'选择角色')}<small>${d?esc(M.TYPE_NAMES[d.rosterType]):'空位'}${isOriginal(id)?' · 原创':''}</small></span></button>`;}).join('')}</div></section>`;
 };
 $('lineup').classList.toggle('brawl-lineup',state.mode==='brawl');
 $('lineup').innerHTML=state.mode==='brawl'?group('brawl'):group('left')+'<div class="versus"><strong>VS</strong><button id="swap" aria-label="交换双方" title="交换双方" '+(state.mode==='boss'?'disabled':'')+'>⇄</button></div>'+group('right',true);
 renderEditing();const error=M.validate(state,registry);$('start').disabled=!!error;$('selection-note').textContent=error||'直接开战，或点阵容换人。';
 if(!$('selection').hidden)renderSettings();
}
function renderEditing(){const arr=listFor(editing.side);if(editing.index>=arr.length)editing.index=arr.length-1;const d=arr[editing.index]?registry.get(arr[editing.index]):null;$('editing').textContent=`${sideName(editing.side)}第${editing.index+1}位 · ${d?d.name+'　点下方角色替换':'点下方角色补位'}`;}
function filteredRoles(){const needle=state.search.trim().toLowerCase();return roles.filter(d=>{
 if(state.filter==='original'&&!isOriginal(d.id)||state.filter==='favorites'&&!state.favorites.includes(d.id))return false;
 if(!['all','original','favorites'].includes(state.filter)&&d.rosterType!==state.filter)return false;
 if(state.tag!=='all'&&!(ArenaTags[d.id]||[]).includes(state.tag))return false;
 return !needle||(d.name+' '+summaryOf(d)+' '+detailOf(d)+' '+d.description+' '+d.englishName).toLowerCase().includes(needle);
 });}
function markCards(){document.querySelectorAll('.role-card').forEach(el=>{const id=el.dataset.id,left=state.mode==='brawl'?state.brawl.includes(id):state.left.includes(id),right=state.mode!=='brawl'&&state.right.includes(id);el.classList.toggle('in-left',left);el.classList.toggle('in-right',right);el.classList.toggle('in-both',left&&right);el.classList.toggle('unavailable',!M.eligible(registry.get(id),state,editing.side));});}
function renderRoster(reset=true){
 if(previewObserver)previewObserver.disconnect();
 $('filters').innerHTML=filters.map(([id,label])=>`<button data-filter="${id}" aria-pressed="${state.filter===id}" class="${state.filter===id?'active':''}">${label}</button>`).join('');
 const items=filteredRoles();$('roster-count').textContent=`${items.length} / ${roles.length} 位角色`;
 $('roster').innerHTML=items.length?items.map(d=>`<article class="role-card" data-id="${d.id}"><button class="pick-role" data-pick="${d.id}" aria-label="选择${esc(d.name)}" title="${esc(summaryOf(d))}"><canvas width="192" height="130" data-preview="${d.id}" aria-hidden="true"></canvas><span class="role-name">${esc(d.name)}</span><span class="role-desc">${esc(summaryOf(d))}</span></button><span class="role-badge">${isOriginal(d.id)?'原创':d.rosterType==='normal'?'':M.TYPE_NAMES[d.rosterType]}</span><button class="role-favorite ${state.favorites.includes(d.id)?'saved':''}" data-favorite="${d.id}" aria-label="${state.favorites.includes(d.id)?'取消收藏':'收藏'}${esc(d.name)}" aria-pressed="${state.favorites.includes(d.id)}">${state.favorites.includes(d.id)?'★':'☆'}</button><button class="role-info" data-info="${d.id}" aria-label="${esc(d.name)}技能详情">技能 ↗</button></article>`).join(''):'<p class="empty-results">没有符合条件的角色，试试其他关键词或分类。</p>';
 if(reset)$('roster').scrollTop=0;markCards();
 previewObserver=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){drawPreview(e.target,e.target.dataset.preview);previewObserver.unobserve(e.target);}},{root:$('roster'),rootMargin:'100px'});
 $('roster').querySelectorAll('[data-preview]').forEach(c=>previewObserver.observe(c));
}
function drawPreview(canvas,id){
 const c=canvas.getContext('2d');c.clearRect(0,0,canvas.width,canvas.height);
 if(previewCache.has(id)){c.drawImage(previewCache.get(id),0,0,canvas.width,canvas.height);return;}
 try{
  if(!previewEngine){previewEngine=new B.BattleEngine();const scratch=document.createElement('canvas');scratch.getContext('2d',{alpha:true});previewRenderer=new B.CanvasRenderer(scratch,previewEngine,{enableGpu:false,targetPixelSize:192});previewRenderer.drawHpText=()=>{};previewRenderer.drawShieldHpText=()=>{};}
  const d=registry.get(id);
  if(d.rosterType==='boss')previewEngine.createBattle(B.createModeBattleConfig('totalwar',[id],['steelCoil']));else previewEngine.createGame(id,'steelCoil');
  const ball=previewEngine.game.balls[0];ball.x=ball.prevX=32;ball.y=ball.prevY=22;ball.fade=1;
  const scratch=previewRenderer.canvas;scratch.width=192;scratch.height=130;previewRenderer.sourceScale=3;previewRenderer.renderScale=3;previewRenderer.context.setTransform(3,0,0,3,0,0);previewRenderer.drawBall(ball);
  const cached=document.createElement('canvas');cached.width=192;cached.height=130;cached.getContext('2d').drawImage(scratch,0,0);previewCache.set(id,cached);c.drawImage(cached,0,0,canvas.width,canvas.height);
 }catch(error){console.warn('角色预览失败',id,error);const d=registry.get(id);c.fillStyle=d.color;c.beginPath();c.arc(canvas.width/2,canvas.height/2,canvas.height*.28,0,Math.PI*2);c.fill();}
}
function pick(id){const d=registry.get(id);if(!M.eligible(d,state,editing.side)){toast(d.rosterType==='boss'?'请切换到 Boss 挑战，选择红方 Boss 位置。':'这个位置需要一位 Boss。');return;}listFor(editing.side)[editing.index]=id;save();renderSelection();markCards();}
function favorite(id){state.favorites=state.favorites.includes(id)?state.favorites.filter(x=>x!==id):[...state.favorites,id];save();const top=$('roster').scrollTop;renderRoster(false);$('roster').scrollTop=top;if(detailId===id&&$('detail').open)$('detail-favorite').textContent=state.favorites.includes(id)?'★ 已收藏':'☆ 收藏';}
function randomTeam(side){const pool=roles.filter(d=>M.eligible(d,state,side)&&(state.mode==='boss'&&side==='left'||state.expanded||d.rosterType==='normal'));if(!pool.length)return;state[side]=state[side].map(()=>pool[Math.floor(Math.random()*pool.length)].id);}
function showDetail(id){detailId=id;const d=registry.get(id);$('detail-trial').hidden=d.rosterType!=='normal';$('detail-title').textContent=d.name;$('detail-content').innerHTML=`<div class="detail-hero"><canvas id="detail-preview" width="288" height="200" aria-hidden="true"></canvas><div><p>${M.TYPE_NAMES[d.rosterType]}${isOriginal(id)?' · 原创角色':''}</p><p class="detail-tags">${esc((ArenaTags[id]||[]).join(' · '))}</p></div></div><p class="detail-desc">${esc(detailOf(d))}</p><div class="detail-stats"><div><small>基础生命</small><strong>${d.stats.maxHp}</strong></div><div><small>速度</small><strong>${d.stats.speed}</strong></div><div><small>半径</small><strong>${d.stats.radius}</strong></div></div>`;drawPreview($('detail-preview'),id);$('detail-favorite').textContent=state.favorites.includes(id)?'★ 已收藏':'☆ 收藏';$('detail-pick').disabled=!M.eligible(d,state,editing.side);$('detail-pick').textContent=$('detail-pick').disabled?'不适用于当前位置':'选入'+sideName(editing.side)+'第'+(editing.index+1)+'位';openDialog('detail');}
function renderSettings(tournament=false,run=null,battleMode=null){
 const slot=$(tournament?'tournament-settings-slot':'free-settings-slot');slot.appendChild($('match-settings'));
 const locked=!!run,settings=run?run.settings:state,boss=!tournament&&state.mode==='boss';
 $('wheel-setting').hidden=(run?run.settings.battleMode:battleMode||state.mode)!=='wheel';$('retain-dead-skills').checked=settings.retainDeadSkills!==false;$('retain-dead-skills').disabled=locked;
 $('physics').value=boss?'none':settings.physics;$('physics').disabled=locked||boss;
 $('physics-hint').textContent=boss?'Boss 挑战固定直线运动。':'';
 for(const k of ['pads','supplies','laser']){$('hazard-'+k).checked=settings.hazards[k];$('hazard-'+k).disabled=locked;}
 $('seed-label').textContent=tournament?'抽签种子':'对局种子';$('seed').value=run?String(run.drawSeed):state.seedText;$('seed').disabled=locked;
 $('random-setting').hidden=tournament;$('random-expanded').checked=state.expanded;$('settings-lock').hidden=!locked;
 mapPanel={settings,mode:tournament?'team':state.mode,locked};
 renderMapSettings();
}
const formatDimension=new Intl.NumberFormat('zh-CN',{maximumFractionDigits:1});
function renderMapPreview(){
 const {width,height}=M.mapDimensions({...mapPanel.settings,mode:mapPanel.mode},B);
 const dimensions=formatDimension.format(width)+' × '+formatDimension.format(height);
 const preset=$('map-preset');
 $('map-setting-summary').textContent=preset.selectedOptions[0].textContent+' · '+dimensions;
 $('map-dimensions').textContent=dimensions;
 $('map-area').textContent='面积 '+formatDimension.format(width*height);
 const canvas=$('map-preview'),c=canvas.getContext('2d');
 const scale=Math.min((canvas.width-36)/width,(canvas.height-36)/height);
 const w=width*scale,h=height*scale,x=(canvas.width-w)/2,y=(canvas.height-h)/2;
 c.clearRect(0,0,canvas.width,canvas.height);
 c.fillStyle='#232220';c.fillRect(x,y,w,h);
 c.strokeStyle='#37342e';c.lineWidth=1;c.beginPath();
 const grid=Math.max(14,20*scale);
 for(let offset=grid;offset<w;offset+=grid){c.moveTo(x+offset,y);c.lineTo(x+offset,y+h);}
 for(let offset=grid;offset<h;offset+=grid){c.moveTo(x,y+offset);c.lineTo(x+w,y+offset);}
 c.stroke();
 c.strokeStyle='#edbd66';c.lineWidth=2;c.strokeRect(x,y,w,h);
}
function renderMapSettings(){
 const map=mapPanel.settings.map;
 const custom=map.preset==='custom';
 $('map-preset').value=map.preset;
 $('map-ratio').value=$('map-ratio-slider').value=map.ratio;
 $('map-width').value=map.width;$('map-height').value=map.height;
 $('map-ratio-fields').hidden=custom;$('map-custom-fields').hidden=!custom;
 for(const id of ['map-preset','map-ratio','map-ratio-slider','map-width','map-height'])$(id).disabled=mapPanel.locked;
 $('map-invalid').hidden=true;
 renderMapPreview();
}
function editMap(event){
 if(mapPanel.locked)return;
 const input=event.target;
 if(input.id==='map-preset'){
  state.map.preset=input.value;save();renderMapSettings();return;
 }
 const field=input.id==='map-ratio-slider'?'ratio':input.id.replace('map-','');
 const invalid=$('map-invalid');
 if(!input.validity.valid){
  invalid.textContent=field==='ratio'?'宽高比例须在 0.5–2 之间。':'宽和高须为 100–900 的整数。';
  invalid.hidden=false;return;
 }
 const value=input.valueAsNumber;
 if(field==='ratio')$(input.id==='map-ratio'?'map-ratio-slider':'map-ratio').value=value;
 state.map[field]=value;
 const custom=state.map.preset==='custom';
 const fields=custom?['map-width','map-height']:['map-ratio'];
 invalid.hidden=fields.every(id=>$(id).validity.valid);
 save();renderMapPreview();
}
function commitSettings(){
 if(!$('retain-dead-skills').disabled)state.retainDeadSkills=$('retain-dead-skills').checked;
 if(!$('physics').disabled)state.physics=$('physics').value;for(const k of ['pads','supplies','laser'])state.hazards[k]=$('hazard-'+k).checked;state.expanded=$('random-expanded').checked;
 const value=$('seed').value.trim();if(value!==''&&(!/^\d{1,10}$/.test(value)||Number(value)>4294967295)){toast('种子须为 0–4294967295 的整数，已改为随机。');state.seedText='';$('seed').value='';}else state.seedText=value;
 save();renderMapPreview();
}
function seedValue(){return state.seedText===''?newSeed():Number(state.seedText)>>>0;}
function newSeed(){return crypto.getRandomValues(new Uint32Array(1))[0];}
function teardown(){
 session?.dispose();mechanisms?.dispose();
 if(engine?.game){for(const ball of engine.game.balls)engine.invokeHook(ball,'onBattleDispose');engine.entitySystem.reset();engine.visualEffectSystem.reset();engine.activeModeController()?.dispose();}
 session=null;mechanisms=null;engine=null;renderer=null;camera=null;accumulator=0;replaying=false;
}
function dropReplaySession(){if(!session||!replaying)return false;teardown();battleContext=null;settled=false;paused=false;lastFrame=0;return true;}
function battleSounds(isPaused){
 return {
  onBounce:(ball,intensity)=>{if(soundOn&&!isPaused())audio.impact(ball,intensity);},
  onSound:event=>{if(soundOn&&!isPaused())audio.playEvent(event);}
 };
}
function unlockAudio(){try{const ctx=audio.ensureContext();ctx?.resume().catch(()=>{});if(audio.master)audio.master.gain.value=.8;return true;}catch{return false;}}
function startMatch(){
 if(soundOn)unlockAudio();
 const error=M.validate(state,registry);if(error){toast(error);return;}
 const config=M.configFor(state,B);
 if(config.arena){
  try{B.normalizeBattleConfig(config,registry);}catch{toast('地图放不下当前阵容，请增大地图。');return;}
 }
 battleContext=null;rosterScroll=$('roster').scrollTop;matchState=M.clone(state);series=new M.Series(state.mode==='brawl'?1:state.series);startRound(seedValue(),false);
}
function startRound(seed,replay=false){
 if(soundOn)unlockAudio();
 closeDialogs();teardown();matchTimeLimit=M.timeLimit(matchState);roundTimedOut=false;roundSeed=seed>>>0;replaying=battleContext?Boolean(replay||battleContext.replay===true):Boolean(replay&&series.history.some(r=>r.round===series.round));if(battleContext)battleContext.replay=replaying;settled=false;paused=false;lastFrame=0;accumulator=0;
 const settings=matchState;
 try{
  ({engine,session,mechanisms}=ArenaForge.battle(settings,roundSeed,battleContext?.workshop,battleSounds(()=>paused)));
  duelStats=!battleContext&&settings.mode==='duel'&&series.length===1?new M.DuelStats(engine.game.teams):null;
  renderer=new B.CanvasRenderer($('arena'),engine,{enableGpu:false,targetPixelSize:800,fitArenaAspect:true,teamColors:state.teamRings?teamColors:null});
  cameraMinimum=M.standardMapSide(settings,B);
  dynamicCamera=M.hasDynamicCamera(engine.arena,cameraMinimum);
  $('arena-overview').hidden=!dynamicCamera;
  $('team-rings').hidden=settings.mode==='brawl';renderTeamRings();
  if(reduced.matches)renderer.readArenaShakeOffset=()=>({x:0,y:0});
  showScreen('battle');$('pause-indicator').hidden=true;$('pause').textContent='暂停';$('pause').disabled=false;$('step').disabled=true;
  resizeArena();renderHud();drawBattle();
  $('back').textContent=battleContext?(battleContext.backLabel||'‹ 返回赛程'):settings.spotlight?'‹ 自由选人':'‹ 调整阵容';$('back').focus({preventScroll:true});return true;
 }catch(error){console.error(error);const replayContext=battleContext?.replay===true,tournamentContext=!!battleContext;teardown();if(replayContext)battleContext=null;showScreen(tournamentContext?(battleContext?.returnScreen||'tournament'):'selection');toast('对局未能建立：'+error.message);return false;}
}
function resizeArena(){
 if($('battle').hidden||!renderer)return;
 const stage=$('stage'),wrap=$('arena-wrap'),overview=$('arena-overview');
 const {width,height}=engine.arena,stageWidth=stage.clientWidth,stageHeight=stage.clientHeight;
 const fit=(w,h)=>Math.min(w/width,h/height,700/Math.max(width,height));
 const overviewWidth=Math.max(82,Math.min(126,Math.round(stageWidth*.16)));
 const overviewHeight=Math.max(60,Math.min(116,Math.round(overviewWidth*height/width)));
 const beside=!matchMedia('(max-width: 690px)').matches;
 if(dynamicCamera){
  stage.style.setProperty('--overview-width',overviewWidth+'px');
  const map=$('arena-minimap');
  map.style.height=overviewHeight+'px';
  const pixelWidth=(overviewWidth-12)*2;
  if(map.width!==pixelWidth)map.width=pixelWidth;
  if(map.height!==overviewHeight*2)map.height=overviewHeight*2;
 }
 const widthReserved=dynamicCamera&&beside?overviewWidth+16:0;
 const heightReserved=dynamicCamera&&!beside?overview.offsetHeight+14:0;
 const scale=fit(Math.max(12,stageWidth-widthReserved-6),Math.max(12,stageHeight-heightReserved-6));
 wrap.style.width=width*scale+'px';wrap.style.height=height*scale+'px';
 const pixels=Math.max(1,Math.min(1600,Math.round(Math.max(width,height)*scale*Math.min(devicePixelRatio||1,2))));
 if(renderer.targetPixelSize!==pixels){
  renderer.targetPixelSize=pixels;renderer.configureCanvas();
 }
 const overlay=$('hazards'),canvas=$('arena');
 if(overlay.width!==canvas.width)overlay.width=canvas.width;
 if(overlay.height!==canvas.height)overlay.height=canvas.height;
}
function drawMinimap(arena,fighters){
 const map=$('arena-minimap'),c=map.getContext('2d');
 const scale=Math.min((map.width-12)/arena.width,(map.height-12)/arena.height);
 const x=(map.width-arena.width*scale)/2,y=(map.height-arena.height*scale)/2;
 const projectX=world=>x+(world-arena.left)*scale,projectY=world=>y+(world-arena.top)*scale;
 c.clearRect(0,0,map.width,map.height);
 c.fillStyle='#282722';c.fillRect(x,y,arena.width*scale,arena.height*scale);
 c.strokeStyle='#8a7554';c.lineWidth=2;c.strokeRect(x,y,arena.width*scale,arena.height*scale);
 c.save();c.beginPath();c.rect(x,y,arena.width*scale,arena.height*scale);c.clip();
 for(const ball of fighters){
  c.fillStyle=teamColors[ball.teamId]&&matchState.mode!=='brawl'&&state.teamRings?teamColors[ball.teamId]:ball.color;
  c.beginPath();c.arc(projectX(ball.x),projectY(ball.y),Math.max(2.4,ball.radius*scale*.7),0,Math.PI*2);c.fill();
 }
 const left=projectX(camera.x),top=projectY(camera.y),width=camera.width*scale,height=camera.height*scale;
 c.fillStyle='rgba(4,5,8,.35)';
 c.beginPath();c.rect(x,y,arena.width*scale,arena.height*scale);c.rect(left,top,width,height);c.fill('evenodd');
 c.strokeStyle='#f5d88e';c.lineWidth=3;c.strokeRect(left+1,top+1,Math.max(0,width-2),Math.max(0,height-2));
 c.restore();
}
function drawBattle(dt=0){
 if(!renderer||!engine?.game)return;
 const arena=engine.arena;
 const fighters=dynamicCamera?engine.game.teams.flatMap(team=>team.balls).filter(ball=>
  ball.hp>0&&engine.isBallActive(ball)&&renderer.isRenderableBall(ball)):[];
 camera=M.cameraFrame(arena,fighters,cameraMinimum,reduced.matches&&fighters.length?null:camera,dt);
 renderer.draw(camera,ForgeArt.field);
 const c=$('hazards').getContext('2d'),{scale,x,y}=renderer.viewportTransform(camera);
 c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,c.canvas.width,c.canvas.height);
 c.setTransform(scale,0,0,scale,x,y);
 const shake=renderer.readArenaShakeOffset();
 c.save();arena.tracePath(c);c.clip();c.translate(shake.x,shake.y);mechanisms.draw(c);c.restore();
 if(dynamicCamera)drawMinimap(arena,fighters);
}
function renderHud(){
 if(!engine)return;
 const g=engine.game,s=matchState;
 $('scoreboard').classList.toggle('is-brawl',s.mode==='brawl');
 $('timer').textContent=`${clockText((session?.steps||0)/60)} / ${clockText(matchTimeLimit)}`;
 $('match-label').textContent=battleContext?(battleContext.title+(replaying?' · 重放':'')):M.MODES[s.mode]+(s.mode!=='brawl'&&series.length>1?` · 第 ${series.round} 局${replaying?' · 重放':''}`:replaying?' · 重放':'');
 $('match-label').title=$('match-label').textContent;
 const teamHtml=(balls,right=false)=>{balls=visibleTeam(balls,right?1:0);const hp=balls.reduce((n,b)=>n+Math.max(0,b.hp),0),max=balls.reduce((n,b)=>n+b.maxHp,0),names=balls.map(b=>b.name+(b.hp<=0?' ×':b.isModeBench?' ·候场':'')).join(' / ')||'无上场角色';return `<div class="team-score ${right?'right':''}"><button class="names" data-team-roster="${right?1:0}" aria-label="查看${right?'蓝方':'红方'}阵容" title="${esc(names)}">${esc(names)} <small aria-hidden="true">⌄</small></button><span class="hp-data">${Math.ceil(hp)} / ${Math.ceil(max)} HP${balls.length>1?' · '+balls.filter(b=>b.hp>0).length+' 人存活':''}</span><div class="hp-track"><div class="hp-fill" style="width:${max?Math.min(100,hp/max*100):0}%"></div></div></div>`;};
 const originals=g.teams.map(t=>t.balls),sides=s.mode==='brawl'?[originals[0].slice(0,Math.ceil(originals[0].length/2)),originals[0].slice(Math.ceil(originals[0].length/2))]:originals;
 $('score-left').innerHTML=teamHtml(sides[0]);$('score-right').innerHTML=teamHtml(sides[1],true);
 $('series-score').innerHTML=battleContext?'VS':`<span>${series.scores[0]}</span><small>:</small><span>${series.scores[1]}</span>`;
 const enabled=[s.hazards.pads?'弹射垫':'',s.hazards.supplies?'急救补给':'',s.hazards.laser?'横扫激光':''].filter(Boolean);
 $('battle-note').textContent=`种子 ${roundSeed} · ${enabled.length?enabled.join(' / '):'无场地机关'}${settled?' · 查看结果':paused?' · 已暂停':''}`;
 $('battle-note').disabled=!settled;$('pause').disabled=settled;$('step').disabled=settled||!paused;$('skills').disabled=settled;
}
function skillGroups(){
 if(matchState.mode==='brawl')return [{label:'混战选手',balls:engine.game.balls,blue:false,brawl:true}];
 return engine.game.teams.map((team,index)=>({label:matchState.mode==='boss'&&index===0?'红方 · BOSS':index===0?'红方':'蓝方',balls:team.balls,blue:index===1}));
}
function skillRow(ball,index=0){
 const d=ball.definition;
 const current=statusOf(ball)==='当前上场',tags=ArenaTags[ball.id]||[];
 const meta=[d?M.TYPE_NAMES[d.rosterType]:'角色',...tags,statusOf(ball),`${Math.ceil(Math.max(0,ball.hp))} / ${Math.ceil(ball.maxHp)} HP`].join(' · ');
 return `<article class="skills-row ${current?'current-active':''}"><span class="mini-dot" style="background:${ball.color}"></span><div class="skills-main"><div class="skills-name">${matchState.mode==='wheel'?index+1+'. ':''}${esc(ball.name)}<small>${esc(meta)}</small></div><p class="skills-desc">${esc(d?detailOf(d):'暂无技能说明')}</p></div></article>`;
}
function renderSkills(){
 $('skills-body').innerHTML=skillGroups().map(group=>{
  const rows=group.balls.map(skillRow).join('');
  return `<section class="skills-team ${group.blue?'blue':''} ${group.brawl?'brawl':''}"><h3>${esc(group.label)}<small>${group.balls.filter(b=>b.hp>0).length} 人存活</small></h3><div class="skills-list">${rows}</div></section>`;
 }).join('');
}
function openSkills(){
 if(!session||!engine||settled)return;
 skillsAutoResume=!paused;
 if(skillsAutoResume)pause(true);
 renderSkills();
 if(!$('skills-dialog').open)$('skills-dialog').showModal();
}
function timeoutTeams(){
 const teams=engine.game.teams;
 if(!Array.isArray(teams)||teams.length<2)return null;
 const scores=teams.map(team=>engine.teamHpScore(team));
 if(scores[0].hp===scores[1].hp)return null;
 return scores[0].hp>scores[1].hp?{winner:teams[0],loser:teams[1]}:{winner:teams[1],loser:teams[0]};
}
function timeoutBrawlBall(){
 const controller=engine.activeModeController();
 const entrants=controller&&typeof controller.brawlEntrants==='function'?[...controller.brawlEntrants().values()]:[];
 let winner=null,tied=false;
 for(const ball of entrants){
  if(!winner||ball.hp>winner.hp){winner=ball;tied=false;}
  else if(ball.hp===winner.hp)tied=true;
 }
 return tied?null:winner;
}
function endByTimeout(){
 if(!engine||engine.game.state!=='running')return;
 roundTimedOut=true;
 if(matchState.mode==='brawl'){
  const winner=timeoutBrawlBall();
  engine.endBattle(null,null,winner);
  return;
 }
 const result=timeoutTeams();
 if(!result){engine.endBattle(null,null);return;}
 engine.endBattle(result.winner,result.loser);
 for(const ball of engine.runtimeBallsOfTeam(result.loser)){
  if(ball.hp<=0||ball.deathNotified)continue;
  ball.deathNotified=true;ball.diedAt=engine.game.time;
 }
}
function advanceSteps(count){
 const limitSteps=matchTimeLimit*60;
 for(let i=0;i<count&&session&&engine.game.state==='running'&&!settled;i++){
  session.advance(1/60);
  if(duelStats)duelStats.record(session.steps,engine.game.teams);
  if(session.steps>=limitSteps&&engine.game.state==='running'){endByTimeout();break;}
 }
 if(engine?.game.state==='ended'&&!settled)finishRound();
}
function duelResult(winner){
 const solo=!battleContext&&matchState.mode==='duel'&&series.length===1;
 const defend=$('defend'),challenge=$('challenge-champion');
 challenge.hidden=true;challenge.onclick=null;
 defend.hidden=true;defend.onclick=null;
 $('result').classList.toggle('duel-result',solo);
 if(!solo)return;
 const balls=engine.game.teams.map(team=>team.balls[0]);
 $('result-score').innerHTML=balls.map(b=>'<div>'+esc(b.name)+'<strong>'+Math.ceil(Math.max(0,b.hp))+' HP</strong></div>').join('<i>'+clockText(session.steps/60)+'</i>');
 // A finished solo replay returns to the same scored duel. Keep its session
 // available while visiting the workshop and coming back to the report.
 replaying=false;
 $('result-subtitle').textContent=roundTimedOut?'限时结束，比较剩余生命':winner===null?'双方同时退场':duelStats.describe(winner);
 $('edit-result').textContent=matchState.spotlight?'自由选人':'调整阵容';
 if(winner===null)return;
 const champion=balls[winner];
 if(champion.definition.rosterType!=='normal')return;
 challenge.hidden=false;
 challenge.onclick=()=>ArenaStudio.challenge(champion.id,()=>{
  showScreen('battle');openDialog('result');
 });
 const pool=duelPool.filter(d=>!balls.some(b=>d.id===b.id));
 const challenger=pool[Math.floor(B.createSeededRandom(roundSeed^0xa32c6f78)()*pool.length)];
 defend.textContent=champion.name+' 守擂 · 迎战'+challenger.name+' →';
 defend.hidden=false;
 defend.onclick=()=>{
  // Start a separate single bout without replacing the saved free-play lineup.
  matchState={...matchState,spotlight:true,[winner===0?'right':'left']:[challenger.id]};
  series=new M.Series(1);startRound(newSeed());
 };
}
function finishRound(){
 settled=true;paused=true;accumulator=0;
 const g=engine.game,winner=matchState.mode==='brawl'?null:g.winnerTeam?.id==='left'?0:g.winnerTeam?.id==='right'?1:null;
 if(!replaying&&!battleContext)series.record(winner);
 const winName=matchState.mode==='brawl'?(g.winner?.name||null):winner===0?'红方':winner===1?'蓝方':null;
 $('result-title').textContent=winName?winName+'获胜':'本局平局';
 const baseSubtitle=replaying?'原种子重放 · 不重复计入比分':series.complete&&series.length>1?(series.draws>=3?'连续三局平局，系列赛并列结束。':(series.scores[0]>series.scores[1]?'红方':'蓝方')+'赢得系列赛。'):'本局已结束，可重放或调整阵容。';
 $('result-subtitle').textContent=(roundTimedOut?'限时结束，按剩余总生命判定。':'')+baseSubtitle;
 $('result-score').textContent=matchState.mode==='brawl'?'':series.scores.join(' : ');
 $('next-round').hidden=(!!battleContext&&replaying)||series.complete||matchState.mode==='brawl';
 $('rematch').hidden=!!battleContext;$('edit-result').textContent=battleContext?(battleContext.backLabel||'返回赛程'):'调整阵容';$('next-round').textContent='下一局';
 if(battleContext){const result=battleContext.onFinish({winner,seed:roundSeed,replay:replaying})||{};$('result-title').textContent=result.title||$('result-title').textContent;$('result-subtitle').textContent=(roundTimedOut?'限时结束，按剩余总生命判定。':'')+(result.subtitle||'');$('result-score').textContent=result.score||'';if(!replaying)$('next-round').hidden=false;$('next-round').textContent=result.nextLabel||'下一场';}
 duelResult(winner);
 $('reverse-result').hidden=matchState.mode==='brawl';
 $('pause-indicator').hidden=true;renderHud();openDialog('result');
}
function pause(value=!paused){if(!session||settled)return;paused=value;accumulator=0;$('pause').textContent=paused?'继续':'暂停';$('pause-indicator').hidden=!paused;renderHud();}
function returnToSelection(){if(battleContext){const context=battleContext;dropReplaySession();context.onBack();return;}closeDialogs();teardown();showScreen('selection');paused=false;renderSelection();$('roster').scrollTop=rosterScroll;$('start').focus({preventScroll:true});}
function frame(time){
 try{
  if(!$('home').hidden)drawHomeDemo(lastFrame?Math.min(.1,(time-lastFrame)/1000):0);
  if(session&&!$('battle').hidden){const dt=lastFrame?Math.min(.1,(time-lastFrame)/1000):0;if(!paused&&!settled){accumulator+=dt*speed;const steps=Math.floor((accumulator+1e-9)*60);accumulator-=steps/60;advanceSteps(steps);}
   drawBattle(dt);if(time-lastHud>100){renderHud();lastHud=time;}
  }
 }catch(error){console.error(error);pause(true);toast('对战遇到问题，已暂停。可返回选人后重试。');}
 lastFrame=time;requestAnimationFrame(frame);
}
$('version').textContent='v'+GAME_VERSION;
$('tag').innerHTML='<option value="all">全部机制</option>'+[...new Set(Object.values(ArenaTags).flat())].map(t=>`<option>${t}</option>`).join('');
if(![...$('tag').options].some(o=>o.value===state.tag))state.tag='all';$('tag').value=state.tag;$('search').value=state.search;
$('mode').addEventListener('change',modeChanged);$('series').addEventListener('change',()=>{state.series=Number($('series').value);save();});
$('lineup').addEventListener('click',event=>{
 const button=event.target.closest('button');if(!button)return;
 if(button.dataset.side){editing={side:button.dataset.side,index:Number(button.dataset.slot)};renderSelection();markCards();$('lineup').querySelector(`[data-side="${editing.side}"][data-slot="${editing.index}"]`)?.focus({preventScroll:true});return;}
 if(button.id==='swap'){[state.left,state.right]=[state.right,state.left];}
 if(button.dataset.random)randomTeam(button.dataset.random);
 if(button.dataset.clear)state[button.dataset.clear]=state[button.dataset.clear].map(()=>null);
 if(button.dataset.count){const side=button.dataset.count,arr=listFor(side);if(button.dataset.delta==='1')arr.push(null);else arr.pop();if(editing.side===side&&editing.index>=arr.length)editing.index=arr.length-1;}
 save();renderSelection();markCards();
});
$('roster').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.pick)pick(b.dataset.pick);if(b.dataset.info)showDetail(b.dataset.info);if(b.dataset.favorite)favorite(b.dataset.favorite);});
$('filters').addEventListener('click',e=>{const b=e.target.closest('[data-filter]');if(!b)return;state.filter=b.dataset.filter;save();renderRoster();});
$('search').addEventListener('input',()=>{state.search=$('search').value;save();renderRoster();});$('tag').addEventListener('change',()=>{state.tag=$('tag').value;save();renderRoster();});
$('random-all').onclick=()=>{for(const side of state.mode==='brawl'?['brawl']:['left','right'])randomTeam(side);save();renderSelection();markCards();};
$('detail-favorite').onclick=()=>favorite(detailId);$('detail-pick').onclick=()=>{pick(detailId);$('detail').close();};
$('detail-trial').onclick=()=>ArenaStudio.challenge(detailId);
$('help').onclick=()=>{
 const section=['studio','club','tournament','battle'].find(id=>!$(id).hidden)||'selection';
 const body=$('help-dialog').querySelector('.help-copy');
 for(const topic of body.querySelectorAll('details'))topic.open=topic.dataset.screen===section;
 openDialog('help-dialog');body.scrollTop=0;
 const topic=body.querySelector('details[open]');if(topic)body.scrollTop=topic.offsetTop-body.firstElementChild.offsetTop;
};
for(const d of document.querySelectorAll('dialog')){d.addEventListener('click',e=>{if(e.target.closest('[data-close]'))d.close();if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}});}
$('match-settings').addEventListener('change',commitSettings);
$('map-settings').onclick=()=>{renderMapSettings();openDialog('map-dialog');};
$('map-preset').addEventListener('change',editMap);
for(const id of ['map-ratio','map-ratio-slider','map-width','map-height'])$(id).addEventListener('input',editMap);
$('start').onclick=startMatch;$('pause').onclick=()=>pause();$('skills').onclick=openSkills;$('step').onclick=()=>{if(paused&&!settled){advanceSteps(1);drawBattle();renderHud();}};
$('speeds').onclick=e=>{const b=e.target.closest('[data-speed]');if(!b)return;speed=Number(b.dataset.speed);state.speed=speed;save();for(const el of $('speeds').children){el.classList.toggle('active',el===b);el.setAttribute('aria-pressed',String(el===b));}};
$('scoreboard').onclick=event=>{const button=event.target.closest('[data-team-roster]');if(!button||!engine)return;lineupAutoResume=!paused&&!settled;const i=Number(button.dataset.teamRoster),all=engine.game.teams.map(t=>t.balls),balls=matchState.mode==='brawl'?(i===0?all[0].slice(0,Math.ceil(all[0].length/2)):all[0].slice(Math.ceil(all[0].length/2))):all[i];$('lineup-detail-title').textContent=matchState.mode==='brawl'?'混战选手':(i===0?'红方':'蓝方')+'阵容';$('lineup-detail-body').innerHTML=visibleTeam(balls,i).map(skillRow).join('')||'<p>无上场角色</p>';openDialog('lineup-detail');};
$('lineup-detail').addEventListener('close',()=>{const resume=lineupAutoResume;lineupAutoResume=false;if(resume&&!settled&&!document.hidden&&!$('battle').hidden)pause(false);});
$('skills-dialog').addEventListener('close',()=>{const resume=skillsAutoResume;skillsAutoResume=false;if(resume&&!settled&&!document.hidden&&!$('battle').hidden)pause(false);});
$('back').onclick=returnToSelection;$('restart').onclick=()=>{if(session)startRound(roundSeed,replaying||(battleContext?settled:true));};
$('reverse-result').onclick=()=>{
 if(!settled||!session)return;
 $('result').close();
 ArenaReverse.open(matchState,roundSeed,battleContext?.workshop,session.steps,()=>openDialog('result'));
};
$('replay-result').onclick=()=>startRound(roundSeed,true);$('rematch').onclick=()=>{series=new M.Series(matchState.mode==='brawl'?1:matchState.series);startRound(newSeed(),false);};$('edit-result').onclick=returnToSelection;
$('next-round').onclick=()=>{if(battleContext){if(replaying)return;battleContext.onNext();return;}if(series.next())startRound(newSeed(),false);};
$('battle-note').onclick=()=>{if(settled)openDialog('result');};
function renderSound(){ $('sound').textContent=soundOn?'声音开':'声音关';$('sound').setAttribute('aria-pressed',String(soundOn));}
function renderTeamRings(){$('team-rings').setAttribute('aria-pressed',String(state.teamRings));}
$('team-rings').onclick=()=>{
 state.teamRings=!state.teamRings;
 if(renderer)renderer.teamColors=state.teamRings?teamColors:null;
 if(homeDemo)homeDemo.renderer.teamColors=state.teamRings?teamColors:null;
 renderTeamRings();save();drawBattle();
};
$('sound').onclick=()=>{soundOn=!soundOn;if(soundOn&&!unlockAudio()){soundOn=false;toast('此浏览器暂不支持声音。');}if(!soundOn&&audio.master)audio.master.gain.value=0;state.soundOn=soundOn;renderSound();save();};
document.addEventListener('pointerdown',()=>{if(soundOn)unlockAudio();},{passive:true});
document.addEventListener('keydown',()=>{if(soundOn)unlockAudio();});
renderSound();for(const button of $('speeds').children){const active=Number(button.dataset.speed)===speed;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));}

function focusPause(){if(session&&!paused&&!settled)pause(true);}window.addEventListener('blur',focusPause);document.addEventListener('visibilitychange',()=>{if(document.hidden)focusPause();});
window.addEventListener('keydown',e=>{if($('battle').hidden||document.querySelector('dialog[open]'))return;if(['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName))return;if(e.code==='Space'&&session&&!settled&&e.target.id!=='team-rings'){e.preventDefault();pause();}if(e.key==='Escape'&&session&&!settled){e.preventDefault();pause(true);}});
new ResizeObserver(resizeArena).observe($('stage'));window.addEventListener('resize',resizeArena);
$('home-back').onclick=()=>!$('studio').hidden&&ArenaStudio.returnTo?ArenaStudio.returnTo():goHome();
$('home-free').onclick=enterFree;
$('home-duel').onclick=$('home-play').onclick=$('home-continue-free').onclick=startSpotlight;
$('home-shuffle').onclick=()=>{disposeHomeDemo();drawHomeDemo(0);};
normalizeForMode();renderSelection();renderRoster();showScreen('home');requestAnimationFrame(frame);
globalThis.ArenaApp={teamColors,drawPreview,battleSounds,showScreen,goHome,enterFree,startExternalMatch,resumeExternalMatch,discardExternalMatch,renderSettings,openDialog,openSkills,toast,esc,get context(){return battleContext;},get state(){return state;},get session(){return session;},get engine(){return engine;},get mechanisms(){return mechanisms;},get series(){return series;},get paused(){return paused;},get seed(){return roundSeed;},get settled(){return settled;},get replaying(){return replaying;},get timeLimit(){return matchTimeLimit;},get timedOut(){return roundTimedOut;},startMatch,advanceSteps,pause,returnToSelection,startRound,renderSelection,renderRoster};
})();
