// A split replay never resumes or writes to a scored session. Both sides are
// reconstructed from the same seed and receive exactly the same prefix of steps.
(function(root){
'use strict';
const $=id=>document.getElementById(id),F=root.ArenaForge,G=root.ForgeBoard;
const dialog=document.createElement('dialog');dialog.id='reverse-dialog';
dialog.setAttribute('aria-label','逆转一笔');
dialog.innerHTML=`
 <header class="dialog-head"><h2>逆转一笔</h2><button id="reverse-exit" aria-label="关闭逆转">×</button></header>
 <div class="dual-views">
  <figure><figcaption>原对局 <output id="reverse-original"></output></figcaption><div><canvas id="reverse-a"></canvas></div></figure>
  <figure><figcaption>你的一笔 <output id="reverse-changed"></output></figcaption><div><canvas id="reverse-b"></canvas><canvas id="reverse-ink" aria-label="拖动画一面临时弹墙"></canvas></div></figure>
 </div>
 <p id="reverse-status" role="status"></p>
 <footer class="dialog-actions"><button id="reverse-reset">重新画</button><button id="reverse-pause">暂停</button><button id="reverse-skip">快进结局</button><button id="reverse-run" class="primary">播放对比</button></footer>`;
document.body.append(dialog);
const ink=$('reverse-ink'),pen=ink.getContext('2d');
let scene=null,left=null,right=null,phase='',line=null,start=null,raf=0,last=0,carry=0;
function reset(){
 cancelAnimationFrame(raf);left?.dispose();right?.dispose();left=right=null;start=null;
}
function message(msg){$('reverse-status').textContent=msg;}
function mode(name){
 phase=name;dialog.dataset.phase=phase;
 const playing=phase==='play'||phase==='pause';
 $('reverse-pause').disabled=$('reverse-skip').disabled=!playing;
 $('reverse-pause').textContent=phase==='pause'?'继续':'暂停';
 $('reverse-reset').disabled=phase==='prep';
 $('reverse-run').disabled=phase!=='done'&&(phase!=='edit'||!line||!!start);
 $('reverse-run').textContent=phase==='done'?'重播对比':'播放对比';
}
function status(sim){
 const time=(sim.session.steps/60).toFixed(1)+' 秒';
 return sim.done?({left:'红方胜',right:'蓝方胜',draw:'平局'})[sim.winner]+' · '+time:time;
}
function comparison(){
 const hp=(sim,i)=>Math.ceil(sim.engine.teamHpScore(sim.engine.game.teams[i]).hp);
 const change=i=>hp(left,i)+' → '+hp(right,i)+' HP';
 const delta=right.session.steps-left.session.steps;
 const time=delta?(delta<0?'快 ':'慢 ')+(Math.abs(delta)/60).toFixed(2)+' 秒':'用时相同';
 const result=left.winner!==right.winner?'胜负改变':'胜负未变';
 return result+' · '+time+' · 弹墙反弹 '+right.mechanisms.workshop.hits+' 次 · 不计分\n'+
  '红方 '+change(0)+'　　 蓝方 '+change(1);
}
function render(){
 left.view();right.view();
 $('reverse-original').textContent=status(left);$('reverse-changed').textContent=status(right);
 pen.setTransform(1,0,0,1,0,0);pen.clearRect(0,0,ink.width,ink.height);
 if(phase!=='edit')return;
 const a=right.engine.arena,k=ink.width/a.width;
 pen.setTransform(k,0,0,k,-a.left*k,-a.top*k);
 // A short velocity vector is advice, not a simulated extra turn.
 for(const b of right.mechanisms.participants()){
  pen.save();pen.lineWidth=1.4;pen.setLineDash([2,3]);pen.strokeStyle='#fff2cecc';
  pen.beginPath();pen.moveTo(b.x,b.y);pen.lineTo(b.x+b.vx*.23,b.y+b.vy*.23);pen.stroke();pen.restore();
 }
 if(line)G.stroke(pen,line);
}
function point(e){
 const box=ink.getBoundingClientRect(),a=right.engine.arena;
 return a.clampPoint(a.left+a.width*(e.clientX-box.left)/box.width,a.top+a.height*(e.clientY-box.top)/box.height,2);
}
function update(e){
 if(!start||start.id!==e.pointerId)return;
 const p=point(e),a=right.engine.arena;
 const x=p.x-start.x,y=p.y-start.y,d=Math.hypot(x,y);
 const t=Math.min(1,Math.min(a.width,a.height)*.43/Math.max(d,.01));
 line=d<7?null:{x1:start.x,y1:start.y,x2:start.x+x*t,y2:start.y+y*t};
 render();mode('edit');
}
ink.onpointerdown=e=>{
 if(phase!=='edit'||start)return;
 e.preventDefault();ink.setPointerCapture(e.pointerId);start={...point(e),id:e.pointerId};update(e);
};
ink.onpointermove=update;
ink.onpointerup=e=>{
 if(!start||start.id!==e.pointerId)return;
 update(e);start=null;mode('edit');
 message(line?'亮线会反弹双方小球，持续 5 秒。可重新拖画，确认后播放。':'在「你的一笔」内拖动一段距离，画出一面弹墙。');
};
ink.onpointercancel=()=>{start=null;line=null;mode('edit');render();};
function play(){
 right.mechanisms.workshop.line(line);
 mode('play');render();carry=0;last=performance.now();raf=requestAnimationFrame(frame);
}
function frame(t){
 if(!dialog.open)return;
 if(phase==='play'||phase==='skip'){
  const fast=phase==='skip';carry+=Math.min(100,t-last)*.06;last=t;
  const count=fast?250:Math.floor(carry);carry=fast?0:carry-count;
  for(let i=0;i<count&&(!left.done||!right.done);i++){left.step();right.step();}
  render();
  if(left.done&&right.done){
   mode('done');
   message(comparison());
   return;
  }
  const wall=right.mechanisms.workshop.stroke;
  message(fast?'正在推演新结局…':wall?'弹墙剩余 '+Math.max(0,right.mechanisms.workshop.expires-right.mechanisms.workshop.time).toFixed(1)+' 秒':'弹墙已消失，继续观察改变后的战局。');
  raf=requestAnimationFrame(frame);
 }
}
function build(again=false){
 reset();if(!again)line=null;
 mode('prep');message('正在复原对局…');
 const make=id=>{
  const s=F.battle(scene.state,scene.seed,scene.options);
  s.view=ForgeArt.viewer(s,$(id),ArenaApp.state.teamRings);
  return s;
 };
 left=make('reverse-a');right=make('reverse-b');
 if(!right.mechanisms.workshop)right.mechanisms.workshop=new G.Field(right.mechanisms);
 for(const cv of [$('reverse-a'),$('reverse-b')])cv.parentElement.style.aspectRatio=cv.width+'/'+cv.height;
 ink.width=$('reverse-b').width;ink.height=$('reverse-b').height;
 render();
 function seek(){
  const goal=Math.max(0,scene.steps-300);
  for(let i=0;i<180&&left.session.steps<goal&&!left.done;i++){left.step();right.step();}
  if(left.session.steps<goal&&!left.done){
   message('正在复原对局 · '+Math.floor(left.session.steps*100/goal)+'%');
   raf=requestAnimationFrame(seek);return;
  }
  if(again){play();return;}
  mode('edit');render();message('在「你的一笔」里拖动画墙，改变最后五秒。虚线表示当前运动方向。');
 }
 raf=requestAnimationFrame(seek);
}
$('reverse-run').onclick=()=>{if(phase==='done')build(true);else if(line&&phase==='edit')play();};
$('reverse-reset').onclick=()=>build();
$('reverse-skip').onclick=()=>{cancelAnimationFrame(raf);mode('skip');raf=requestAnimationFrame(frame);};
$('reverse-pause').onclick=()=>{
 if(phase==='pause'){mode('play');last=performance.now();raf=requestAnimationFrame(frame);}
 else if(phase==='play'){mode('pause');cancelAnimationFrame(raf);message('已暂停');}
};
window.addEventListener('blur',()=>{if(phase==='play')$('reverse-pause').click();});
$('reverse-exit').onclick=()=>dialog.close();
dialog.onclose=()=>{reset();phase='';const back=scene?.back;scene=null;back?.();};
function open(state,seed,options,steps,back){
 scene={state,seed,options,steps,back};dialog.showModal();build();
}
root.ArenaReverse={open,get phase(){return phase;},get original(){return left;},get branch(){return right;}};
})(globalThis);
