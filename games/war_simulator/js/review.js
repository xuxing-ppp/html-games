// Compact, visual-only replay. No state is restored into physics or campaign saves.
// 15 samples per second, up to 180 seconds. Even at 250 units, unit poses fit in 11 MB.
(function(){
  const $=id=>document.getElementById(id);
  const units=[],frames=[],kinds=['arrow','stone','bolt','holy','fireball','frost','bomb'];
  const fps=15, stride=8, turn=2048;
  let current=null,playing=false,cursor=0,highlight=0;
  function clear(){
    if(current)close();
    frames.length=units.length=0;cursor=highlight=0;
  }
  function begin(){
    clear();
    for(const u of W.Game.state.units){
      u.slot=units.length;
      units.push({id:u.id,typeId:u.typeId,team:u.team,radius:u.radius,maxHp:u.maxHp,pos:{},vel:{vx:0,vy:0}});
    }
    capture(0,{red:0,blue:0});
  }
  function record(time,scores){
    if(time*fps+1e-6>=frames.length)capture(time,scores);
  }
  function capture(time,scores){
    const live=W.Game.state.units,shots=W.Projectiles.list;
    const pose=new Int16Array(live.length*stride),arrows=new Int16Array(shots.length*4);
    let n=0,red=0,blue=0;
    for(const u of live){
      pose[n++]=u.slot;pose[n++]=Math.round(u.pos.x*16);pose[n++]=Math.round(u.pos.y*16);
      pose[n++]=Math.round(W.Util.normalizeAngle(u.angle)*turn);
      pose[n++]=Math.round(W.Util.normalizeAngle(u.wangle||0)*turn);
      pose[n++]=Math.round(W.Util.normalizeAngle(u.desiredAngle)*turn);
      pose[n++]=u.alive?Math.ceil(u.hp*16):0;
      pose[n++]=(u.flashTimer>0?1:0)|(u.stunTime>0?2:0)|(u.slowTime>0?4:0)|(u.rally?8:0)|(u.wardTime>0?16:0)|(Math.round((u.lift||0)*8)<<5);
      if(u.team==='red')red+=u.hp;else blue+=u.hp;
    }
    n=0;
    for(const p of shots){
      arrows[n++]=Math.round(p.pos.x*16);arrows[n++]=Math.round(p.pos.y*16);
      arrows[n++]=Math.round(Math.atan2(p.vel.vy,p.vel.vx)*turn);
      arrows[n++]=kinds.indexOf(p.kind)+(p.team==='blue'?8:0);
    }
    frames.push({time,marks:W.Combat.snapshot(),siege:W.Siege?.snapshot(),scores:{...scores},red,blue,pose,arrows});
  }
  function chart(showHighlight){
    const canvas=$('balanceChart'),c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
    c.clearRect(0,0,w,h);
    if(showHighlight){
      c.fillStyle='#edca80';c.fillRect(w*highlight/(frames.length-1),0,w*Math.min(1,3*fps/(frames.length-1)),h);
    }
    for(const team of ['red','blue']){
      c.strokeStyle=team==='red'?'#cd382a':'#1663b8';c.lineWidth=4;c.beginPath();
      for(let i=0;i<frames.length;i++){
        const y=h-6-(h-12)*frames[i][team]/frames[0][team];
        c.lineTo(i*w/(frames.length-1),y);
      }
      c.stroke();
    }
  }
  function finish(time,scores){
    if(frames.length===1||frames.at(-1).time!==time)capture(time,scores);
    // Focus the three seconds with the largest net reduction in combined HP.
    let best=-Infinity;
    for(let i=0;i<=Math.max(0,frames.length-1-fps*3);i++){
      const start=frames[i],end=frames[Math.min(frames.length-1,i+fps*3)];
      const delta=start.red+start.blue-end.red-end.blue;
      if(delta>best){best=delta;highlight=i;}
    }
    chart(best>0);
    const start=frames[highlight],end=frames[Math.min(frames.length-1,highlight+fps*3)];
    const delta=team=>{
      const change=Math.round(100*(end[team]-start[team])/frames[0][team]);
      return (change>0?'+':'')+change+'%';
    };
    $('balanceText').textContent=best>0?
      start.time.toFixed(1)+'–'+end.time.toFixed(1)+' 秒激战 · 红军生命 '+delta('red')+'　蓝军 '+delta('blue'):'双方剩余生命';
    $('btnReview').textContent=best>0?'回看激战':'回看全场';
    $('seekReview').max=String(frames.length-1);
  }
  function seek(index){
    const i=Math.min(frames.length-1,Math.max(0,Math.floor(index))),f=frames[i];
    if(current?.index===i&&index===i&&current.time===f.time)return;
    const visible=[],shots=[];
    const after=frames[Math.min(i+1,frames.length-1)],next=after.pose;
    const mix=Math.min(1,index-i);
    let m=0;
    for(let n=0;n<f.pose.length;n+=stride){
      const a=f.pose,u=units[a[n]],state=a[n+7];
      u.pos.x=a[n+1]/16;u.pos.y=a[n+2]/16;u.angle=a[n+3]/turn;
      u.wangle=a[n+4]/turn;u.desiredAngle=a[n+5]/turn;u.hp=a[n+6]/16;u.alive=u.hp>0;
      // Unit order is stable, with fallen soldiers removed from later frames.
      while(m<next.length&&next[m]<a[n])m+=stride;
      if(m<next.length&&next[m]===a[n]){
        const dx=next[m+1]/16-u.pos.x,dy=next[m+2]/16-u.pos.y;
        u.pos.x+=dx*mix;u.pos.y+=dy*mix;u.vel.vx=dx*fps;u.vel.vy=dy*fps;
        u.angle+=W.Util.normalizeAngle(next[m+3]/turn-u.angle)*mix;
        u.wangle+=W.Util.normalizeAngle(next[m+4]/turn-u.wangle)*mix;
      }else u.vel.vx=u.vel.vy=0;
      u.flashTimer=(state&1) ? .1 : 0;u.stunTime=state&2;u.slowTime=state&4;u.rally=state&8;u.wardTime=state&16;u.lift=(state>>5)/8;
      visible.push(u);
    }
    for(let n=0;n<f.arrows.length;n+=4){
      const a=f.arrows,t=a[n+2]/turn;
      shots.push({pos:{x:a[n]/16,y:a[n+1]/16},vel:{vx:Math.cos(t),vy:Math.sin(t)},team:a[n+3]&8?'blue':'red',kind:kinds[a[n+3]&7]});
    }
    current={index:i,marks:f.marks,siege:f.siege,time:f.time+mix*(after.time-f.time),scores:f.scores,units:visible,shots};
    $('seekReview').value=String(i);$('reviewClock').textContent=current.time.toFixed(1)+' s';
  }
  function play(on){
    playing=on;
    $('btnPlayReview').textContent=playing?'暂停':'播放';
  }
  function open(){
    $('banner').classList.remove('show');$('toolbar').hidden=true;$('replayTools').hidden=false;
    $('inspectPanel').hidden=true;
    cursor=Math.max(0,highlight-fps);seek(cursor);play(true);
    $('btnPlayReview').focus?.();
  }
  function close(){
    current=null;play(false);
    $('toolbar').hidden=false;$('replayTools').hidden=true;$('banner').classList.add('show');
    $('btnReview').focus?.();
  }
  function advance(dt){
    if(!playing)return;
    cursor+=dt*fps*Number($('speedReview').value);seek(cursor);
    if(cursor>=frames.length-1)play(false);
  }
  $('btnReview').onclick=open;$('btnCloseReview').onclick=close;
  $('btnPlayReview').onclick=()=>{
    if(cursor>=frames.length-1)cursor=0;
    play(!playing);
  };
  $('seekReview').oninput=()=>{play(false);cursor=Number($('seekReview').value);seek(cursor);};
  W.Review={begin,clear,record,finish,advance,get current(){return current;}};
})();
