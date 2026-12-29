// Shared by the commanders' AI and by a player inside a figurine.
(function(){
  const T=W.Config.UNIT_TYPES;
  const skills={
    dawn:['破晓裁决',5.5,'震开四周敌人，为附近友军加护甲'],
    ember:['流星火雨',6,'向瞄准处连续落下三颗陨星'],
    ram:['破城冲撞',4.5,'沉身冲锋，撞墙时重创工事'],
    lancer:['铁骑冲锋',4.5,'向前疾驰，撞飞沿途的敌人'],
    duelist:['闪身斩',3.4,'向前冲刺斩击，短时减伤'],
    berserker:['血刃旋风',4,'横扫周围，低血量时伤害提升'],
    giant:['撼地猛击',5,'重击并震开周围敌人'],
    hammerer:['震地重锤',5,'伤害并震慑周围敌军'],
    priest:['群体圣愈',5,'治疗自身和附近的友军'],
    standard:['军旗鼓舞',5,'为附近的友军提供护甲和治疗'],
    frost_mage:['凛冬之环',5,'射出一圈减速冰晶'],
    mage:['烈焰齐射',4.5,'散射三发爆裂火球'],
    bomber:['连环爆弹',5,'扇形抛出三枚爆弹'],
    ballista:['攻城穿甲弩',5,'高速巨箭，贯穿五人并重创工事'],
    slinger:['碎石霰弹',4,'一次投出五枚石弹'],
    archer:['箭扇',3.8,'向前方散射五支箭'],
    mounted_archer:['疾风连射',3.8,'向前方散射五支箭'],
    shielder:['盾墙推进',4,'举盾前冲，护住友军，撞开敌阵'],
    heavy_knight:['重甲突袭',4.5,'获得护甲，重剑猛劈前方'],
    pikeman:['横戟断骑',4,'向前方强力穿刺并震慑敌人'],
    spartan_spearman:['贯穿突刺',4,'向前方强力穿刺并震慑敌人'],
    roman_swordsman:['盾击',3.5,'用盾牌撞开前方敌人，短时减伤'],
    tribesman:['狂野重击',3,'挥棒横扫前方，击退敌人']
  };
  const skill=u=>skills[u.typeId]||skills.tribesman;
  const marks=[];
  function clear(){marks.length=0;}
  function blast(u,x,y,r,dmg,power,stun,angle=0,arc=Math.PI){
    for(const v of W.Game.state.units){
      if(!v.alive||v.team===u.team)continue;
      const dx=v.pos.x-x,dy=v.pos.y-y,d=Math.hypot(dx,dy)||1;
      if(d>r+v.radius||Math.abs(W.Util.normalizeAngle(Math.atan2(dy,dx)-angle))>arc)continue;
      if(!W.Terrain.lineClear({x,y},v.pos)||W.Siege?.blockedBetween({x,y},v.pos))continue;
      const brace=T[v.typeId].special?.kind==='shield'&&Math.cos(v.angle)*dx+Math.sin(v.angle)*dy<0;
      if(W.Physics.applyDamage(v,dmg*(u.attackMult||1)*(brace?.36:1),u.id))W.Physics.kill(v);
      if(power>0)W.Physics.launch(v,dx/d,dy/d,power*(brace?.6:1));
      v.stunTime=Math.max(v.stunTime,stun);
    }
    if(u.team==='red')W.Siege?.blast(x,y,r,dmg*(u.typeId==='ram'?2.5:1),angle,arc);
  }
  function buff(u,r,heal,ward){
    for(const v of W.Game.state.units)if(v.alive&&v.team===u.team&&Math.hypot(v.pos.x-u.pos.x,v.pos.y-u.pos.y)<=r){
      if(heal)W.Physics.heal(v,heal);
      if(ward)v.wardTime=Math.max(v.wardTime,ward);
    }
  }
  function cast(u,a,distance){
    if(!u.alive||u.stunTime>0||u.abilityCd>0)return false;
    const [name,cd]=skill(u),cfg=T[u.typeId],{x,y}=u.pos;
    u.abilityCd=cd;u.skillFlash=.55;
    let effect='#ffe575',r=74;
    switch(u.typeId){
      case 'dawn':
        r=125;blast(u,x,y,r,46,300,.62);buff(u,r,0,2.5);W.Sound?.cue('blast');
        break;
      case 'ember':{
        const len=W.Util.clamp(distance,0,345);
        for(let i=0;i<3;i++){
          const offset=(i-1)*54;
          const point={x:x+Math.cos(a)*len-Math.sin(a)*offset,y:y+Math.sin(a)*len+Math.cos(a)*offset};
          if(W.Terrain.contains(point))marks.push({...point,u,delay:.58+i*.19});
        }
        if(!marks.some(m=>m.u===u))marks.push({x,y,u,delay:.58});
        effect='#ff9250';break;
      }
      case 'ram':case 'lancer':case 'shielder':
        if(u.typeId==='shielder')buff(u,85,0,2);
        u.chargeTime=u.typeId==='ram'?1.05:.83;
        u.chargeAngle=a;u.chargeHits.clear();
        W.Physics.applyImpulse(u,Math.cos(a)*u.mass*230,Math.sin(a)*u.mass*230);
        break;
      case 'duelist':
        u.dashTime=.48;u.chargeTime=.31;u.chargeAngle=a;u.chargeHits.clear();
        blast(u,x,y,85,31,135,.15,a,1.1);break;
      case 'priest':case 'standard':
        r=140;buff(u,r,u.typeId==='priest'?35:15,u.typeId==='standard'?2.2:0);effect='#9cffe5';break;
      case 'frost_mage':case 'mage':case 'bomber':case 'archer':case 'mounted_archer':case 'slinger':case 'ballista':{
        const heavy=u.typeId==='ballista',ice=u.typeId==='frost_mage';
        const n=heavy?1:ice?14:cfg.projectile.aoe?3:5;
        const p=heavy?{...cfg.projectile,speed:615,pierce:5,damage:86,breach:2.3}:cfg.projectile;
        for(let i=0;i<n;i++)W.Projectiles.spawn(u,a+(i-(n-1)/2)*(ice?2*Math.PI/n:.17),p);
        effect=ice?'#c0ffff':'#ffeeb4';break;
      }
      case 'hammerer':case 'giant':case 'berserker':
        r=102;blast(u,x,y,r,u.typeId==='giant'?54:38,270,.55);W.Sound?.cue('blast');break;
      default:{
        const spear=cfg.weapon==='spear';
        r=spear?106:75;
        if(!spear)u.wardTime=1.5;
        blast(u,x,y,r,cfg.attack*1.55,210,.42,a,spear?.62:1.38);
      }
    }
    W.Sound?.cue('cast');
    W.Effects.pulse(x,y,r,effect,name);
    return true;
  }
  function step(dt){
    for(let i=marks.length-1;i>=0;i--){
      const m=marks[i];m.delay-=dt;
      if(m.delay<=0){
        blast(m.u,m.x,m.y,67,39,190,.22);
        W.Siege?.ignite(m.x,m.y,67);
        W.Effects.explosion(m.x,m.y,67);
        marks.splice(i,1);
      }
    }
  }
  function draw(c,replay){
    const events=replay?replay.marks:marks;
    for(const m of events||[]){
      c.save();c.translate(m.x,m.y);
      c.fillStyle='#ff642442';c.strokeStyle='#ffcd42';c.lineWidth=2.5;
      c.beginPath();c.arc(0,0,67,0,Math.PI*2);c.fill();c.stroke();
      c.strokeStyle='#fff1bc';c.beginPath();c.arc(0,0,Math.max(2,m.delay*64),0,Math.PI*2);c.stroke();
      const fall=m.delay*190;
      c.fillStyle='#ff6628';c.beginPath();c.moveTo(-11,-fall);c.lineTo(54,-fall-83);c.lineTo(11,-fall+5);c.closePath();c.fill();
      c.fillStyle='#ffe982';c.beginPath();c.arc(0,-fall,11,0,Math.PI*2);c.fill();c.restore();
    }
  }
  function strike(u,a){
    const cfg=T[u.typeId];
    u.attackCooldown=cfg.attackInterval*.77;
    if(cfg.kind==='ranged')W.Projectiles.spawn(u,a,cfg.projectile);
    else{
      const reach=cfg.range+u.radius+10;
      u.swing=.2;W.Sound?.cue('swing');
      blast(u,u.pos.x,u.pos.y,reach,cfg.attack*1.15,cfg.knockback*1.2,0,a,cfg.weapon==='spear'?.73:1.16);
      W.Effects.slash(u.pos.x,u.pos.y,a,'#fff6c5',reach);
    }
  }
  W.Combat={strike,cast,skill,step,draw,clear,snapshot:()=>marks.length?marks.map(({x,y,delay})=>({x,y,delay})):null};
})();
