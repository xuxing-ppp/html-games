(function(root){
'use strict';
const A=root.ArenaApp,B=root.BallBattle,F=root.ArenaForge,G=root.ForgeBoard,art=root.ForgeArt;
const $=id=>document.getElementById(id),cv=$('forge-canvas'),ctx=cv.getContext('2d');
const reduced=matchMedia('(prefers-reduced-motion:reduce)'),key='ball-arena-studio-v1';
const clone=ArenaModel.clone,roles=B.ballRegistry.listByRosterType('normal');
const initial={orb:F.base,layout:G.preset('双子星')};
function parseProject(p){return {orb:F.blueprint(p.orb),layout:G.read(p.layout)};}
let saved,returnTo=null;
try{saved=JSON.parse(localStorage.getItem(key));}catch{}
const library=Array.isArray(saved?.library)?saved.library.slice(0,12).filter(p=>p?.orb).map(parseProject).filter(p=>F.cost(p.orb)<=100&&!unpaired(p.layout)):[];
let project=parseProject(saved?.draft?.orb?saved.draft:initial),slot=-1,dirty=false;
let opponent=typeof saved?.opponent==='string'?saved.opponent:'arenaSpring';
let displayed='orb',part='weapon',tool='portal',selected=-1,drag=null,history=[],trial=null;
let timer=0,last=0,raf=0,undoDelete=-1,badStorage=false;
function unpaired(items){return items.filter(p=>p.kind==='portal').length%2;}
const money=()=>F.cost(project.orb),odd=()=>unpaired(project.layout);
const rand=arr=>arr[Math.floor(Math.random()*arr.length)];
const seed=()=>Number($('forge-seed').value)>>>0;
function save(){
 try{localStorage.setItem(key,JSON.stringify({library,draft:project,opponent,seed:seed()}));return true;}
 catch{if(!badStorage)A.toast('本地存储不可用，本次修改仅在当前页面有效。');badStorage=true;return false;}
}
function icon(canvas,k,color){
 const c=canvas.getContext('2d');c.save();c.scale(canvas.width/44,canvas.height/44);c.translate(22,22);
 if(canvas.parentElement.dataset.gear){if(k==='rail')c.rotate(-.6);G.icon(c,k,0);}
 else art.emblem(c,k,color);c.restore();
}
function marker(button,on){button.setAttribute('aria-pressed',String(on));}
function refresh(){
 const orb=project.orb,n=money();
 $('forge-cost').textContent=n+' / 100';
 $('forge-meter').style.width=Math.min(100,n)+'%';$('studio').classList.toggle('over',n>100);
 $('forge-play').disabled=displayed!=='trial'&&(n>100||!!odd());
 $('forge-save').disabled=n>100||!!odd();
 $('forge-save').textContent=slot<0?'保存作品':dirty?'更新作品':'已保存';
 if(displayed==='trial')return;
 if(displayed==='orb'){
  $('forge-badge').textContent=orb.name;
  $('forge-caption').textContent=Object.keys(F.parts).map(k=>F.parts[k][orb[k]][0]).join('  ·  ');
  $('forge-tip').textContent=n>100?'超出 '+(n-100)+' 点，点「性能」降低数值后即可试打。':
    part==='stats'?'生命、伤害每格 4 点，移速每格 3 点。':part==='shell'?(orb.paint?'已使用手绘球面。选择预设外形会替换画作。':'外形和颜色不会改变碰撞半径。'):F.parts[part][orb[part]][2];
  if(odd())$('forge-tip').textContent='擂台上有未配对的传送门，请再放一个或删除它。';
 }else{
  $('forge-badge').textContent='';$('forge-caption').textContent='';
  const p=project.layout[selected];
  $('field-count').textContent=project.layout.length+' / 16';
  $('field-tip').textContent=odd()?'再放一扇传送门，完成配对。':n>100?'小球超预算，请回到「造小球」调整性能。':G.kinds[tool][1]+' 点空地放置，拖动可移位。';
  $('field-undo').disabled=!history.length;$('field-rotate').disabled=!p||!['slide','rail'].includes(p.kind);
  $('field-delete').disabled=!p;
  document.querySelectorAll('[data-gear]').forEach(el=>marker(el,el.dataset.gear===tool));
 }
 $('forge-badge').hidden=$('forge-caption').hidden=displayed!=='orb';
}
function renderParts(){
 const d=project.orb,shell=part==='shell',stats=part==='stats';
 $('part-picks').hidden=stats;$('forge-stats').hidden=!stats;$('forge-colors').hidden=!shell;
 $('part-picks').classList.toggle('shells',shell);
 $('forge-name').value=d.name;
 document.querySelectorAll('[data-part]').forEach(el=>marker(el,el.dataset.part===part));
 if(stats){
  $('forge-stats').innerHTML=[['life','生命'],['power','伤害'],['speed','移速']].map(([k,n])=>
   '<label>'+n+'<input data-stat="'+k+'" type="range" min="0" max="8" step="1" value="'+d[k]+'"><output id="value-'+k+'"></output></label>').join('');
  statLabels();
 }else{
  $('part-picks').innerHTML=Object.entries(shell?F.shells:F.parts[part]).map(([k,item])=>
   '<button data-piece="'+k+'" aria-pressed="'+(d[part]===k&&!(shell&&d.paint))+'"><canvas width="144" height="144"></canvas><b>'+(shell?item:item[0])+'</b>'+(shell?'':'<small>'+item[1]+' 点</small>')+'</button>').join('');
  for(const canvas of $('part-picks').querySelectorAll('canvas'))icon(canvas,canvas.parentElement.dataset.piece,d.color);
  if(shell){
   $('forge-colors').innerHTML=F.palette.map((hex,i)=>'<button style="--paint:'+hex+'" aria-label="颜色 '+(i+1)+'" data-paint="'+hex+'" aria-pressed="'+(hex===d.color)+'"></button>').join('')+
    '<input type="color" aria-label="自选颜色" value="'+d.color+'">';
  }
 }
 refresh();
}
function statLabels(){
 const d=project.orb;
 $('value-life').textContent=F.stats(d).maxHp;
 $('value-power').textContent=Math.round(100*F.strength(d))+'%';
 $('value-speed').textContent=F.stats(d).speed;
}
function opponents(){
 const choices=library.map((p,i)=>['saved'+i,'我的 · '+p.orb.name]);
 choices.push(['mirror','镜像 · 当前小球'],...roles.map(d=>[d.id,d.name]));
 if(!choices.some(([id])=>opponent===id))opponent='arenaSpring';
 $('forge-opponent').replaceChildren(...choices.map(([id,name])=>new Option(name,id)));
 $('forge-opponent').value=opponent;
}
function edit(){dirty=true;refresh();save();}
function remember(){
 history.push(clone(project.layout));if(history.length>36)history.shift();
}
function changeMode(mode){
 if(trial){trial.sim.dispose();trial=null;}
 displayed=mode;drag=null;
 $('studio').dataset.mode=mode;
 $('assemble').hidden=mode!=='orb';$('blueprint').hidden=mode!=='field';$('trial-tools').hidden=mode!=='trial';
 $('forge-badge').hidden=$('forge-caption').hidden=mode!=='orb';
 marker($('edit-orb'),mode==='orb');marker($('edit-field'),mode==='field');
 $('forge-play').textContent=mode==='trial'?'← 回去改造':'▶ 试打一局';
 for(const id of ['forge-opponent','forge-seed','forge-seed-next'])$(id).disabled=mode==='trial';
 if(mode==='orb')renderParts();else refresh();
}
function projectIcon(p,i,sample){
 const button=document.createElement('button');button.dataset.project=i;
 if(sample)button.dataset.sample='true';
 const c=document.createElement('canvas');c.width=c.height=128;
 const artCtx=c.getContext('2d');artCtx.scale(2,2);art.draw(artCtx,p.orb,32,32,13,-.6);
 button.append(c);
 const text=document.createElement('span');text.textContent=p.orb.name;button.append(text);
 if(!sample){
  const small=document.createElement('small');small.textContent=F.cost(p.orb)+' 点 · '+p.layout.length+' 件机关';button.append(small);
 }
 return button;
}
function gallery(){
 const list=$('forge-gallery'),samples=$('forge-samples');
 list.replaceChildren();samples.replaceChildren();
 if(!library.length)list.textContent='还没有作品。保存后可在这里读取。';
 library.forEach((p,i)=>{
  const row=document.createElement('div'),del=document.createElement('button');
  del.dataset.delete=i;del.textContent=undoDelete===i?'确认删除':'删除';row.append(projectIcon(p,i,false),del);list.append(row);
 });
 F.presets.forEach((orb,i)=>samples.append(projectIcon({orb},i,true)));
 $('save-copy').disabled=money()>100||!!odd()||library.length>=12;
}
function store(index){
 if(index<0&&library.length>=12){A.toast('作品库已满，删除旧作品可腾出位置。');return;}
 slot=index<0?library.length:index;library[slot]=clone(project);dirty=false;
 $('blueprints').close();opponents();refresh();
 if(save())A.toast('已保存「'+project.orb.name+'」，可作试打对手或签约俱乐部。');
 else A.toast('仅保存到当前页面，浏览器未允许持久保存。');
}
function userLoad(p,i){
 project=clone(p);slot=i;selected=-1;history=[];dirty=false;$('field-preset').value='';
 $('blueprints').close();changeMode('orb');save();
}
function drawField(){
 ctx.save();ctx.scale(cv.width/240,cv.height/240);art.field(ctx,{left:0,top:0,width:240,height:240});
 for(const x of [60,180]){
  ctx.strokeStyle=x===60?'#ff826166':'#7fb7ff66';ctx.lineWidth=.9;
  ctx.setLineDash([3,4]);ctx.beginPath();ctx.arc(x,120,15,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);
 }
 G.draw(ctx,project.layout,0,selected);
 if(drag?.point){ctx.globalAlpha=.58;G.draw(ctx,[drag.point],0,0);}
 ctx.restore();
}
function position(e){
 const r=cv.getBoundingClientRect();return {x:(e.clientX-r.left)*240/r.width,y:(e.clientY-r.top)*240/r.height};
}
cv.onpointerdown=e=>{
 if(displayed!=='field'||drag)return;
 const pos=position(e);cv.setPointerCapture(e.pointerId);e.preventDefault();
 const i=project.layout.findIndex(item=>Math.hypot(item.x-pos.x,item.y-pos.y)<G.kinds[item.kind][2]+4);
 if(i>=0)tool=project.layout[i].kind;
 selected=i;drag={id:e.pointerId,i,start:pos};refresh();
};
cv.onpointermove=e=>{
 if(!drag||e.pointerId!==drag.id)return;
 const pos=position(e);
 if(Math.hypot(pos.x-drag.start.x,pos.y-drag.start.y)>3)drag.point=G.snap({...project.layout[selected],kind:tool,...pos});
};
cv.onpointerup=e=>{
 if(!drag||e.pointerId!==drag.id)return;
 const {i,point}=drag;drag=null;
 if(!point&&i>=0)return;
 if(i<0&&project.layout.length>=16){A.toast('最多摆放 16 件机关');return;}
 const p=point||G.snap({...position(e),kind:tool});
 if(!G.free(project.layout,p,i)){A.toast('机关离得太近，换个位置试试。');return;}
 remember();selected=i<0?project.layout.length:i;project.layout[selected]=p;$('field-preset').value='';edit();
};
cv.onpointercancel=()=>{drag=null;};
function begin(){
 if(money()>100||odd())return;
 const options={forgeA:clone(project.orb),layout:clone(project.layout)};
 if(opponent==='mirror')options.forgeB=clone(project.orb);
 else if(opponent.startsWith('saved'))options.forgeB=clone(library[Number(opponent.slice(5))].orb);
 const state=F.trialState(options.forgeB?'forgeB':opponent);
 const previous=displayed==='trial'?trial.previous:displayed;
 changeMode('trial');
 try{
  const sim=F.battle(state,seed(),options,A.battleSounds(()=>!trial||trial.paused));
  trial={previous,sim,state,options,view:art.viewer(sim,cv,A.state.teamRings),paused:false,speed:1,carry:0,seed:seed()};
  $('trial-speed').textContent='1 倍速';$('trial-pause').textContent='暂停';
  $('trial-tip').textContent='红方是你的作品。点「回去改造」调优，再用相同种子试打。';
  score();
 }catch(error){changeMode(previous);A.toast('无法开始试打，请换一个对手。');console.error(error);}
}
function score(){
 const {sim}=trial;
 const hp=sim.engine.game.teams.map(team=>team.balls[0]);
 $('trial-result').textContent=sim.done?(sim.winner==='left'?'试打获胜':sim.winner==='right'?'试打落败':'势均力敌'):trial.paused?'试打暂停':'试打中';
 $('trial-clock').textContent=(sim.session.steps/60).toFixed(1)+' 秒';
 $('trial-hp').innerHTML=hp.map(v=>'<div><strong>'+A.esc(v.name)+'</strong><span>'+Math.ceil(Math.max(0,v.hp))+' / '+v.maxHp+'</span></div><div class="hp-track"><div class="hp-fill" style="width:'+Math.max(0,Math.min(100,v.hp/v.maxHp*100))+'%"></div></div>').join('');
 $('trial-pause').disabled=$('trial-speed').disabled=sim.done;
 $('trial-reverse').hidden=!sim.done;
 if(sim.done)$('trial-tip').textContent=sim.winner==='left'?'保存后可在俱乐部选秀时签约这颗球。':'想改变结局？点「逆转一笔」画一面弹墙。';
}
function pause(on){
 if(!trial||trial.sim.done)return;
 trial.paused=on;$('trial-pause').textContent=on?'继续':'暂停';score();
}
let lastScore=0;
function frame(t){
 const dt=Math.min(.1,(t-last)/1000);last=t;
 if($('studio').hidden)return;
 if(!document.querySelector('dialog[open]')){
  if(!reduced.matches)timer+=dt;
  if(trial){
   if(!trial.paused&&!trial.sim.done){
    trial.carry+=dt*trial.speed*60;
    while(trial.carry>=1&&!trial.sim.done){trial.sim.step();trial.carry--;}
    if(t-lastScore>100||trial.sim.done){score();lastScore=t;}
   }
   if(trial.sim.done&&$('trial-reverse').hidden)score();
   trial.view();
  }else if(displayed==='field')drawField();
  else art.cradle(ctx,project.orb,timer);
 }
 raf=requestAnimationFrame(frame);
}
function challenge(id,back=A.enterFree){
 // This shortcut only changes the test opponent. The original teams stay intact.
 if(!roles.some(d=>d.id===id))return;
 returnTo=back;opponent=id;
 A.showScreen('studio');changeMode('orb');
 if(!$('forge-play').disabled)begin();
}
$('home-studio').onclick=()=>A.showScreen('studio');
addEventListener('arena:navigate',e=>{
 cancelAnimationFrame(raf);
 if(e.detail.screen!=='studio'){
  pause(true);
  if(returnTo){
   if(trial)changeMode(trial.previous);
   $('home-back').textContent='‹ 主界面';returnTo=null;
  }
  return;
 }
 if(returnTo)$('home-back').textContent=returnTo===A.enterFree?'‹ 返回选人':'‹ 返回战报';
 opponents();refresh();last=performance.now();raf=requestAnimationFrame(frame);
});
addEventListener('blur',()=>pause(true));
addEventListener('keydown',e=>{
 if($('studio').hidden||!trial||document.querySelector('dialog[open]'))return;
 if(e.key==='Escape')pause(true);
 if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();pause(!trial.paused);}
});
$('edit-orb').onclick=()=>changeMode('orb');$('edit-field').onclick=()=>changeMode('field');
$('forge-name').oninput=e=>{project.orb.name=e.target.value.trim()||'无名球';edit();};
$('forge-name').onblur=()=>$('forge-name').value=project.orb.name;
$('forge-opponent').onchange=e=>{opponent=e.target.value;save();};
$('forge-seed').value=Number.isInteger(saved?.seed)?saved.seed>>>0:888;
$('forge-seed').oninput=e=>{e.target.value=e.target.value.replace(/\D/g,'');};
$('forge-seed').onchange=()=>{$('forge-seed').value=seed();save();};
$('forge-seed-next').onclick=()=>{$('forge-seed').value=crypto.getRandomValues(new Uint32Array(1))[0];save();};
$('forge-play').onclick=()=>trial?changeMode(trial.previous):begin();
$('trial-retry').onclick=begin;
$('trial-reverse').onclick=()=>{if(trial?.sim.done)ArenaReverse.open(trial.state,trial.seed,trial.options,trial.sim.session.steps);};
$('trial-pause').onclick=()=>pause(!trial.paused);
$('trial-speed').onclick=()=>{trial.speed=trial.speed===4?1:trial.speed*2;$('trial-speed').textContent=trial.speed+' 倍速';};
$('forge-load').onclick=()=>{undoDelete=-1;gallery();$('blueprints').showModal();};
$('forge-save').onclick=()=>store(slot);$('save-copy').onclick=()=>store(-1);
$('blueprints').addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.project!==undefined){
  const i=Number(b.dataset.project);
  if(b.dataset.sample)userLoad({orb:F.presets[i],layout:G.preset(Object.keys(G.layouts)[i])},-1);
  else userLoad(library[i],i);
 }
 if(b.dataset.delete!==undefined){
  const i=Number(b.dataset.delete);
  if(undoDelete===i){
   library.splice(i,1);if(slot===i)slot=-1;else if(slot>i)slot--;
   if(opponent.startsWith('saved'))opponent='arenaSpring';
   undoDelete=-1;opponents();refresh();save();
  }else undoDelete=i;
  gallery();
 }
});
$('forge-random').onclick=()=>{
 const d=project.orb;
 delete d.paint;d.shell=rand(Object.keys(F.shells));d.color=rand(F.palette);
 for(const key of Object.keys(F.parts))d[key]=rand(Object.keys(F.parts[key]));
 d.life=d.power=d.speed=2;
 while(money()<=96){const key=rand(['life','power','speed'].filter(k=>d[k]<8));d[key]++;}
 d.name=rand(['霜','暮','电','焰','影','星'])+F.shells[d.shell];slot=-1;part='weapon';renderParts();edit();
};
$('part-tabs').onclick=e=>{if(e.target.dataset.part){part=e.target.dataset.part;renderParts();}};
$('part-picks').onclick=e=>{
 const b=e.target.closest('[data-piece]');if(!b)return;
 if(part==='shell')delete project.orb.paint;
 project.orb[part]=b.dataset.piece;
 for(const p of $('part-picks').children)marker(p,p===b);edit();
};
$('forge-stats').oninput=e=>{project.orb[e.target.dataset.stat]=Number(e.target.value);statLabels();edit();};
$('forge-colors').onclick=e=>{if(e.target.dataset.paint){project.orb.color=e.target.dataset.paint;renderParts();edit();}};
$('forge-colors').oninput=e=>{project.orb.color=e.target.value;edit();};
$('forge-colors').onchange=renderParts;
$('field-preset').replaceChildren(new Option('自定义',''),...Object.keys(G.layouts).map(k=>new Option(k,k)));
$('field-preset').onchange=e=>{
 if(!e.target.value)return;remember();project.layout=G.preset(e.target.value);selected=-1;edit();
};
$('field-tools').innerHTML=Object.entries(G.kinds).map(([k,[label]])=>'<button data-gear="'+k+'"><canvas width="128" height="128"></canvas>'+label+'</button>').join('');
for(const c of $('field-tools').querySelectorAll('canvas'))icon(c,c.parentElement.dataset.gear);
$('field-tools').onclick=e=>{const b=e.target.closest('[data-gear]');if(b){tool=b.dataset.gear;selected=-1;refresh();}};
$('field-undo').onclick=()=>{if(history.length){project.layout=history.pop();selected=-1;$('field-preset').value='';edit();}};
$('field-rotate').onclick=()=>{remember();const p=project.layout[selected];p.rot=(p.rot+1)%4;$('field-preset').value='';edit();};
$('field-delete').onclick=()=>{remember();project.layout.splice(selected,1);selected=-1;$('field-preset').value='';edit();};
$('field-preset').value=Object.keys(G.layouts).find(name=>JSON.stringify(G.preset(name))===JSON.stringify(project.layout))||'';
changeMode('orb');
root.ArenaStudio={challenge,get returnTo(){return returnTo;},paint(pixels){project.orb.paint=pixels;part='shell';renderParts();edit();},get project(){return clone(project);},get trial(){return trial;},get library(){return clone(library);}};
})(globalThis);
