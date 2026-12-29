// A siege shares the regular army, projectile and possession rules. Buildings are
// separate from troops so a player can never possess a wall or count it as a kill.
(function(){
  const T=W.Config.UNIT_TYPES,clamp=W.Util.clamp;
  const river={x:-126,y:-420,w:100,h:840};
  const bridge={x:-137,y:-73,w:122,h:146};
  const groves=[{x:-365,y:-355,w:188,h:174},{x:-365,y:181,w:188,h:174},
    {x:22,y:-313,w:114,h:139},{x:22,y:174,w:114,h:139}];
  const walls=[],stones=[],fires=new Map();
  let active=false,fort=null,gate=null,chosen='watch',timer=0,stoneTimer=0,lane=0;
  const overlaps=(r,p,d=0)=>p.x>=r.x-d&&p.x<=r.x+r.w+d&&p.y>=r.y-d&&p.y<=r.y+r.h+d;
  const forests=()=>active?groves:W.Terrain.shapes.filter(r=>r.type==='forest');
  function structure(kind,x,y,w,h,max){
    const obj={kind,x,y,w,h,hp:max,max,flash:0,cd:1,center:y+h/2};
    walls.push(obj);return obj;
  }
  function reset(){
    walls.length=stones.length=0;fires.clear();timer=0;stoneTimer=5;lane=0;
    if(!active)return;
    for(const side of [-1,1]){
      structure('wall',184,side<0?-420:270,56,150,225);
      structure('tower',167,side<0?-270:180,90,90,255);
      structure('wall',184,side<0?-180:80,56,100,188);
    }
    gate=structure('gate',179,-80,66,160,370);
    fort=structure('keep',593,-84,139,168,750);
    bridge.hp=bridge.max=195;
  }
  function leave(){active=false;reset();document.body.classList.toggle('siege',false);}
  function load(role){
    active=true;chosen=role;W.Terrain.setMap('meadow');reset();
    document.body.classList.toggle('siege',true);
    function line(team,type,n,x,spacing,offset=0){
      for(let i=0;i<n;i++)W.Game.createUnit(type,team,x,offset+(i-(n-1)/2)*spacing);
    }
    line('red','dawn',1,-182,0);
    line('red','ram',2,-251,102);
    line('red','shielder',6,-318,50);
    line('red','lancer',6,-403,96);
    line('red','roman_swordsman',7,-476,54);
    line('red','bomber',3,-537,97);
    line('red','ballista',3,-223,145);
    line('red','priest',2,-561,108);
    line('red','archer',6,-698,69);
    line('red','standard',1,-370,0);
    line('blue','ember',1,305,0);
    line('blue','pikeman',4,65,75);
    line('blue','shielder',4,304,62);
    line('blue','hammerer',3,395,126);
    line('blue','archer',7,476,63);
    line('blue','priest',2,537,125);
    line('blue','frost_mage',2,371,144);
    W.Orders.set({red:'flank',blue:'ambush'});W.Game.recomputeCosts();
    const rules=document.getElementById('battleMode');
    rules.value='classic';rules.onchange?.();W.Renderer.fit();
  }
  function lead(){
    if(chosen==='setup')return;
    W.Game.startBattle();W.UI.updatePhaseUI();
    rejoin();
  }
  // A custom formation may have removed either hero or placed one on the other team.
  function hero(army,role){
    const team=role==='dawn'?'red':'blue';
    return army?.find(u=>u.typeId===role&&u.team===team);
  }
  function rejoin(){
    if(!active||chosen==='setup'||chosen==='watch')return;
    const unit=hero(W.Game.state.units,chosen);
    if(unit)W.Pilot.enter(unit);
  }
  function report(){
    const army=W.Game.state.setupSnapshot;
    const rematch=document.getElementById('btnRematch');
    rematch.textContent='再看一局';
    if(chosen==='setup'||chosen==='watch')return;
    const alternate=chosen==='ember'?'dawn':'ember';
    const change=document.getElementById('btnChangeSide');
    if(hero(army,chosen))rematch.textContent=chosen==='dawn'?'红军再攻':'蓝军再守';
    change.hidden=!hero(army,alternate);
    change.dataset.role=alternate;
    change.textContent=alternate==='dawn'?'红军攻城':'蓝军守城';
    change.onclick=()=>{
      chosen=alternate;
      document.getElementById('siegeRole').value=chosen;
      W.Game.rematch();W.UI.updatePhaseUI();
    };
  }
  function solid(p,r){
    return active&&walls.some(b=>b.hp>0&&overlaps(b,p,r));
  }
  function blockedBetween(a,b){
    if(!active)return false;
    for(const wall of walls){
      if(!wall.hp)continue;
      // Segment/box slab interval, also applies to melee across a tower corner.
      let lo=0,hi=1;
      for(const k of ['x','y']){
        const d=b[k]-a[k],low=wall[k],high=low+wall[k==='x'?'w':'h'];
        if(!d){if(a[k]<low||a[k]>high)lo=2;}
        else{const t=(low-a[k])/d,q=(high-a[k])/d;lo=Math.max(lo,Math.min(t,q));hi=Math.min(hi,Math.max(t,q));}
      }
      if(lo<=hi)return true;
    }
    return false;
  }
  function collide(u){
    if(!active)return;
    for(const b of walls){
      if(!b.hp||!overlaps(b,u.pos,u.radius))continue;
      const a=u.pos,rr=u.radius;
      const edges=[a.x-b.x+rr,b.x+b.w+rr-a.x,a.y-b.y+rr,b.y+b.h+rr-a.y];
      const i=edges.indexOf(Math.min(...edges));
      if(i<2){a.x=i===0?b.x-rr-.1:b.x+b.w+rr+.1;u.vel.vx=0;}
      else{a.y=i===2?b.y-rr-.1:b.y+b.h+rr+.1;u.vel.vy=0;}
      if(u.team==='red'&&u.chargeTime>0){
        damage(b,u.typeId==='ram'?135:38);u.chargeTime=0;
      }
    }
  }
  function damage(b,amount){
    if(!b.hp)return;
    if(b===fort&&b.hp===b.max&&amount>0)W.UI.flash('红军开始攻击主堡');
    b.hp=Math.max(0,b.hp-amount);b.flash=.12;
    const x=b.x+b.w/2,y=b.y+b.h/2;
    W.Sound?.cue('strike');W.Effects.hit(x,y,'#fce8b7');
    if(b.hp===0){
      W.Effects.explosion(x,y,83);
      W.Effects.pulse(x,y,96,'#ffebae',b===bridge?'断桥':b===fort?'王城陷落':b.kind==='tower'?'箭塔倒塌':'破城');
      if(b!==fort)W.UI.flash(b===bridge?'桥面崩塌，涉水速度下降':b.kind==='tower'?'蓝军箭塔倒塌':b===gate?'城门已破，红军可以直攻主堡':'城墙被击穿');
    }
  }
  function strike(u,b){
    damage(b,T[u.typeId].attack*(u.typeId==='ram'?2.9:.83));
    W.Effects.slash(u.pos.x,u.pos.y,u.desiredAngle,'#ffe285',T[u.typeId].range+u.radius);
  }
  function blast(x,y,r,dmg,angle,arc){
    if(!active)return;
    for(const b of walls){
      if(!b.hp)continue;
      const dx=clamp(x,b.x,b.x+b.w)-x,dy=clamp(y,b.y,b.y+b.h)-y;
      if(Math.hypot(dx,dy)<=r&&Math.abs(W.Util.normalizeAngle(Math.atan2(dy,dx)-angle))<=arc)damage(b,dmg);
    }
  }
  function ignite(x,y,r){
    if(active&&overlaps(bridge,{x,y},r*.55))damage(bridge,40);
    for(const f of forests())if(!fires.has(f)&&overlaps(f,{x,y},r))fires.set(f,timer);
  }
  function projectile(p){
    if(p.kind==='fireball'){
      for(const f of forests())if(!fires.has(f)&&overlaps(f,p.pos))fires.set(f,timer);
    }
    if(!active)return false;
    if(p.kind==='bomb'||p.kind==='fireball'){
      // A high shot can cross the deck. Its explosion or a low fuse damages it.
      if(!p.touchedBridge&&bridge.hp>0&&overlaps(bridge,p.pos)){
        p.touchedBridge=true;damage(bridge,18);
      }
    }
    if(p.team==='red')for(const b of walls){
      if(b.hp>0&&overlaps(b,p.pos,2)){
        damage(b,p.damage*p.breach*(p.kind==='bolt'?1.6:.68));return true;
      }
    }
    return false;
  }
  function speedAt(p){
    if(!active)return 1;
    if(overlaps(river,p))return bridge.hp&&overlaps(bridge,p)?1:.42;
    return groves.some(f=>overlaps(f,p))?.8:1;
  }
  const aim=(x,y,extra)=>({pos:{x,y},vel:{vx:0,vy:0},...extra});
  function weakPoint(u,b){
    const x=clamp(u.pos.x,b.x,b.x+b.w),y=clamp(u.pos.y,b.y+5,b.y+b.h-5);
    return aim(x,y,{structure:b});
  }
  function target(u,enemy){
    if(!active||!fort.hp)return enemy;
    const {x,y}=u.pos,red=u.team==='red',cfg=T[u.typeId],ram=u.typeId==='ram';
    const distance=enemy?Math.hypot(x-enemy.pos.x,y-enemy.pos.y):Infinity;
    let gap,lane;
    for(const b of walls){
      if(b===fort)continue;
      if(!b.hp){
        if(!gap||Math.abs(y-b.center)<Math.abs(y-gap.center))gap=b;
      }else if(!lane||Math.abs(y-b.center)<Math.abs(y-lane.center))lane=b;
    }
    if(!red){
      if(!enemy)return null;
      if(x>240&&enemy.pos.x<184){
        if(cfg.kind==='ranged'&&distance<=cfg.range)return enemy;
        if(!gap)return aim(295,y,{wait:cfg.kind==='melee'||x<311,waypoint:true});
        return Math.abs(y-gap.center)>gap.h*.32?aim(297,gap.center,{waypoint:true}):aim(117,gap.center,{waypoint:true});
      }
      return enemy;
    }
    if(enemy&&!ram&&distance<Math.max(150,cfg.range+28)&&!blockedBetween(u.pos,enemy.pos))return enemy;
    if(x<251){
      // The causeway is faster while intact; light troops can still ford the river.
      if(ram&&bridge.hp&&x<river.x-30&&Math.abs(y)>50)return aim(-163,0,{waypoint:true});
      if(gap){
        if(x<180&&Math.abs(y-gap.center)>gap.h*.32)return aim(117,gap.center,{waypoint:true});
        return aim(335,gap.center,{waypoint:true});
      }
      return weakPoint(u,lane);
    }
    if(enemy&&!ram&&enemy.pos.x>240&&distance<235&&!blockedBetween(u.pos,enemy.pos))return enemy;
    return weakPoint(u,fort);
  }
  function step(dt){
    timer+=dt;
    const units=W.Game.state.units;
    for(const [f,start] of fires){
      if(timer-start>7)continue;
      for(const u of units)if(u.alive&&!u.airTime&&overlaps(f,u.pos)){
        u.hp=Math.max(0,u.hp-13*dt);if(!u.hp)W.Physics.kill(u);
      }
    }
    if(!active)return;
    for(const b of walls){
      b.flash=Math.max(0,b.flash-dt);
      if(!b.hp||b.kind!=='tower')continue;
      b.cd-=dt;if(b.cd>0)continue;
      let victim,best=405;
      const pos={x:b.x,y:b.center};
      for(const v of units)if(v.alive&&v.team==='red'){
        const d=Math.hypot(v.pos.x-pos.x,v.pos.y-pos.y);
        if(d<best){victim=v;best=d;}
      }
      if(victim){
        b.cd=1.7;
        W.Projectiles.spawn({pos,radius:4,team:'blue'},Math.atan2(victim.pos.y-pos.y,victim.pos.x-pos.x),
          {kind:'arrow',damage:15,speed:355,lifetime:1.22,knockback:28});
      }
    }
    stoneTimer-=dt;
    if(stoneTimer<=0&&gate.hp){
      const y=[0,-51,51][lane++%3];
      stones.push({x:145,y,hits:new Set(),age:0});stoneTimer=6.8;
    }
    for(let i=stones.length-1;i>=0;i--){
      const s=stones[i];s.age+=dt;if(s.age<1)continue;
      s.x-=220*dt;
      for(const u of units)if(u.alive&&!s.hits.has(u.id)&&Math.hypot(s.x-u.pos.x,s.y-u.pos.y)<u.radius+19){
        s.hits.add(u.id);if(W.Physics.applyDamage(u,32))W.Physics.kill(u);W.Physics.launch(u,-1,.12,285);
      }
      if(s.x<-325){W.Effects.dust(s.x,s.y);stones.splice(i,1);}
    }
  }
  function snapshot(){
    if(!active&&!fires.size)return null;
    return {hp:Uint16Array.from(walls,b=>Math.ceil(b.hp)),bridge:bridge.hp,
      fire:forests().map(f=>fires.get(f)),stones:stones.map(({x,y,age})=>({x,y,age}))};
  }
  function outcome(){
    if(!fort.hp)return 'red';
    if(timer>=120-1e-6||!W.Game.state.units.some(u=>u.alive&&u.team==='red'))return 'blue';
    return null;
  }
  function objective(replay,team){
    const hp=replay?.siege?.hp[walls.indexOf(fort)]??fort.hp;
    const action=team==='red'?'攻破主堡':team==='blue'?'守住主堡':'主堡耐久';
    return action+' '+Math.ceil(hp);
  }
  function caption(){
    if(fort.hp<fort.max)return '主堡受损 · 蓝军还要守住 '+Math.ceil(120-timer)+' 秒';
    if(!gate.hp)return '城门已破 · 主堡仍完好';
    if(gate.hp<gate.max)return '红军攻门 · 城门耐久 '+Math.ceil(gate.hp)+' / '+gate.max;
    return '红军攻城 · 蓝军守住主堡或全歼红军即胜';
  }
  function draw(c,replay,time){
    const view=replay?.siege;
    if(active)W.FortArt.draw(c,walls,river,bridge,view?.stones||stones,time,view);
    forests().forEach((f,i)=>{
      const start=replay?view?.fire?.[i]:fires.get(f);
      if(start!==undefined)W.FortArt.fire(c,f,time-start);
    });
  }
  function mini(c){
    if(!active)return;
    c.fillStyle='#6cadcf';c.fillRect(river.x,river.y,river.w,river.h);
    c.fillStyle='#f4e2c1';for(const b of walls)if(b.hp)c.fillRect(b.x,b.y,b.w,b.h);
  }
  W.Siege={load,lead,leave,report,rejoin,reset,begin:reset,step,collide,solid,blockedBetween,damage,blast,ignite,projectile,caption,
    ground:(c,tree,rand)=>W.FortArt.ground(c,river,groves,tree,rand),speedAt,target,strike,snapshot,outcome,objective,draw,mini,get active(){return active;},get walls(){return walls;}};
})();
