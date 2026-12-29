// renderer.js —— 渲染 (从原单文件拆出; 全局命名空间 W)
(function(){
  const C = W.Config.CONST, TYPES = W.Config.UNIT_TYPES, TC = W.Config.TEAM_COLORS;
  let cv,ctx,cam,dpr=1,cssW=0,cssH=0,tracking=false,snapNext=false;
  const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  function s2w(sx, sy){return {x:(sx-cssW/2)/cam.zoom+cam.x,y:(sy-cssH/2)/cam.zoom+cam.y};}
  function minZoom(){return Math.max(.01,Math.min(cssW/(2*(C.BOUND_X+30)),cssH/(2*(C.BOUND_Y+30))));}
  function track(on){
    tracking=on;
    document.getElementById('btnTrack').setAttribute('aria-pressed',String(on));
  }
  function fit(){track(false);cam.x=0;cam.y=0;cam.zoom=minZoom();}
  function zoom(f){track(false);cam.zoom=W.Util.clamp(cam.zoom*f,minZoom(),3.5);}
  function resize(){
    dpr=Math.min(2,window.devicePixelRatio||1);cssW=cv.clientWidth;cssH=cv.clientHeight;
    cv.width=Math.round(cssW*dpr);cv.height=Math.round(cssH*dpr);
    if(cam&&!tracking)fit();else snapNext=true;
  }
  function init(canvas,context,camera){
    cv=canvas;ctx=context;cam=camera;resize();new ResizeObserver(resize).observe(cv);
    document.getElementById('btnTrack').onclick=()=>tracking?fit():track(true);
  }
  function follow(units,dt){
    if(!tracking||dt<=0)return;
    let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
    for(const {pos,alive} of units)if(alive){
      left=Math.min(left,pos.x);top=Math.min(top,pos.y);right=Math.max(right,pos.x);bottom=Math.max(bottom,pos.y);
    }
    if(left>right)return;
    const z=Math.max(minZoom(),Math.min(2.8,cssW/(right-left+200),cssH/(bottom-top+160)));
    const t=reduced?.matches||snapNext?1:1-Math.exp(-dt*4);
    snapNext=false;
    cam.zoom+=(z-cam.zoom)*t;
    for(const [axis,target,extent] of [['x',(right+left)/2,C.BOUND_X+30-cssW/(2*cam.zoom)],['y',(bottom+top)/2-5,C.BOUND_Y+30-cssH/(2*cam.zoom)]]){
      cam[axis]+=((extent>0?W.Util.clamp(target,-extent,extent):0)-cam[axis])*t;
    }
  }
  function drawCorpse(c){
    ctx.save();ctx.globalAlpha=Math.min(1,c.fade/C.CORPSE_FADE)*.48;
    ctx.translate(c.x,c.y);ctx.rotate(c.angle);
    ctx.fillStyle=TC[c.team].main;ctx.beginPath();ctx.ellipse(0,0,10,7,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#312738';ctx.fillRect(-7,-2,14,4);ctx.restore();
  }
  function drawProjectile(p){
    ctx.fillStyle='rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.arc(p.pos.x,p.pos.y,2.5,0,Math.PI*2); ctx.fill();
    const ang = Math.atan2(p.vel.vy, p.vel.vx);
    ctx.save(); ctx.translate(p.pos.x, p.pos.y); ctx.rotate(ang);
    if(!reduced?.matches){
      const magic={fireball:'#ff6b21',holy:'#fff482',frost:'#baffff'}[p.kind];
      ctx.fillStyle=magic||TC[p.team].main;ctx.globalAlpha=.72;
      ctx.beginPath();ctx.moveTo(-35,0);ctx.lineTo(0,magic?-5:-2);ctx.lineTo(0,magic?5:2);ctx.closePath();ctx.fill();
      ctx.globalAlpha=1;
    }
    if(p.kind==='frost'){ctx.fillStyle='#b8f4ff';ctx.beginPath();ctx.moveTo(9,0);ctx.lineTo(0,-4);ctx.lineTo(-6,0);ctx.lineTo(0,4);ctx.closePath();ctx.fill();}
    else if(p.kind==='bolt'){ctx.strokeStyle='#e4c08c';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-20,0);ctx.lineTo(12,0);ctx.stroke();ctx.fillStyle='#e4c08c';ctx.beginPath();ctx.moveTo(15,0);ctx.lineTo(6,-5);ctx.lineTo(6,5);ctx.fill();}
    else if(p.kind==='bomb'){ctx.fillStyle='#353130';ctx.beginPath();ctx.arc(0,0,6,0,Math.PI*2);ctx.fill();ctx.fillStyle='#ffd17d';ctx.beginPath();ctx.arc(5,-4,2,0,Math.PI*2);ctx.fill();}
    else if (p.kind === 'stone'){ ctx.fillStyle='#9aa0a6'; ctx.beginPath(); ctx.arc(0,0,3,0,Math.PI*2); ctx.fill(); }
    else if (p.kind === 'fireball'){ ctx.fillStyle='#ff6b35'; ctx.beginPath(); ctx.arc(0,0,5,0,Math.PI*2); ctx.fill(); ctx.fillStyle='#ffd700'; ctx.beginPath(); ctx.arc(0,0,2.5,0,Math.PI*2); ctx.fill(); }
    else if (p.kind === 'holy'){ ctx.fillStyle='#fffacd'; ctx.beginPath(); ctx.arc(0,0,3.5,0,Math.PI*2); ctx.fill(); }
    else { ctx.strokeStyle='#3b2a1a'; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(-8,0); ctx.lineTo(6,0); ctx.stroke(); ctx.fillStyle='#3b2a1a'; ctx.beginPath(); ctx.moveTo(7,0); ctx.lineTo(2,-2.5); ctx.lineTo(2,2.5); ctx.fill(); }
    ctx.restore();
  }

  function drawBackground(){
    W.Landscape.draw(ctx);
    if(W.Game.state.phase!=='setup')return;
    const w=C.BOUND_X,h=C.BOUND_Y;
    ctx.save();W.Terrain.trace(ctx);ctx.clip();
    ctx.fillStyle=TC.red.glow;ctx.fillRect(-w,-h,w,2*h);
    ctx.fillStyle=TC.blue.glow;ctx.fillRect(0,-h,w,2*h);
    if(W.Game.state.input.gridSnap){
      ctx.strokeStyle='#fff5b655';ctx.lineWidth=1/cam.zoom;ctx.beginPath();
      for(let x=-Math.floor(w/C.GRID_SIZE)*C.GRID_SIZE;x<w;x+=C.GRID_SIZE){ctx.moveTo(x,-h);ctx.lineTo(x,h);}
      for(let y=-Math.floor(h/C.GRID_SIZE)*C.GRID_SIZE;y<h;y+=C.GRID_SIZE){ctx.moveTo(-w,y);ctx.lineTo(w,y);}
      ctx.stroke();
    }
    ctx.strokeStyle='#fff7d8';ctx.setLineDash([10,10]);ctx.lineWidth=1.5/cam.zoom;
    ctx.beginPath();ctx.moveTo(0,-h);ctx.lineTo(0,h);ctx.stroke();ctx.restore();
  }

  // A pennant marks each empty half at a valid deployment point.
  function drawDeployment(){
    const s=W.Game.state,i=s.input;
    if(i.erase||i.inspect||i.panMode||!i.selectedTypeId)return;
    for(const team of ['red','blue']){
      if(s.units.some(u=>u.team===team))continue;
      const red=team==='red',x=(red?-1:1)*C.BOUND_X*.48;
      const pos=W.Terrain.freeSpot(i.selectedTypeId,team,x,0);
      if(!pos)continue;
      ctx.save();ctx.translate(pos.x,pos.y);ctx.scale(1/cam.zoom,1/cam.zoom);
      const small=cssW<340;
      const half=small?30:45,h=small?11:15;
      if(i.mouseWorld&&Math.hypot(i.mouseWorld.x-pos.x,i.mouseWorld.y-pos.y)*cam.zoom<half+16)ctx.globalAlpha=.27;
      ctx.fillStyle='#372638';ctx.lineWidth=2;ctx.strokeStyle=ctx.fillStyle;
      ctx.beginPath();ctx.moveTo(-half,-h);ctx.lineTo(half,-h);ctx.lineTo(half-6,0);
      ctx.lineTo(half,h);ctx.lineTo(-half,h);ctx.lineTo(-half+6,0);ctx.closePath();
      ctx.stroke();ctx.fill();ctx.translate(0,-2);
      ctx.fillStyle=red?'#c83b27':'#2564bc';ctx.fill();ctx.stroke();
      ctx.font='bold '+(small?12:14)+'px sans-serif';ctx.fillStyle='#ffefc8';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText((small?'＋':'＋ 放')+(red?'红军':'蓝军'),0,0);ctx.restore();
    }
  }
  function drawGhost(){
    const st = W.Game.state, id = st.input.selectedTypeId;
    if (!id||st.input.panMode||st.input.erase||st.input.inspect) return; const wp = st.input.mouseWorld; if (!wp) return;
    const cfg = TYPES[id]; if (!cfg) return;
    if(W.Campaign?.active&&wp.x>=0){ctx.strokeStyle='#ed7869';ctx.lineWidth=2/cam.zoom;ctx.beginPath();ctx.arc(wp.x,wp.y,18,0,Math.PI*2);ctx.moveTo(wp.x-12,wp.y+12);ctx.lineTo(wp.x+12,wp.y-12);ctx.stroke();return;}
    const team = wp.x < 0 ? 'red' : 'blue';                              // 预览颜色按所在半场(左红右蓝)
    const gx = st.input.gridSnap ? Math.round(wp.x/C.GRID_SIZE)*C.GRID_SIZE : wp.x;
    const gy = st.input.gridSnap ? Math.round(wp.y/C.GRID_SIZE)*C.GRID_SIZE : wp.y;
    const offsets=W.Lab?W.Lab.formationOffsets(wp):[[0,0]];
    for(const [dx,dy] of offsets){if(dx===0&&dy===0)continue;let x=wp.x+dx,y=wp.y+dy;if(st.input.gridSnap){x=Math.round(x/C.GRID_SIZE)*C.GRID_SIZE;y=Math.round(y/C.GRID_SIZE)*C.GRID_SIZE;}const valid=W.Terrain.passable({x,y},cfg.radius)&&Math.abs(x)<C.BOUND_X-cfg.radius&&Math.abs(y)<C.BOUND_Y-cfg.radius&&(x<0)===(wp.x<0)&&!st.units.some(u=>Math.hypot(x-u.pos.x,y-u.pos.y)<u.radius+cfg.radius+2);ctx.fillStyle=valid?TC[team].glow:'#ed786940';ctx.strokeStyle=valid?'#dabc7980':'#ed7869';ctx.lineWidth=1/cam.zoom;ctx.beginPath();ctx.arc(x,y,cfg.radius+2,0,Math.PI*2);ctx.fill();ctx.stroke();}
    const facing=team==='red'?0:Math.PI;
    ctx.globalAlpha=.62;
    W.Toys.draw(ctx,{typeId:id,team,radius:cfg.radius,pos:{x:gx,y:gy},angle:facing,wangle:facing,
      desiredAngle:facing,alive:true,vel:{vx:0,vy:0}},0,false);
    ctx.globalAlpha=1;
    ctx.strokeStyle = W.Terrain.passable({x:gx,y:gy},cfg.radius)&&!st.units.some(u=>Math.hypot(gx-u.pos.x,gy-u.pos.y)<u.radius+cfg.radius+2)?TC[team].main:'#ed332d'; ctx.lineWidth = 2/cam.zoom; ctx.beginPath(); ctx.arc(gx, gy, cfg.radius+6, 0, Math.PI*2); ctx.stroke();
  }

  function drawHPBars(units){
    for (let i=0;i<units.length;i++){
      const u = units[i]; if (!u.alive || u.hp >= u.maxHp) continue;
      const cfg = TYPES[u.typeId], w = Math.max(16, cfg.radius*2.4);
      const x = u.pos.x - w/2, y = u.pos.y - cfg.radius*2.55 - 4;
      ctx.fillStyle='rgba(0,0,0,0.6)'; ctx.fillRect(x-1,y-1,w+2,5);
      ctx.fillStyle=TC[u.team].main; ctx.fillRect(x,y,w*Math.max(0,u.hp/u.maxHp),3);
    }
  }

  function render(dt=1/60){
    const replay=W.Review?.current,s=W.Game.state,units=replay?.units||s.units;
    const time=replay?.time??W.Lab.time;
    if(!W.Pilot?.camera(cam,cssW,cssH,dt,reduced?.matches))follow(units,dt);
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,cssW,cssH);
    ctx.translate(cssW/2,cssH/2);ctx.scale(cam.zoom,cam.zoom);ctx.translate(-cam.x,-cam.y);
    drawBackground();
    ctx.save();W.Terrain.trace(ctx);ctx.clip();
    W.Siege?.draw(ctx,replay,time);W.Lab.draw(ctx,replay);W.Combat.draw(ctx,replay);
    if(!replay)for(const c of s.corpses)drawCorpse(c);
    if(s.phase==='setup'){drawDeployment();drawGhost();}
    // The feet stay inside the board. Plumes can rise above its far edge.
    ctx.restore();
    const order=units.slice().sort((a,b)=>a.pos.y-b.pos.y);
    for(const u of order){
      W.Toys.draw(ctx,u,time,!reduced?.matches);
      W.Abilities.draw(ctx,u);
    }
    if(!replay)W.Interaction.draw(ctx);
    for(const p of replay?.shots||W.Projectiles.list)drawProjectile(p);
    if(!replay)W.Effects.draw(ctx);
    drawHPBars(units);if(!replay)W.Pilot.draw(ctx);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    if(!replay)W.Pilot.overlay(ctx,cssW,cssH);
  }
  W.Renderer={minZoom,thumbnail:W.Toys.portrait,fit,zoom,init,resize,render,s2w,track,
    get cam(){return cam;}, get autoFollow(){return !reduced?.matches;}};
})();
