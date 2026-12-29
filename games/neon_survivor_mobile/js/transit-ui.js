// The train's briefing, route finder and trip manifest share the same live rules.
(function(){
  "use strict";
  const SV=window.SV, T=SV.Config.TRANSIT, R=SV.Transit;
  const L=(en,zh)=>SV.I18n.pick(en,zh);
  const $=id=>document.getElementById(id);
  const set=(id,v)=>{if($(id).textContent!==v)$(id).textContent=v;};
  const touch=()=>document.body.classList.contains("touch");
  function select(index){
    for(const [i,b] of Array.from($("coreOptions").children).entries()){
      b.setAttribute("aria-pressed",String(i===index));
    }
    set("coreNote",[
      L("Hits split into beams, striking up to 3 other targets.","命中折射光束，追击附近最多 3 个其他目标。"),
      L("Pull in nearby enemies and absorb up to 4 ordinary shots.","命中产生黑洞，聚拢小怪并吸走最多 4 枚普通敌弹。"),
      L("On hit, sweep up to 5 enemies around you with blades.","命中卷起环刃，扫过你身边最多 5 名敌人。")
    ][index]);
  }
  function terminal(core,save){
    const ledger=Object.values(SV.Storage.get("cityLedger")||{});
    const people=ledger.reduce((n,v)=>n+v.people,0),runs=ledger.reduce((n,v)=>n+v.runs,0);
    set("railRecord",runs?L(runs+" trips   /   "+people+" rescued","撤离 "+runs+" 趟　/　累计救出 "+people+" 人"):L("Departure in 06:00","距发车 06:00"));
    set("briefing", L("Power two beacons by standing inside their rings. Board at Central within six minutes. Brave ambushes for a full rescue bonus.",
      "在光圈里接通两座信标，六分钟内回中央站登车。后两处有埋伏，救出全城可多得 "+T.sealBonus+" 分。"));
    set("coreLabel",L("Weapon mod · Activate at 1, boost at 3","武器变异　/　首座信标激活，第三座强化"));
    const glyphs=[
      '<path d="M2 16H10L29 5M10 16H30M10 16L29 27"/><circle cx="10" cy="16" r="3"/>',
      '<circle cx="16" cy="16" r="9"/><ellipse cx="16" cy="16" rx="16" ry="5" transform="rotate(-30 16 16)"/>',
      '<path d="M15 13Q8 2 26 3Q16 6 18 13M19 17Q32 16 23 30Q24 21 17 20M12 18Q8 31 1 14Q9 22 13 14"/>'
    ];
    $("coreOptions").innerHTML=T.cores.map((m,i)=>'<button data-act="pickCore" data-core="'+i+'" style="--mod:'+m.color+'"><svg viewBox="0 0 32 32" aria-hidden="true">'+glyphs[i]+'</svg>'+R.name(m)+'</button>').join("");
    select(core);
    $("continueCity").classList.toggle("hidden",!save);
    if(save)set("continueCity",L("Resume ","继续 ")+SV.Util.fmtTime(save.state.time));
    set("chooseCity",save?L("New trip","新行程"):L("Select pilot  ›","选择角色　›"));
    set("boardTrain",L("Board","登车撤离")+(touch()?"":"  E"));
    set("mapCaption",L("Route","切换目标")+(touch()?"":"  Q"));
  }
  function radar(s,q){
    const c=s.city, g=$("cityMap").getContext("2d"), x=v=>144+v*.092, y=v=>112+v*.072;
    g.clearRect(0,0,288,224);
    g.fillStyle="#11223d";g.fillRect(2,2,284,220);
    g.fillStyle="#27405b";
    for(let i=-4;i<=4;i++){
      g.fillRect(x(i*320)-1,0,2,224);
      g.fillRect(0,y(i*320)-1,288,2);
    }
    const px=x(s.player.x),py=y(s.player.y);
    g.setLineDash([6,5]);g.strokeStyle=q.color;g.lineWidth=2;
    g.beginPath();g.moveTo(px,py);g.lineTo(x(q.x),y(q.y));g.stroke();g.setLineDash([]);
    const points=T.points.concat(T.station);
    if(c.event&&c.event.x!=null)points.push(c.event);
    g.textAlign="center";g.textBaseline="middle";g.font="bold 23px sans-serif";
    points.forEach((v,i)=>{
      const tx=x(v.x),ty=y(v.y);
      if(v===q){g.strokeStyle=v.color;g.beginPath();g.arc(tx,ty,18,0,Math.PI*2);g.stroke();}
      g.fillStyle=v.color;g.fillText(c.progress[i]===1?"✓":v.id,tx,ty);
    });
    g.strokeStyle="#091226";g.lineWidth=3;g.fillStyle="#fff";g.beginPath();g.arc(px,py,7,0,Math.PI*2);g.fill();g.stroke();
  }
  const siteEffect=i=>[L("Heal","急救"),L("More XP","额外经验"),L("Cargo","物资"),L("Overdrive","超频")][i];
  function hud(s){
    const c=s.city;
    $("routeHud").classList.toggle("hidden",!c);
    $("hud").classList.toggle("nightRun",!!c);
    if(!c){$("timerText").classList.remove("lastCall");return;}
    const goal=R.target(s),n=R.count(c),e=c.event, now=s.time;
    set("timerText",SV.Util.fmtTime(Math.max(0,Math.ceil(T.limit-now))));
    $("timerText").classList.toggle("lastCall",c.final);
    const boost=R.overdrive(s);
    const train=c.readyAt===null?"":R.ready(s)?L(" · Train ready"," · 已到站"):" · "+Math.ceil(c.readyAt-now)+"s";
    set("stageTag","⚡ "+n+"/"+T.points.length+" · "+L("Saved ","救出 ")+c.people+" · ◆ "+c.cargo+train);
    const mod=T.cores[c.core];
    $("modStatus").hidden=n===0;
    if(n){
      set("modStatus",R.name(mod)+(n>=T.mutationAt?" Ⅱ":"")+(boost?" ×"+T.chargeFactor:""));
      $("modStatus").style.setProperty("--mod",mod.color);
      $("modCharge").style.width=Math.max(0,(1-c.cooldown/mod.cooldown)*100)+"%";
    }
    radar(s,goal);
    const site=T.points.findIndex((v,i)=>c.progress[i]<1&&Math.hypot(v.x-s.player.x,v.y-s.player.y)<=T.radius);
    const available=R.canBoard(s);
    $("boardTrain").classList.toggle("hidden",!available);
    const panel=$("routePanel"), current=site>=0?T.points[site]:goal;
    const dist=Math.round(Math.hypot(goal.x-s.player.x,goal.y-s.player.y)/10);
    let note=n<T.signalCount?L("Stay in the rings to call the train","留在光圈内通电，接通两座就能叫车"):
      R.ready(s)?L("Train ready at Central","列车已抵达中央站"):L("Arrives in ","列车进站 ")+Math.ceil(c.readyAt-now)+" s";
    let title=current.id+"  "+R.name(current);
    if(site>=0)title+=L("  ·  Linking ","  ·  通电 ")+Math.floor(c.progress[site]*100)+"%";
    else if(available&&c.target===-1)title=L("Doors open · ","车门已开 · ")+R.score(s)+L(" pts"," 分");
    else title+="  "+dist+" m"+(c.target>=0?"  ·  "+siteEffect(c.target):"");
    if(c.final&&R.ready(s))note=L("Final call · Return now","即将发车，立即返回中央站");
    else if(c.final&&c.readyAt===null)note=L("Final call · Connect two beacons","即将发车，尽快接通两座信标");
    else if(c.squads.length)note=L("Ambush · Avoid the red rings","伏兵将至 · 留意红圈");
    else if(e){
      const name=e.type==="rush"?L("Stampede ","兽潮 ")+Math.max(0,e.goal-s.kills):
        e.type==="outage"?L("Blackout · Light boosts mods","断电 · 亮处充能加快"):R.name(e);
      note=name+"  "+Math.ceil(e.end-now)+" s";
    }else if(n>=T.signalCount&&!c.final){
      note=n===T.points.length?L("Full rescue +","全区救援 +")+T.sealBonus:
        c.target===-1?L("Change route to save more","切换目标可继续救援"):L("Ambush ahead · Progress saved","前方有埋伏 · 离圈保留进度");
    }
    set("routeHint",title);
    set("routeMessage",note);
    panel.style.setProperty("--target",current.color);
    $("routeMeter").firstElementChild.style.width=(site>=0?c.progress[site]:c.target>=0?c.progress[c.target]:R.ready(s)?1:Math.max(0,1-(c.readyAt-now)/T.trainDelay))*100+"%";
  }
  function results(s,escape){
    $("gameoverScreen").classList.toggle("tripReport",!!s.city);
    $("gameoverScreen").classList.toggle("tripWon",!!escape);
    $("manifest").classList.toggle("hidden",!s.city);
    $("goBest").parentElement.classList.toggle("hidden",!!s.city);
    $("timerText").classList.remove("lastCall");
    if(!s.city)return;
    const c=s.city,won=!!escape;
    set("goTitle",won?L("ON BOARD","成功撤离"):c.status==="missed"?L("TRAIN DEPARTED","错过末班车"):L("LOST IN THE CITY","未能撤离"));
    const ledger=SV.Storage.get("cityLedger")||{};
    const best=ledger[s.difficulty]?.best||0;
    const summary=won?L("Saved ","带回 ")+c.people+L(" people  ·  Cargo "," 人　·　物资 ")+c.cargo:L("No cargo recovered","本次未带回物资");
    const badge=won&&R.count(c)===T.points.length?L("Full rescue +","全区救援 +")+T.sealBonus:"";
    set("manifest",summary+"　"+badge+"　"+L("Score ","积分 ")+(won?R.score(s):0)+L("  /  Best ","  /  最佳 ")+best);
    const record=won&&(!escape.saved||escape.isBest);
    $("goNewBest").style.display=record?"":"none";
    if(record)set("goNewBest",!escape.saved?L("Storage unavailable","成绩未能写入本机"):L("★ NEW HIGH SCORE","★ 新纪录"));
  }
  SV.CityUI={terminal,select,hud,results};
})();
