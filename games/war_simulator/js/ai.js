// ai.js —— 战斗AI (从原单文件拆出; 全局命名空间 W)
(function(){
  const CFG = W.Config.UNIT_TYPES, C = W.Config.CONST;

  function findNearestEnemy(u){
    const units = W.Game.state.units;
    let best = null, bd = Infinity, rear=null, rearDistance=Infinity;
    const raid=!u.manual&&u.skirmisher&&W.Lab.time<8;
    for (let i=0;i<units.length;i++){
      const t = units[i];
      if (!t.alive || t.team === u.team) continue;
      const dx = t.pos.x-u.pos.x, dy = t.pos.y-u.pos.y, d = dx*dx+dy*dy;
      if(raid&&CFG[t.typeId].kind==='ranged'&&d<rearDistance){rearDistance=d;rear=t;}
      if (d < bd){ bd = d; best = t; }
    }
    return rear||best;
  }

  const guards=new Set(['shielder','pikeman','heavy_knight']);
  const distance=(a,b)=>Math.hypot(a.pos.x-b.pos.x,a.pos.y-b.pos.y);
  const visible=(a,b)=>W.Terrain.lineClear(a.pos,b.pos)&&!W.Siege?.blockedBetween(a.pos,b.pos);
  // Stagger infrequent group decisions. A rescuer keeps its threat until the next scan.
  function tactics(u,nearest,dt){
    if(!nearest||u.manual||u.chargeTime>0||u.skirmisher&&W.Lab.time<8)return nearest;
    const units=W.Game.state.units;
    const wounded=!u.routed&&u.hp<u.maxHp*.29&&u.typeId!=='berserker'&&u.typeId!=='ram';
    if(!guards.has(u.typeId)&&!wounded&&!u.retreatTime)return nearest;
    u.scanTime-=dt;
    if(u.scanTime<=0){
      u.scanTime=.42;
      if(wounded){
        let cover,score=270;
        for(const v of units){
          if(!v.alive||v.team!==u.team||v===u||v.hp<v.maxHp*.4)continue;
          if(v.typeId!=='priest'&&v.typeId!=='standard'&&!guards.has(v.typeId))continue;
          const d=distance(u,v);
          if(d<55||d>score||distance(v,nearest)<distance(u,nearest)+25||!visible(u,v))continue;
          score=d;cover=v;
        }
        if(cover){
          u.routed=true;u.retreatTime=2.2;u.coverId=cover.id;
          W.Effects.pulse(u.pos.x,u.pos.y,32,'#ffe2aa','重整');
        }
      }
      if(guards.has(u.typeId)&&!u.retreatTime){
        const previous=u.guardId;
        u.guardId=0;
        let best=132;
        for(const ally of units){
          if(!ally.alive||ally.team!==u.team||CFG[ally.typeId].kind!=='ranged'||distance(u,ally)>205)continue;
          const threat=findNearestEnemy(ally);
          if(!threat)continue;
          const d=distance(ally,threat);
          if(d<best&&distance(u,threat)<240&&visible(u,threat)){
            u.guardId=threat.id;best=d;
          }
        }
        if(!previous&&u.guardId)W.Effects.pulse(u.pos.x,u.pos.y,32,'#b0effa','护卫');
      }
    }
    if(u.retreatTime>0){
      const cover=units.find(v=>v.id===u.coverId&&v.alive);
      if(cover&&distance(u,cover)>46)return {pos:cover.pos,waypoint:true,retreat:true};
      u.retreatTime=0;
    }
    return u.guardId&&units.find(v=>v.alive&&v.id===u.guardId)||nearest;
  }

  function rangedAttack(u, t){
    const cfg = CFG[u.typeId], p = cfg.projectile;
    const dx = t.pos.x-u.pos.x, dy = t.pos.y-u.pos.y;
    const dist = Math.hypot(dx,dy)||1;
    let tt = dist/p.speed, px = t.pos.x+t.vel.vx*tt, py = t.pos.y+t.vel.vy*tt;
    tt = Math.hypot(px-u.pos.x,py-u.pos.y)/p.speed;
    px = t.pos.x+t.vel.vx*tt; py = t.pos.y+t.vel.vy*tt;
    const ang = Math.atan2(py-u.pos.y, px-u.pos.x) + W.Util.rand(-1,1)*p.spread;
    W.Projectiles.spawn(u, ang, p);
    u.attackCooldown = cfg.attackInterval;
  }

  function update(u, dt){
    if (!u.alive || u.state !== 'standing') return;
    const cfg = CFG[u.typeId];
    u.moveSpeed = cfg.moveSpeed; u.attackMult=1;
    u.attackCooldown -= dt;
    const nearest=tactics(u,findNearestEnemy(u),dt);
    const t=W.Siege?.active&&!nearest?.retreat?W.Siege.target(u,nearest):nearest;
    if (cfg.special && W.Specials && W.Specials[cfg.special.kind]) W.Specials[cfg.special.kind](u, t, dt);  // special 前置(rage 覆盖 moveSpeed)
    const holding=t&&u.order==='ambush'&&W.Lab.time<4&&
      (cfg.kind==='ranged'||Math.hypot(t.pos.x-u.pos.x,t.pos.y-u.pos.y)>90);
    const flanking=t&&u.skirmisher&&W.Lab.time<2.2&&Math.abs(u.pos.y)<210;
    if(W.Abilities&&!u.manual&&!holding&&!flanking&&!t?.waypoint)W.Abilities.attack(u,t,dt);
    if(u.slowTime>0)u.moveSpeed*=.55;
    if(u.rally){u.moveSpeed*=1.12;u.attackMult*=1.18;}
    u.moveSpeed *= W.Terrain.speedAt(u.pos);
    if(u.manual){W.Pilot.update(u,dt);return;}
    if(u.stunTime>0){u.thrustX=0;u.thrustY=0;return;}
    if (!t){ u.thrustX = 0; u.thrustY = 0; return; }       // 无敌：摩擦滑停
    const dx = t.pos.x-u.pos.x, dy = t.pos.y-u.pos.y, d = Math.hypot(dx,dy)||1;
    const nx = dx/d, ny = dy/d;
    u.desiredAngle = Math.atan2(dy, dx);                   // 朝敌
    const SP = u.moveSpeed * C.THRUST_SCALE;               // 用 u.moveSpeed(rage 已覆盖)
    if(t.wait||t.waypoint&&holding){u.thrustX=u.thrustY=0;return;}
    if(t.waypoint){
      u.thrustX=nx*SP;u.thrustY=ny*SP;
      if(t.retreat){u.thrustX*=1.3;u.thrustY*=1.3;}
      return;
    }
    if(t.structure&&cfg.kind==='melee'&&d<=u.radius+cfg.range+6&&u.attackCooldown<=0){
      W.Siege.strike(u,t.structure);u.attackCooldown=cfg.attackInterval;
    }
    if (cfg.kind === 'melee'){
      u.thrustX = nx*SP; u.thrustY = ny*SP;                // 冲锋(武器碰到就掉血)
    } else {
      const R = cfg.range;
      u.timeSinceLastShot += dt;
      if (d > R || !W.Terrain.lineClear(u.pos,t.pos)){ u.thrustX = nx*SP; u.thrustY = ny*SP; }                            // 靠近
      else if (d < R*C.RANGED_RETREAT_FRAC){ u.thrustX = -nx*SP*C.RANGED_RETREAT_SPEED; u.thrustY = -ny*SP*C.RANGED_RETREAT_SPEED; } // 后退
      else { u.thrustX = 0; u.thrustY = 0; }                                         // 悬停射击
      if (d <= R && u.attackCooldown <= 0 && W.Terrain.lineClear(u.pos,t.pos)){ rangedAttack(u, t); u.timeSinceLastShot = 0; }
      if (u.timeSinceLastShot > C.RANGED_STALEMATE_TIME){ u.thrustX = nx*SP; u.thrustY = ny*SP; } // 反僵局
    }
    if(holding){u.thrustX=u.thrustY=0;return;}
    if(flanking){
      const target={x:u.pos.x+(u.team==='red'?100:-100),y:u.wing*240};
      W.Terrain.steer(u,target,dt);
      u.desiredAngle=Math.atan2(u.thrustY,u.thrustX);
      return;
    }
    if(W.Lab)W.Lab.steer(u);
    if(W.Terrain.maps[W.Terrain.current].outline.length>4||W.Terrain.shapes.some(s=>s.type==='rock')){
      const control=W.Lab?.controlGoal(u);
      const retreat=u.thrustX*nx+u.thrustY*ny<0;
      W.Terrain.steer(u,control|| (retreat?{x:u.pos.x-nx*180,y:u.pos.y-ny*180}:t.pos),dt);
    }
  }

  W.AI = { findNearestEnemy, update, rangedAttack };
})();
