(function(){'use strict';const $=id=>document.getElementById(id),V=LifeView,K=LifeCore,params=['lam','slo','shi','glo','ghi'];let mode='classic',config=null,home=true,running=false,wantResume=false,generation=0,pop=0,stamp=null,stampName='',tool='paint',showGrid=true,drawer=false,engine=null,viewTimer=null,noticeTimer=null,pointer=null,drag=null,lastCell=null,helpResume=false,pendingExport=false;
let carry=null,cutCallback=null,detached=false;
document.querySelector('[data-game-version]').textContent = 'v' + globalThis.GAME_VERSION;
function notice(text,error=false){$('notice').textContent=text;$('notice').hidden=false;$('notice').style.background=error?'#943f2d':'#203e35';clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('notice').hidden=true,6000);}
function save(){preview();const s={mode};for(const id of ['cols','rows','boundary','rule',...params])s[id]=$(id).value;try{localStorage.setItem('life-lab-settings',JSON.stringify(s));}catch{}}
try{const s=JSON.parse(localStorage.getItem('life-lab-settings')||'{}');for(const id of ['cols','rows','boundary','rule',...params])if(s[id]!==undefined)$(id).value=s[id];mode=s.mode==='logistic'?'logistic':'classic';}catch{}
function modeUI(){for(const k of ['classic','logistic']){$(k).classList.toggle('selected',mode===k);$(k+'-setup').hidden=mode!==k;}}modeUI();
for(const k of ['classic','logistic'])$(k).onclick=()=>{mode=k;modeUI();save();};document.querySelectorAll('[data-rule]').forEach(b=>b.onclick=()=>{$('rule').value=b.dataset.rule;save();});for(const id of ['cols','rows','boundary','rule',...params])$(id).onchange=save;
function setupConfig(){const c={mode,cols:Number($('cols').value),rows:Number($('rows').value),pbc:$('boundary').value==='pbc',rule:$('rule').value};for(const k of params)c[k]=Number($(k).value);for(const id of ['cols','rows',...(mode==='logistic'?params:[])])if(!$(id).value.trim())throw Error('请填写完整参数');return K.validate(c);}
function requestView(){clearTimeout(viewTimer);viewTimer=setTimeout(()=>{if(config&&!home)engine.postMessage({type:'view',view:V.request()});$('zoom-label').textContent=V.camera.m.toFixed(V.camera.m<10?1:0)+'×';},35);}
V.onresize=requestView;
function preview(){
  if(document.body.dataset.scene!=='setup')return;
  try{V.preview(setupConfig());}catch{V.preview(null);}
}
function showLab(){
  detached=false;home=false;document.body.dataset.scene='lab';
  $('app').hidden=false;$('setup').hidden=true;$('lab').hidden=false;
  $('menu').hidden=$('tools-toggle').hidden=false;
  $('mode-name').textContent=config.mode==='classic'?'自由生长':'连续生命';
  $('continue').hidden=false;
  $('own-pattern').hidden=!carry;
  setDrawer(false);requestView();explain();
}
function explain(cell){
  const guide=$('lab-text');
  let text='';
  if(stamp)text=(patternTitles[stampName]||stampName)+' · 点空地盖章，点「播种」退出';
  else if(tool==='pan')text='拖动画布移动视野，滚轮可以缩放。';
  else if(tool==='erase')text='划过叶子，收回种子。';
  else if(!pop)text=generation?'这一代没有活叶了。再种一排试试。':'点三个相邻的空格，或直接种一排。';
  else if(cell&&!running)text=V.inspect(...cell);
  else if(!running&&config?.rule==='B3/S23'&&config.cols===11&&config.rows===7){
    const first=carry?.label.startsWith('初醒');
    if(first&&pop===2&&!generation) text='在两片叶子中间再种一颗，然后点「下一代」。';
    if(first&&pop===3&&!generation) text='三片叶子会轮流转向。点「下一代」试试。';
    if(first&&pop===3&&generation) text='点「河湾」把它们种进草地，看看会怎样。';
    if(carry?.label==='河湾取样'&&!generation) text='茂草长到了这里。点「下一代」看它们怎么变。';
  }
  if(!text)text=running?'边生长边播种，看看轨迹怎样改变。':
    config?.mode==='classic'&&config.rule==='B3/S23'?'有三片邻叶就发芽，有两三片能存活。':'点空地播种，按「下一代」观察变化。';
  if(guide.textContent!==text)guide.textContent=text;
  $('quick-seed').hidden=!!pop || !!stamp;
}
$('quick-seed').onclick=()=>{
  if (!config||home)return;
  const r=Math.floor(config.rows/2),c=Math.floor(config.cols/2);
  LifeGarden.notes(440,523,659);
  V.fit();
  if(V.geom().scale<20)V.zoom(20/V.geom().scale);
  requestView();selectTool('paint');
  engine.postMessage({type:'edit',cells:[-1,0,1].map(dx=>[r,c+dx,1])});
};
function shiftPattern(){
  if(!carry)return;
  if(stampName===carry.label){cancelStamp();return;}
  const minR=Math.min(...carry.cells.map(p=>p[0])), minC=Math.min(...carry.cells.map(p=>p[1]));
  stamp=carry.cells.map(([r,c])=>[r-minR,c-minC]);V.stamp=stamp;
  stampName=carry.label;$('stamp-name').textContent=stampName+' · 点击放置';
  updatePatterns();setDrawer(false);explain();
}
$('own-pattern').onclick=shiftPattern;
function extend(cells,label){
  detached=false;
  carry=cells.length?{cells,label}:null;
  if(config){
    // Existing boards are retained. Bring the new shape as a stamp, never
    // write to the board before a player places it.
    showLab();setRunning(false);selectTool('paint');
    if(carry)shiftPattern();
    return;
  }
  const c=K.validate({mode:'classic',cols:11,rows:7,pbc:false,rule:'B3/S23'});
  const first=new Set(cells.map(([y,x])=>(y+3)*11+x+5));
  const runs=Array.from({length:77},(_,i)=>[first.has(i)?1:0,1]);
  newEngine();
  engine.postMessage({type:'init',config:c,snapshot:{format:'life-lab',version:1,generation:0,speed:3,runs}});
}
function cut(callback){
  if(!config||home||cutCallback)return;
  const cam=V.camera;
  cutCallback=callback;
  setRunning(false);
  engine.postMessage({type:'cut',row:cam.centerR,col:cam.centerC});
}
function setRunning(v){running=v;engine?.postMessage({type:'running',value:v});$('run').textContent=v?'暂停':'开始生长';$('step').disabled=v;explain();}
function updateStatus(m){config=m.config;V.rules(config);generation=m.generation;pop=m.pop;running=m.running;$('generation').textContent='第 '+generation+' 代';$('population').textContent='活细胞 '+pop.toLocaleString();$('busy').textContent=m.busy?'计算中…':'';$('speed').value=m.speed;$('run').textContent=running?'暂停':'开始生长';$('step').disabled=running;explain();$('bound').textContent=config.pbc?'周期边界':'开放边界';$('rule-label').textContent=config.mode==='classic'?`B${config.birth.join('')}/S${config.survive.join('')}`:'λ = '+Number(config.lam.toFixed(3));if(config.mode==='logistic')for(const k of params)if(document.activeElement!==$('live-'+k))$('live-'+k).value=config[k];}
function receive(m){
 if(m.type==='cut'){const done=cutCallback;cutCallback=null;done?.(m.points);return;}
 if(m.type==='error'){cutCallback=null;$('setup-error').textContent=m.message;notice(m.message,true);$('setup-form').querySelector('[type=submit]').disabled=false;pendingExport=false;return;}
 if(m.type==='ready'){cutCallback=null;config=m.config;selectTool('paint');wantResume=false;stamp=null;stampName='';V.stamp=null;$('stamp-name').textContent='';V.configure(config,m.snapshotView?.camera);showGrid=m.snapshotView?.grid??true;V.grid=showGrid;$('lines').textContent='网格：'+(showGrid?'开':'关');if(!detached)showLab();$('live-params').hidden=config.mode!=='logistic';$('setup-form').querySelector('[type=submit]').disabled=false;updatePatterns();}
 if(m.type==='status')updateStatus(m);if(m.type==='view'){V.accept(m);if(pointer&&!running)explain(pointer);}if(m.type==='export'){try{const blob=new Blob([JSON.stringify(m.snapshot)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='生命实验-'+generation+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);notice('实验快照已导出');}catch{notice('快照过大，无法导出',true);}pendingExport=false;}}
function newEngine(){cutCallback=null;engine?.terminate();config=null;running=false;$('continue').hidden=true;engine=createLifeEngine(receive);}
$('setup-form').onsubmit=e=>{e.preventDefault();try{const c=setupConfig();save();$('setup-error').textContent='';$('setup-form').querySelector('[type=submit]').disabled=true;newEngine();engine.postMessage({type:'init',config:c});}catch(e){$('setup-error').textContent=e.message;}};
function leave(toTitle=false){
  detached=toTitle;cutCallback=null;
  if(!home){wantResume=running;setRunning(false);}
  home=true;pointer=null;V.pointer=null;drag=null;lastCell=null;
  $('menu').hidden=$('tools-toggle').hidden=$('more-actions').hidden=true;
}
function toMenu(){
  leave();
  document.body.dataset.scene='setup';
  $('app').hidden=$('setup').hidden=false;$('lab').hidden=true;
  $('mode-name').textContent='';
  $('setup-note').hidden=!config;
  $('setup-form').querySelector('[type=submit]').textContent=config?'替换苗床':'建空白苗床';
  preview();
}
$('menu').onclick=toMenu;
$('continue').onclick=()=>{if(!config)return;showLab();setRunning(wantResume);};
function setDrawer(v){drawer=v;$('tools').hidden=!v;$('tools-toggle').textContent=v?'收起':'图章';} $('tools-toggle').onclick=()=>setDrawer(!drawer);$('tools-close').onclick=()=>setDrawer(false);
const patternTitles={Block:'方块',Boat:'小舟',Blinker:'闪烁线',Toad:'蟾蜍',Beacon:'信标',Pulsar:'脉冲星',Pentadecathlon:'五瓣钟',Glider:'滑翔机',LWSS:'轻型飞船','Glider Gun':'滑翔机枪','R-pentomino':'五连胞',Acorn:'橡果',Line:'直线'};
const groups={still:['Block','Boat'],oscillator:['Blinker','Toad','Beacon','Pulsar','Pentadecathlon'],ship:['Glider','LWSS'],gun:['Glider Gun'],long:['R-pentomino','Acorn','Line']};
function updatePatterns(){$('patterns').replaceChildren(...groups[$('category').value].map(name=>{const b=document.createElement('button');b.type='button';b.dataset.pattern=name;b.classList.toggle('selected',stampName===name);const c=document.createElement('canvas');c.width=104;c.height=64;const g=c.getContext('2d'),cells=LifePatterns[name],maxR=Math.max(...cells.map(p=>p[0]))+1,maxC=Math.max(...cells.map(p=>p[1]))+1,s=Math.min(10,96/maxC,56/maxR);g.fillStyle='#315f43';for(const[r,col]of cells)g.fillRect((104-maxC*s)/2+col*s,(64-maxR*s)/2+r*s,Math.max(1,s-1),Math.max(1,s-1));const label=document.createElement('span');label.textContent=patternTitles[name];b.title=name;b.append(c,label);b.onclick=()=>{if(stampName===name)cancelStamp();else{stampName=name;stamp=LifePatterns[name].map(p=>p.slice());V.stamp=stamp;$('stamp-name').textContent=patternTitles[name]+' · 点击放置';$('tool-message').textContent='方向键旋转或翻转。右键退出图章。';updatePatterns();explain();if(innerWidth<=1000)setDrawer(false);}};return b;}));}updatePatterns();$('category').onchange=updatePatterns;
function cancelStamp(){stamp=null;stampName='';V.stamp=null;$('stamp-name').textContent='';$('tool-message').textContent='选一个图章，点空地种下。';updatePatterns();explain();}
function transform(k){if(!stamp)return;if(V.transposed)k={h:'v',v:'h',cw:'ccw',ccw:'cw'}[k];stamp=K.transform(stamp,k);V.stamp=stamp;}for(const [id,k]of [['cw','cw'],['ccw','ccw'],['flipv','v'],['fliph','h']])$(id).onclick=()=>transform(k);$('cancel-stamp').onclick=cancelStamp;
function selectTool(k){cancelStamp();tool=k;explain();for(const id of ['paint','erase','pan'])$(id).classList.toggle('selected',id===k);$('grid').style.cursor=k==='pan'?'grab':'crosshair';}for(const k of ['paint','erase','pan'])$(k).onclick=()=>selectTool(k);
for(const k of params){const label=document.createElement('label'),input=document.createElement('input');label.textContent={lam:'λ',slo:'稳定下限',shi:'稳定上限',glo:'生长下限',ghi:'生长上限'}[k];input.id='live-'+k;input.type='number';input.step=k==='lam'?'.01':'.1';input.min=0;input.max=k==='lam'?1:8;label.append(input);$('live-inputs').append(label);input.onchange=()=>{if(!input.value.trim()){notice('参数不能为空',true);input.value=config[k];return;}const v=Number(input.value);try{K.validate({...config,[k]:v});engine.postMessage({type:'params',params:{[k]:v}});}catch(e){notice(e.message,true);input.value=config[k];}};}
$('run').onclick=()=>setRunning(!running);$('step').onclick=()=>{
  if(running)return;
  LifeGarden.notes(generation%2?523:659);
  engine.postMessage({type:'step'});
};$('speed').onchange=()=>{const v=Number($('speed').value);if(!Number.isInteger(v)||v<1||v>60){notice('速度须为 1–60 的整数',true);$('speed').value=12;return;}engine.postMessage({type:'speed',value:v});};
$('clear').onclick=()=>{engine.postMessage({type:'clear'});$('more-actions').hidden=true;};$('random').onclick=()=>{engine.postMessage({type:'random'});$('more-actions').hidden=true;};$('bound').onclick=()=>engine.postMessage({type:'params',params:{pbc:!config.pbc}});$('lines').onclick=()=>{showGrid=!showGrid;V.grid=showGrid;$('lines').textContent='网格：'+(showGrid?'开':'关');};$('more').onclick=()=>{$('more-actions').hidden=!$('more-actions').hidden;};$('zoom-in').onclick=()=>{V.zoom(1.25);requestView();};$('zoom-out').onclick=()=>{V.zoom(.8);requestView();};$('fit').onclick=()=>{V.fit();requestView();};
$('export').onclick=()=>{if(pendingExport)return;pendingExport=true;engine.postMessage({type:'export',id:Date.now(),view:{camera:V.camera,grid:showGrid}});$('more-actions').hidden=true;};for(const id of ['import-home','import-lab'])$(id).onclick=()=>$('file').click();$('file').onchange=async()=>{const f=$('file').files[0];if(!f)return;try{const snapshot=JSON.parse(await f.text());if(snapshot.format!=='life-lab'||snapshot.version!==1)throw Error('不是支持的实验快照');K.validate(snapshot.config);if(engine)engine.postMessage({type:'init',config:snapshot.config,snapshot});else{newEngine();engine.postMessage({type:'init',config:snapshot.config,snapshot});}}catch(e){notice('导入失败：'+e.message,true);}$('file').value='';};
const canvas=$('grid');canvas.oncontextmenu=e=>e.preventDefault();function local(e){const r=canvas.getBoundingClientRect();const x=e.clientX-r.left,y=e.clientY-r.top;return V.transposed?{x:y,y:x}:{x,y};}
function editAt(r,col,erase){if(r<0||col<0||r>=config.rows||col>=config.cols)return;let cells;if(stamp&&!erase)cells=K.place(stamp,r,col).map(([y,x])=>[y,x,1]);else cells=[[r,col,erase?0:1]];engine.postMessage({type:'edit',cells});}
function lineCells(a,b,erase){const dr=b[0]-a[0],dc=b[1]-a[1],n=Math.max(Math.abs(dr),Math.abs(dc));const cells=[];for(let i=0;i<=n;i++){const t=n?i/n:0,r=Math.round(a[0]+dr*t),col=Math.round(a[1]+dc*t);if(r>=0&&col>=0&&r<config.rows&&col<config.cols)cells.push([r,col,erase?0:1]);}if(cells.length)engine.postMessage({type:'edit',cells});}
canvas.onpointerdown=e=>{if(!config||home)return;e.preventDefault();canvas.setPointerCapture(e.pointerId);const p=local(e),cell=V.cell(p.x,p.y);if(e.button===2&&stamp){cancelStamp();return;}drag={...p,pan:e.button===1||tool==='pan',erase:e.button===2||tool==='erase'};lastCell=cell;if(!drag.pan){
  const [r,c]=cell;
  if(r>=0&&r<config.rows&&c>=0&&c<config.cols)LifeGarden.notes(drag.erase?330:stamp?659:523);
  editAt(...cell,drag.erase);
}};canvas.onpointermove=e=>{const p=local(e);pointer=V.cell(p.x,p.y);V.pointer=pointer;explain(pointer);if(!drag)return;if(drag.pan){V.pan(p.x-drag.x,p.y-drag.y);requestView();}else if(!stamp){lineCells(lastCell,pointer,drag.erase);}lastCell=pointer;drag.x=p.x;drag.y=p.y;};canvas.onpointerup=canvas.onpointercancel=()=>{drag=null;lastCell=null;};canvas.onpointerleave=()=>{pointer=null;V.pointer=null;explain();};canvas.addEventListener('wheel',e=>{e.preventDefault();const p=local(e);V.zoom(e.deltaY<0?1.2:1/1.2,p.x,p.y);requestView();},{passive:false});
$('help').onclick=()=>{helpResume=running;setRunning(false);$('help-dialog').showModal();};$('help-close').onclick=()=>$('help-dialog').close();$('help-dialog').addEventListener('close',()=>{if(helpResume&&!home)setRunning(true);});
document.addEventListener('keydown',e=>{if(document.querySelector('dialog[open]')||/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)||home)return;const key=e.key.toLowerCase();if(key==='escape'){e.preventDefault();if(stamp)cancelStamp();else if(drawer&&innerWidth<=1000)setDrawer(false);else toMenu();return;}if(key===' '){e.preventDefault();$('run').click();}else if(key==='n')$('step').click();else if(key==='c')$('clear').click();else if(key==='r')$('random').click();else if(key==='b')$('bound').click();else if(key==='g')$('lines').click();else if(stamp&&e.key.startsWith('Arrow')){e.preventDefault();transform({ArrowLeft:'ccw',ArrowRight:'cw',ArrowUp:'v',ArrowDown:'h'}[e.key]);}else if(['ArrowUp','ArrowRight','ArrowDown','ArrowLeft','+','-','='].includes(e.key)){e.preventDefault();const delta=['ArrowDown','ArrowLeft','-'].includes(e.key)?-1:1;engine.postMessage({type:'speed',value:Number($('speed').value)+delta});}else if(config.mode==='logistic'&&(key==='['||key===']')){const v=Math.max(0,Math.min(1,config.lam+(key===']'?.01:-.01)));engine.postMessage({type:'params',params:{lam:v}});}});
document.addEventListener('pointerdown',e=>{if(!$('more-actions').contains(e.target)&&e.target!==$('more'))$('more-actions').hidden=true;});
window.LifeApp={extend,cut,setup:toMenu,leave,showLab,get config(){return config},get generation(){return generation},get population(){return pop},get running(){return running},get home(){return home},get engine(){return engine},get stamp(){return stamp},get stampName(){return stampName},setRunning,toMenu,requestView};
})();
