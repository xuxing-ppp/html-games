// Possession transfers input to one live unit. AI continues for the rest of the army.
(function(){
  const $=id=>document.getElementById(id),T=W.Config.UNIT_TYPES,cv=$('canvas');
  const state=W.Game.state,keys=new Set();
  let unit=null,picking=false,lens=null,hover=null,aim=null,stick=null,fire=null,attack=false,skill=false;
  const touch=window.matchMedia?.('(pointer: coarse)');
  const pickHint=()=>touch?.matches?'红蓝都能选 · 按住放大，滑至士兵松手':'红蓝都能选 · 战场已定格，点选一名士兵';
  let lastAngle=0,lastRange=0,hitTimer=0,focusScale=1;
  const pan={KeyW:'up',KeyS:'down',KeyA:'left',KeyD:'right',ArrowUp:'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right'};
  const live=()=>state.phase==='battle'&&!state.winner&&!W.Review.current;
  const blocked=()=>W.Menu.isHome||$('helpDialog').open||$('ordersDialog').open;
  function reset(){
    keys.clear();aim=stick=fire=lens=null;skill=attack=false;
    for(const k in state.input.keys)state.input.keys[k]=false;
    state.input.panLast=null;state.input.mouseDown=false;
  }
  function hud(){
    if(!unit||picking)return;
    const [name]=W.Combat.skill(unit);
    $('pilotHp').textContent=Math.ceil(unit.hp)+' / '+unit.maxHp;
    $('pilotLife').style.width=100*unit.hp/unit.maxHp+'%';
    $('pilotLife').style.backgroundColor=unit.hp<unit.maxHp*.28?'#ff785e':'#99de7b';
    $('btnCast').textContent=name+(unit.abilityCd>0?' '+unit.abilityCd.toFixed(1)+'秒':touch?.matches?'':' · E');
    $('btnCast').classList.toggle('ready',unit.abilityCd<=0);
    $('btnFire').style.setProperty('--charge',(1-W.Util.clamp(unit.attackCooldown/(T[unit.typeId].attackInterval*.77),0,1))*100+'%');
    $('pilotStatus').textContent=unit.airTime>0?'击飞':unit.stunTime>0?'震慑':unit.wardTime>0?'护甲':unit.slowTime>0?'减速':unit.chargeTime>0?'冲锋':unit.rally?'鼓舞':'';
  }
  function sync(){
    document.body.classList.toggle('picking',picking);
    document.body.classList.toggle('piloting',!!unit&&!picking);
    $('pilotHud').hidden=!unit||picking;
    $('pickBar').hidden=!picking;
    $('btnPossess').textContent=picking?'取消选择':unit?(touch?.matches?'换人':'换人 · Q'):(touch?.matches?'附身':'附身 · F');
    $('btnRelease').textContent=touch?.matches?'脱离':'脱离 · Esc';
    $('btnFire').textContent=touch?.matches?'按住普攻':'普攻 · J';
    $('btnPause').disabled=picking||!live();
    $('btnFast').disabled=$('btnSlow').disabled=picking||!live();
    $('btnRelease').hidden=!unit||picking;
    $('btnPossess').disabled=!!state.winner;
    if(unit&&!picking){
      const cfg=T[unit.typeId],name=cfg.name;
      $('pilotName').textContent=(unit.team==='red'?'红 · ':'蓝 · ')+name;
      $('pilotName').style.color=unit.team==='red'?'#ff9981':'#91d6ff';
      $('pilotPortrait').src=W.Renderer.thumbnail(unit.typeId,unit.team);
      $('btnCast').title=W.Combat.skill(unit)[2];
      $('pilotMove').textContent=touch?.matches?'左侧移动 · 右侧瞄准攻击':'WASD 移动 · 左键攻击 · J 自动瞄准';
      hud();
    }
  }
  function release(message){
    if(unit){unit.manual=false;unit.swing=0;unit.navigation=null;unit.thrustX=unit.thrustY=0;}
    const leaving=unit||picking;
    unit=hover=null;picking=false;hitTimer=0;
    reset();sync();
    if(leaving){W.Renderer.fit();W.Renderer.track(W.Renderer.autoFollow);}
    if(message)W.UI.flash(message);
  }
  function enter(target){
    if(!live()||!target?.alive||!state.units.includes(target))return;
    if(unit)release();
    W.Interaction.deselect();
    reset();picking=false;unit=target;unit.manual=true;unit.navigation=null;unit.angularVel=0;
    state.lastPilotTeam=unit.team;
    if(W.Lab.time<1&&unit.abilityCd<=1)unit.abilityCd=0;
    lastAngle=unit.desiredAngle;lastRange=T[unit.typeId].range;
    state.input.panMode=false;$('btnPan').classList.remove('active');
    focusScale=1;W.Renderer.track(false);
    sync();cv.focus?.({preventScroll:true});
    $('touchHint').hidden=!touch?.matches;
    W.Sound?.cue('possess');
    W.UI.flash(state.paused?'已附身，点「继续」开始操作':W.Combat.skill(unit)[0]+' · '+W.Combat.skill(unit)[2]);
  }
  function choose(){
    if(!live())return;
    reset();picking=!picking;hover=null;
    W.Interaction.deselect();
    if(picking){
      W.Renderer.fit();state.input.panMode=false;$('btnPan').classList.remove('active');
      $('pickText').textContent=pickHint();
    }else if(!unit)W.Renderer.track(W.Renderer.autoFollow);
    sync();
  }
  function point(e){
    const box=cv.getBoundingClientRect();
    return {x:e.clientX-box.left,y:e.clientY-box.top};
  }
  function pick(p){
    const world=W.Renderer.s2w(p.x,p.y);
    let best=null,dist=Infinity;
    for(const u of state.units){
      if(!u.alive)continue;
      const d=Math.hypot(world.x-u.pos.x,world.y-u.pos.y+u.radius*.38);
      if(d<dist&&d<Math.max(u.radius*1.7,12/state.camera.zoom)){dist=d;best=u;}
    }
    return best;
  }
  function down(e){
    if(!unit&&!picking)return false;
    if(blocked())return true;
    const p=point(e);e.preventDefault();cv.focus?.({preventScroll:true});
    if(picking){
      if(e.pointerType==='touch'){
        cv.setPointerCapture(e.pointerId);lens={id:e.pointerId,...p};move(e);
      }else{
        const next=pick(p);
        if(next)enter(next);
      }
      return true;
    }
    if(state.paused)return true;
    $('touchHint').hidden=true;
    cv.setPointerCapture(e.pointerId);
    if(e.pointerType==='touch'&&p.x<cv.clientWidth*.42&&!stick){
      stick={id:e.pointerId,x:p.x,y:p.y,dx:0,dy:0};
    }else if(e.button===2){aim=p;skill=true;}
    else{aim=p;fire=e.pointerId;attack=true;}
    return true;
  }
  function move(e){
    if(!unit&&!picking)return false;
    const p=point(e);
    if(picking){
      if(lens)Object.assign(lens,p);
      hover=pick(p);
      $('pickText').textContent=hover?(hover.team==='red'?'红军 · ':'蓝军 · ')+T[hover.typeId].name+'　'+W.Combat.skill(hover)[0]+'　'+Math.ceil(hover.hp)+' 生命':pickHint();
    }else if(e.pointerId===stick?.id){
      stick.dx=p.x-stick.x;stick.dy=p.y-stick.y;
    }else if(!state.paused){
      aim=p;
      // A mouse changing buttons while held sends pointermove, not a second pointerdown.
      if(e.pointerType==='mouse'){
        if(e.button===2&&(e.buttons&2))skill=true;
        if(e.button===0)fire=e.buttons&1?e.pointerId:null;
      }
    }
    return true;
  }
  function up(e){
    if(picking&&e.pointerId===lens?.id){
      const next=pick(point(e));lens=null;
      if(next&&e.type==='pointerup')enter(next);
      return true;
    }
    if(e.pointerId===fire)fire=null;
    if(e.pointerId===stick?.id)stick=null;
    return !!unit||picking;
  }
  function wheel(e){
    if(!unit||picking)return false;
    focusScale=W.Util.clamp(focusScale*(e.deltaY<0?1.12:1/1.12),.57,1.7);
    return true;
  }
  function key(e){
    if(!live()||blocked()||e.altKey||e.metaKey||e.ctrlKey)return false;
    const code=e.code;
    if(code==='KeyF'||code==='KeyQ'&&(unit||picking)){
      if(!e.repeat)choose();return true;
    }
    if(!unit&&!picking)return false;
    if(code==='Escape'){if(!e.repeat){if(picking)choose();else release('已交还自动指挥');}return true;}
    if(picking)return code!=='Tab';
    if(code==='Space'){if(!e.repeat)W.UI.togglePause();return true;}
    if(pan[code]||['KeyE','KeyJ','KeyK'].includes(code)){
      if(!state.paused){
        keys.add(code);
        if(!e.repeat&&(code==='KeyE'||code==='KeyK'))skill=true;
        if(code==='KeyJ'){attack=true;aim=null;}
      }
      return true;
    }
    return code==='KeyR'||code==='KeyC'||code==='Tab';
  }
  function update(u,dt){
    const cfg=T[u.typeId];
    u.thrustX=u.thrustY=u.angularVel=0;
    hitTimer=Math.max(0,hitTimer-dt);u.swing=Math.max(0,(u.swing||0)-dt);
    if(aim&&!keys.has('KeyJ')){
      const p=W.Renderer.s2w(aim.x,aim.y);
      lastAngle=Math.atan2(p.y-u.pos.y,p.x-u.pos.x);lastRange=Math.hypot(p.y-u.pos.y,p.x-u.pos.x);
    }else{
      const nearest=W.AI.findNearestEnemy(u);
      const objective=W.Siege.target(u,nearest);
      const target=objective?.structure?objective:nearest||objective;
      if(target){lastAngle=Math.atan2(target.pos.y-u.pos.y,target.pos.x-u.pos.x);lastRange=Math.hypot(target.pos.y-u.pos.y,target.pos.x-u.pos.x);}
    }
    u.angle=u.desiredAngle=lastAngle;
    if(u.stunTime>0||u.airTime>0){skill=attack=false;return;}
    let dx=0,dy=0;
    for(const k of keys){
      if(pan[k]==='right')dx++;if(pan[k]==='left')dx--;
      if(pan[k]==='down')dy++;if(pan[k]==='up')dy--;
    }
    if(stick){dx=stick.dx/31;dy=stick.dy/31;}
    const mag=Math.max(1,Math.hypot(dx,dy)),speed=u.moveSpeed*2.45;
    const ease=1-Math.exp(-dt*(u.mass>3?10:17));
    u.vel.vx+=(dx/mag*speed-u.vel.vx)*ease;
    u.vel.vy+=(dy/mag*speed-u.vel.vy)*ease;
    if(skill&&!W.Combat.cast(u,lastAngle,lastRange))W.UI.flash('技能冷却中 · '+u.abilityCd.toFixed(1)+' 秒');
    if((attack||fire!==null||keys.has('KeyJ'))&&u.attackCooldown<=0)W.Combat.strike(u,lastAngle);
    if(cfg.kind==='melee'){
      u.wangularVel=0;u.wangle=lastAngle+(u.swing>0?(1-u.swing/.1)*1.2:0);
    }
    skill=attack=false;
  }
  function camera(cam,width,height,dt,reduced){
    if(!unit||picking)return false;
    const z=W.Util.clamp(Math.min(width/540,height/305)*focusScale,.78,3.45);
    const t=reduced?1:1-Math.exp(-dt*11);
    cam.zoom+=(Math.max(z,W.Renderer.minZoom())-cam.zoom)*t;
    for(const [axis,span,edge] of [['x',width,W.Config.CONST.BOUND_X],['y',height,W.Config.CONST.BOUND_Y]]){
      const limit=Math.max(0,edge+30-span/(2*cam.zoom));
      const focus=unit.pos[axis]+(axis==='x'?unit.vel.vx:unit.vel.vy)*.095;
      cam[axis]+=(W.Util.clamp(focus,-limit,limit)-cam[axis])*t;
    }
    return true;
  }
  function draw(c){
    if(!unit&&!picking)return;
    const z=state.camera.zoom;
    c.save();
    if(picking){
      for(const u of state.units)if(u.alive){
        c.strokeStyle=u===hover?'#fffab2':u.team==='red'?'#b72720aa':'#1968c0aa';
        c.lineWidth=(u===hover?3:1.5)/z;
        c.beginPath();c.arc(u.pos.x,u.pos.y,u.radius+4,0,Math.PI*2);c.stroke();
      }
    }else{
      const r=unit.radius+6;
      c.translate(unit.pos.x,unit.pos.y);
      c.strokeStyle='#362931';c.lineWidth=4/z;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke();
      c.strokeStyle=hitTimer>0?'#fff':'#ffea67';c.lineWidth=2.4/z;c.stroke();
      const head=-unit.radius*2.55-8;
      c.beginPath();c.moveTo(-6,head-9);c.lineTo(6,head-9);c.lineTo(0,head-2);c.closePath();
      c.fillStyle='#fff170';c.fill();c.strokeStyle='#423033';c.lineWidth=1.5/z;c.stroke();
      c.rotate(lastAngle);
      const cfg=T[unit.typeId],melee=cfg.kind==='melee',range=melee?cfg.range+unit.radius+10:cfg.projectile.speed*cfg.projectile.lifetime+unit.radius;
      if(melee){
        const arc=cfg.weapon==='spear'?.73:1.16;
        c.beginPath();c.arc(0,0,range,-arc,arc);c.arc(0,0,r,arc,-arc,true);c.closePath();
        c.fillStyle=unit.swing>0?'#fff8bc70':'#fff2a027';c.fill();
      }else{c.beginPath();c.moveTo(r+4,0);c.lineTo(range,0);}
      c.setLineDash([5/z,4/z]);c.strokeStyle='#fffde0';c.lineWidth=1.65/z;c.stroke();
      c.setLineDash([]);c.translate(Math.max(r+4,Math.min(lastRange,range)),0);
      c.strokeStyle='#302733';c.lineWidth=4/z;c.beginPath();c.arc(0,0,6/z,0,Math.PI*2);c.stroke();
      c.strokeStyle=hitTimer>0?'#ff9b49':'#fff6ae';c.lineWidth=2/z;c.stroke();
    }
    c.restore();
  }
  function overlay(c,w,h){
    // Redraw nearby figurines from the atlas so the magnifier stays sharp even
    // when the entire battlefield fits across a narrow phone screen.
    if(picking&&lens){
      const r=49,short=h<285,zoom=W.Util.clamp(state.camera.zoom*2.3,1.15,2.5);
      const x=W.Util.clamp(lens.x+(short?(lens.x<w/2?96:-96):0),r+4,w-r-4);
      const y=W.Util.clamp(lens.y+(short?0:lens.y>h/2?-90:90),r+4,h-r-4);
      const at=W.Renderer.s2w(lens.x,lens.y);
      c.save();c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle='#6d4c3a';c.fill();c.clip();
      c.save();c.translate(x,y);c.scale(zoom,zoom);c.translate(-at.x,-at.y);
      W.Landscape.draw(c);W.Siege.draw(c,null,W.Lab.time);
      const nearby=state.units.filter(v=>v.alive&&Math.hypot(v.pos.x-at.x,v.pos.y-at.y)<r/zoom+55);
      for(const v of nearby.sort((a,b)=>a.pos.y-b.pos.y))W.Toys.draw(c,v,W.Lab.time,false);
      c.restore();
      c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.strokeStyle='#ffdf81';c.lineWidth=6;c.stroke();
      c.beginPath();c.arc(x,y,7,0,Math.PI*2);c.lineWidth=2;c.strokeStyle='#fffce0';c.stroke();c.restore();
    }
    if(!unit||picking)return;
    if(!unit.alive){release('士兵阵亡 · 点「附身」换一名士兵');return;}
    if(unit.flashTimer>0&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
      c.save();c.strokeStyle='#ff573a';c.lineWidth=10;
      c.globalAlpha=unit.flashTimer*4;c.strokeRect(0,0,w,h);c.restore();
    }
    c.save();
    const width=Math.min(140,w*.23),x=w-width-12,y=12,k=width/(W.Config.CONST.BOUND_X*2);
    c.translate(x+width/2,y+W.Config.CONST.BOUND_Y*k);
    c.save();c.scale(k,k);W.Terrain.trace(c);c.fillStyle='#273331d9';c.fill();
    c.lineWidth=1/k;c.strokeStyle='#fff2bdcc';c.stroke();
    W.Siege?.mini(c);
    for(const v of state.units)if(v.alive&&v!==unit){
      c.fillStyle=v.team==='red'?'#ff7662':'#7cc5ff';c.fillRect(v.pos.x-1.5/k,v.pos.y-1.5/k,3/k,3/k);
    }
    c.fillStyle='#ffed5d';c.beginPath();c.arc(unit.pos.x,unit.pos.y,4/k,0,Math.PI*2);c.fill();
    c.restore();c.restore();
    if(stick){
      const len=Math.max(1,Math.hypot(stick.dx,stick.dy)/32);
      c.fillStyle='#3027337a';c.beginPath();c.arc(stick.x,stick.y,39,0,Math.PI*2);c.fill();
      c.fillStyle='#ffd463';c.beginPath();c.arc(stick.x+stick.dx/len,stick.y+stick.dy/len,14,0,Math.PI*2);c.fill();
    }
    hud();
  }
  function init(){
    $('btnPossess').onclick=choose;
    $('btnRelease').onclick=()=>release('已交还自动指挥');
    $('btnCast').onclick=()=>{if(!unit)return;if(state.paused)W.UI.flash('已暂停，点「继续」再释放技能');else skill=true;};
    $('btnFire').addEventListener('pointerdown',e=>{
      if(!unit||state.paused)return;
      e.currentTarget.setPointerCapture(e.pointerId);fire=e.pointerId;attack=true;aim=null;
    });
    for(const name of ['pointercancel','pointerup'])$('btnFire').addEventListener(name,up);
    $('btnFire').onclick=e=>{if(!e.detail)attack=true;};
    $('btnInspectPossess').onclick=()=>enter(W.Interaction.selected);
    window.addEventListener('keyup',e=>keys.delete(e.code));
    window.addEventListener('blur',()=>{if(unit||picking){reset();if(live()&&!state.paused&&!W.Menu.isHome)W.UI.togglePause();}});
  }
  W.Pilot={init,enter,choose,release,reset,down,move,up,wheel,key,update,draw,camera,overlay,
    impact(){hitTimer=.18;},get unit(){return unit;},get picking(){return picking;}};
})();
