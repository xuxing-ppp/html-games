// Extraction rules. Save only serializable state. No rendering or DOM dependencies.
(function () {
  "use strict";
  const SV=window.SV, T=SV.Config.TRANSIT, U=SV.Util;
  const L=(en,zh)=>SV.I18n?SV.I18n.pick(en,zh):zh;
  const name=point=>L(point.en,point.zh);
  const toast=text=>SV.HUD.toast(text);
  const distance=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
  function stage() {
    return {
      name:L("Last train","末班列车"), goalMin:T.limit, half:T.half,
      palette:T.palette, bgm:"ruins", envField:null, bosses:T.bosses,
      weights(t){ return SV.Config.STAGES.ruins.weights(Math.min(T.maxEncounter,t*T.encounterRate)); }
    };
  }
  function init(s,core) {
    s.city={
      core, progress:T.points.map(()=>0), people:0, cargo:0,
      readyAt:null, nextEvent:T.contractFirst, bag:[], dispatch:0, event:null,
      target:0, surgeEnd:0, final:false, cooldown:0, pending:null,
      alarms:T.points.map(()=>0), squads:[], flash:null, status:"running", departure:0
    };
    s.stage=stage();
    // Let the first squad approach from the streets instead of a distant spawn ring.
    for(let i=0;i<6;i++) {
      const a=i*U.TAU/6+.42;
      SV.Entities.addEnemy(s,"zombie",Math.cos(a)*360,Math.sin(a)*302);
    }
  }
  function valid(c) {
    return c && Number.isInteger(c.core) && !!T.cores[c.core] &&
      Array.isArray(c.progress) && c.progress.length===T.points.length &&
      c.progress.every(v=>Number.isFinite(v)&&v>=0&&v<=1) &&
      Array.isArray(c.alarms)&&c.alarms.length===T.points.length&&c.alarms.every(v=>Number.isInteger(v)&&v>=0&&v<=2)&&
      Array.isArray(c.squads)&&c.squads.every(v=>v&&Number.isFinite(v.at)&&Number.isFinite(v.x)&&Number.isFinite(v.y)&&
        T.guards.some(types=>types.includes(v.type)))&&
      Number.isInteger(c.target) && c.target>=-2 && c.target<T.points.length &&
      (c.readyAt===null||Number.isFinite(c.readyAt)) &&
      Array.isArray(c.bag) && c.bag.every(k=>T.events.includes(k)) &&
      (!c.event||T.events.includes(c.event.type)&&Number.isFinite(c.event.end)&&
       (!["rescue","cache"].includes(c.event.type)||Number.isFinite(c.event.x)&&Number.isFinite(c.event.y)&&typeof c.event.color==="string")) &&
      (!c.flash||Number.isFinite(c.flash.at)&&Array.isArray(c.flash.to)&&c.flash.to.every(v=>v&&Number.isFinite(v.x)&&Number.isFinite(v.y))) &&
      (c.readyAt!==null)===(count(c)>=T.signalCount) &&
      [c.nextEvent,c.cooldown,c.people,c.cargo,c.surgeEnd,c.dispatch].every(Number.isFinite) &&
      c.status==="running";
  }
  const count=c=>c.progress.filter(v=>v===1).length;
  const ready=s=>s.city.readyAt!==null&&s.time>=s.city.readyAt;
  const canBoard=s=>ready(s)&&s.time<T.limit&&s.city.status==="running"&&distance(s.player,T.station)<=T.boardingRadius;
  const score=s=>s.city.people*T.evacValue+s.city.cargo*T.lootValue+s.kills*T.killValue+
    (count(s.city)===T.points.length?T.sealBonus:0);
  function board(s) {
    if(!canBoard(s))return false;
    s.city.status="aboard";
    return true;
  }
  function nextSite(s) {
    let best=-1,d=Infinity;
    T.points.forEach((q,i)=>{
      const delta=distance(q,s.player);
      if(s.city.progress[i]<1&&delta<d){d=delta;best=i;}
    });
    return best;
  }
  function target(s) {
    const c=s.city;
    if(c.target===-2&&c.event&&c.event.x!=null)return c.event;
    if(c.target>=0)return T.points[c.target];
    return T.station;
  }
  function preferred(s) {
    if(s.city.final || count(s.city)===T.points.length)return -1;
    return nextSite(s);
  }
  function cycle(s) {
    const c=s.city,options=[];
    c.progress.forEach((v,i)=>{if(v<1)options.push(i);});
    if(c.event&&c.event.x!=null)options.push(-2);
    if(c.readyAt!==null)options.push(-1);
    c.target=options[(options.indexOf(c.target)+1)%options.length];
  }
  function density(s) {
    const c=s.city;
    return (T.density+T.pressure*s.time/60)*(c.event?.type==="rush"?T.emergencySpawn:1)*(c.final?T.alarmSpawn:1);
  }
  function repair(s,i) {
    const c=s.city,q=T.points[i],n=count(c);
    c.people+=q.people;
    if(i===0)SV.Entities.healPlayer(s,s.player.maxHp*T.clinicHeal,false);
    if(i===2)c.cargo+=T.portLoot;
    if(i===3)c.surgeEnd=s.time+T.reactorSurge;
    if(n===T.signalCount){
      // Dispatch an express service during the last call, leaving time to get home.
      c.readyAt=Math.max(s.time,Math.min(s.time+T.trainDelay,T.limit-T.expressWindow));
    }
    if(n===T.points.length&&c.readyAt>s.time)c.readyAt=s.time;
    c.target=n===T.signalCount?-1:preferred(s);
    const bonus=n===T.mutationAt?name(T.cores[c.core])+L(" II"," Ⅱ"):L("+"+q.people+" aboard","救出 "+q.people+" 人");
    toast(name(q)+L(" online · "," 通电 · ")+bonus);
    SV.Effects.levelBurst(q.x,q.y);
    SV.Entities.gainXP(s,Math.ceil(s.xpNext*(i===1?T.armoryXp:1)));
  }
  function startEvent(s) {
    const c=s.city;
    if(!c.bag.length)c.bag=T.events.slice();
    let index=U.randInt(0,c.bag.length-1);
    if(c.dispatch===0) index=U.randInt(0,1);
    if(c.dispatch===1) index=c.bag.indexOf("outage");
    const type=c.bag.splice(index,1)[0];
    const e=c.event={type,end:s.time+(type==="outage"?T.blackout:T.window)};
    c.nextEvent=s.time+T.interval; c.dispatch++;
    if(type==="rescue"||type==="cache"){
      // A nearby point, mirrored away from walls. Never place a task on the player.
      const a=U.rand(0,U.TAU), limit=T.half-100;
      const offset=(v,k)=>v+(Math.abs(v+k)>limit?-k:k);
      e.x=offset(s.player.x,T.eventDistance*Math.cos(a));e.y=offset(s.player.y,T.eventDistance*Math.sin(a));
      Object.assign(e,type==="rescue"?{id:"+",color:"#8dffab",en:"Distress",zh:"求救信号"}:{id:"◆",color:"#ffcc70",en:"Air drop",zh:"空投物资"});
      toast(name(e)+L(" · Change route to track"," · 可切换目标前往"));
    } else if(type==="outage") {
      toast(L("Blackout · Stay in the light","全城断电 · 靠近亮起的信标"));
    } else {
      e.goal=s.kills+T.emergencyKills;
      toast(L("Stampede · Defend the line","兽潮过境 · 击杀拦截"));
    }
  }
  function checkEvent(s) {
    const c=s.city,e=c.event;
    if(!e){
      if(!c.final&&s.time>=c.nextEvent)startEvent(s);
      return;
    }
    if(s.time<e.end){
      const hit=e.type==="rush"?s.kills>=e.goal:e.x!=null&&distance(s.player,e)<T.eventRadius;
      if(!hit)return;
      if(e.type==="rescue")c.people+=T.rescuePeople;
      else c.cargo+=T.eventLoot;
      SV.Effects.levelBurst(s.player.x,s.player.y);
      toast(e.type==="rescue"?L("Rescued "+T.rescuePeople+" passengers","接回 "+T.rescuePeople+" 名幸存者"):L("Cargo +","物资 +")+T.eventLoot);
      SV.Entities.gainXP(s,s.xpNext);
    }
    c.event=null;
    if(c.target===-2)c.target=preferred(s);
  }

  // Consume the first real weapon hit after cooldown. Resolve after the weapon
  // pass so querying the shared grid never invalidates a weapon's hit list.
  function hook(s,e,wid) {
    const c=s.city;
    if(!c.pending&&c.cooldown<=0&&count(c)>0)c.pending={x:e.x,y:e.y,id:e.id,wid};
  }
  // A powered shelter feeds the weapon while the city grid is dark.
  function overdrive(s) {
    const c=s.city;
    return s.time<c.surgeEnd || (c.event?.type==="outage"&&(
      c.readyAt!==null&&distance(s.player,T.station)<=T.boardingRadius ||
      T.points.some((q,i)=>c.progress[i]===1&&distance(s.player,q)<=T.radius)
    ));
  }
  function discharge(s,dt) {
    const c=s.city;
    c.cooldown=Math.max(0,c.cooldown-dt*(overdrive(s)?T.chargeFactor:1));
    if(c.flash && s.time-c.flash.at>.32)c.flash=null;
    if(!c.pending)return;
    const hit=c.pending,m=T.cores[c.core],boost=count(c)>=T.mutationAt;
    c.pending=null;
    c.cooldown=m.cooldown;
    const center=c.core===2?s.player:hit;
    const radius=m.range;
    const dmg=m.damage*Math.min(T.maxGrowth,1+s.level*T.damageGrowth)*(boost?T.boost:1);
    const fx=c.flash={x:center.x,y:center.y,at:s.time,to:[]};
    const near=SV.Spatial.queryCircle(center.x,center.y,radius).filter(e=>
      e.hp>0&&(c.core!==0||e.id!==hit.id)&&distance(e,center)<=radius);
    near.sort((a,b)=>distance(a,center)-distance(b,center));
    for(const e of near.slice(0,m.count)) {
      if(c.core===1&&!e.isBoss){
        const factor=Math.min(1,m.pull/(distance(e,center)||1));
        e.x+=(center.x-e.x)*factor;e.y+=(center.y-e.y)*factor;
      }
      fx.to.push({x:e.x,y:e.y});
      SV.Entities.damageEnemy(s,e,dmg,{wid:hit.wid,nocrit:true,transit:true});
    }
    if(c.core===1){
      let left=m.intercept;
      for(let i=s.eshots.length-1;i>=0&&left>0;i--){
        if(!s.eshots[i].boss&&distance(s.eshots[i],center)<=radius){s.eshots.splice(i,1);left--;}
      }
    }
  }
  function ambush(s,i,n) {
    const c=s.city, types=T.guards[n], q=T.points[i];
    if(!types.length||c.alarms[i]>=2||c.progress[i]<c.alarms[i]*.52)return;
    c.alarms[i]++;
    const start=U.rand(0,U.TAU);
    types.forEach((type,j)=>{
      const a=start+U.TAU*j/(types.length+2);
      c.squads.push({type,at:s.time+T.alertTime,x:q.x+Math.cos(a)*T.guardRadius,y:q.y+Math.sin(a)*T.guardRadius});
    });
  }
  function update(s,dt) {
    const c=s.city;
    if(s.time>=T.limit){c.status="missed";return;}
    if(!c.final&&T.limit-s.time<=T.finalCall){
      c.final=true;
      if(c.readyAt!==null)c.target=-1;
      toast(L("Final call · Return to Central","末班车即将发车 · 返回中央站"));
    }
    if(ready(s)&&!c.arrived){
      c.arrived=true;
      SV.Audio.trainSignal(false);
      toast(L("Train ready at Central","列车已抵达中央站"));
    }
    checkEvent(s);
    while(c.squads.length&&c.squads[0].at<=s.time){
      const unit=c.squads.shift();
      if(distance(unit,s.player)>T.escortGap)SV.Entities.addEnemy(s,unit.type,unit.x,unit.y);
    }
    for(let i=0;i<T.points.length;i++){
      if(c.progress[i]===1||distance(s.player,T.points[i])>T.radius)continue;
      const n=count(c);
      ambush(s,i,n);
      c.progress[i]=Math.min(1,c.progress[i]+dt/T.repair[n]);
      if(c.progress[i]===1)repair(s,i);
    }
  }
  SV.Transit={init,stage,name,count,ready,canBoard,board,score,target,cycle,density,overdrive,hook,discharge,update,valid};
})();
