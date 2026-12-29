(function() {
  'use strict';
  const $=id=>document.getElementById(id), M=Missile, V=MissileView;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const levels=Orbit.levels;
  let world=null, game=null, home=true, paused=false, index=0, state='input', remaining=60000;
  let aiWait=650, bullets=[], preview=null, mode='shoot', pointer=null, fx=[], acc=0;
  let level='normal', volume=.65, showCoords=false, target=null, dragging=null, clock=0;
  const settingsKey='function-missile-settings', progressKey='function-missile-orbit';
  function load(key) {
    try { return JSON.parse(localStorage.getItem(key))||{}; } catch { return {}; }
  }
  function store(key,value) {
    try { localStorage.setItem(key,JSON.stringify(value));return true; } catch {return false;}
  }
  const stored=load(settingsKey), progress=load(progressKey);
  const scores=levels.map((_,i)=>[1,2,3].includes(progress[i])?progress[i]:0);
  const checkpointKey='function-missile-voyage';
  let checkpoint=load(checkpointKey), itinerary, ending=false;
  const setup=['humans','ais','difficulty'];
  document.querySelector('[data-game-version]').textContent='v'+globalThis.GAME_VERSION;
  for(const id of setup) if(stored[id]!==undefined) $(id).value=stored[id];
  $('coords').checked=!!stored.coords;
  $('volume').value=stored.volume??65;
  function save() {
    const s={};
    for(const id of setup) s[id]=$(id).value;
    s.coords=$('coords').checked;
    s.volume=$('volume').value;
    volume=s.volume/100;
    showCoords=s.coords;
    store(settingsKey,s);
  }
  save();

  const sounds=[new Audio('sound/minor_explosion.mp3'),new Audio('sound/explosion.mp3')];
  let audio;
  function tone(hz,end,duration,delay=0) {
    if(!volume||!window.AudioContext) return;
    audio??=new AudioContext();
    if(audio.state==='suspended') audio.resume().catch(()=>{});
    const osc=audio.createOscillator(), gain=audio.createGain(), t=audio.currentTime+delay;
    osc.type='triangle';
    osc.frequency.setValueAtTime(hz,t);
    osc.frequency.exponentialRampToValueAtTime(end,t+duration);
    gain.gain.setValueAtTime(.001,t);
    gain.gain.exponentialRampToValueAtTime(.17*volume,t+.018);
    gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
    osc.connect(gain).connect(audio.destination);osc.start(t);osc.stop(t+duration);
  }
  function effect(type,p,count=0) {
    const fatal=type==='win'||p.hp===0;
    fx.push({x:p.x,y:p.y,age:0,type,fatal});
    if(type==='star') {
      const hz=[0,660,830,990][count];
      tone(hz,hz*1.06,.22);
    } else {
      const a=sounds[fatal?1:0];
      a.volume=volume*(type==='win'?.45:.75);
      if(volume) { a.currentTime=0; a.play().catch(()=>{}); }
      if(type==='win') [523,659,784,1047].forEach((hz,i)=>tone(hz,hz,.47,.14*i+.1));
    }
  }
  function frozen() { return home||paused||!!document.querySelector('dialog[open]'); }
  const rifts=RiftPanel.mount({
    load,store,launch,openMap,
    getGame:()=>game,
    enter:g=>{world=null;game=g;enter();},
    allowed:()=>state==='input'&&!frozen()
  });
  function refreshCourse() {
    itinerary=Voyage.progress(scores,rifts.scores);
  }
  refreshCourse();
  function savePoint() {
    if(Voyage.number(game)!==itinerary.next||game.shot||game.result==='win') return;
    checkpoint=Voyage.checkpoint(game);
    store(checkpointKey,checkpoint);
  }
  function course(id,focus,next=itinerary.next) {
    $(id).replaceChildren(...itinerary.scores.map((n,i)=>{
      const dot=document.createElement('i');
      dot.classList.toggle('done',!!n);
      if(i===next) dot.classList.add('now');
      if(i===focus) dot.classList.add('arrived');
      return dot;
    }));
    $(id).setAttribute('aria-hidden','true');
  }
  function homeUI() {
    const {next,complete,done,stars}=itinerary;
    const same=Voyage.number(game)===next;
    const inProgress=(world||game)&&state!=='over';
    $('continue').hidden=!inProgress||same;
    $('continue').textContent=game?.edit?'继续造关':!game?'继续对局':game.index<0?'继续试飞':'继续挑战';
    $('brief').textContent=complete?'吞星机神已瓦解。曙光号平安抵达！':
      next===0?'机神封锁了航道。让导弹集星破盾。':Voyage.briefings[next];
    $('sortie').textContent=complete?'重返终战':!done&&!same&&checkpoint.stage!==next?'开始护航':'继续护航';
    $('stage').textContent=(complete?'吞星机神':(next+1)+' · '+Voyage.title(next))+' ↗';
    $('distance').textContent='已通过 '+done+' / '+Voyage.total;
    $('stars').textContent='★ '+stars+' / '+Voyage.total*3;
    course('course');
  }
  function campaignResult() {
    const n=Voyage.number(game), next=game.next;
    const title=ending?'曙光号平安到家！':n===Voyage.total-1?'吞星机神已瓦解！':
      n===8&&game.chapterDone?'裂隙入口已打开！':game.chapterDone?game.chapterDone+'已通过':
      n===0?'星光击穿了护盾！':game.rift?'靶机全部击毁！':'护盾击破！';
    $('overlay-title').textContent=title;
    $('dispatch').textContent=ending?'十八段航道重新连通。舷窗里的小猫看见了家里的灯。':
      next===Voyage.total?'全部航道已打通。回到星图，试试收集全部星星。':
      next!==itinerary.next&&!itinerary.complete?'本关成绩已计入航线。回主界面可从「'+Voyage.title(itinerary.next)+'」继续护航。':
      next<n?'曙光号还在等待通行。回到「'+Voyage.title(next)+'」补上未完成的航段。':Voyage.briefings[next];
    const escort=game.patrol?(game.patrol.down?'曙光号击退了巡逻机':'曙光号避开了巡逻机')+' · ':'';
    $('overlay-text').textContent=ending?'本关 '+game.attempts+' 发 · '+game.score+' 星\n全程 '+itinerary.stars+' / '+Voyage.total*3+' 星 · '+(itinerary.stars===Voyage.total*3?'完美护航':'全线通航'):escort+
      (game.rift?'':'一发收集 '+game.score+' 颗星 · ')+'共发射 '+game.attempts+' 次 · 最佳 '+itinerary.scores[n]+' 星';
    $('next').textContent=ending?'返回主界面':next===Voyage.total?'返回星图':
      next===levels.length?'进入裂隙远征 ➜':'下一站 · '+Voyage.title(next)+' ➜';
    course('track',n,next);
  }
  function victory() {
    const n=Voyage.number(game);
    if(n<0) return;
    const first=itinerary.next, firstWin=!itinerary.scores[n];
    refreshCourse();
    // Free selection can complete a chapter on any of its three missions.
    const chapter=Math.floor(n/3);
    if(firstWin&&itinerary.scores.slice(chapter*3,chapter*3+3).every(Boolean)) {
      game.chapterDone=Voyage.chapters[chapter];
    }
    // A free selection can be played in order without jumping back to the tutorial.
    game.next=n===first||n===Voyage.total-1?itinerary.next:n+1;
    game.ending=itinerary.complete&&(first<Voyage.total||n===Voyage.total-1);
    if(n===first) {
      checkpoint={};store(checkpointKey,checkpoint);
    }
  }
  function showGame() {
    const rift=!!game?.rift,edit=!!game?.edit;
    $('app').className=home?'home':edit?'edit':rift?'rift':game?'orbit':'duel';
    $('home').hidden=!home;
    for(const id of ['controls','roster','banner']) $(id).hidden=home||!!game;
    $('mission').hidden=home||!game;
    $('flight').hidden=home||!game||rift;
    $('rift-controls').hidden=home||!rift||edit;
    $('forge').hidden=home||!edit;
    $('menu').hidden=home;
    $('pause').hidden=home||edit||state==='over';
    $('pause').textContent=paused?'继续':'暂停';
    $('continue').hidden=true;
    if(home) homeUI();
    else if(game&&!edit&&game.index>=0) {
      const n=Voyage.number(game);
      $('status').textContent='护航 · '+Voyage.chapters[Math.floor(n/3)];
    } else $('status').textContent=edit?'关卡工坊':rift?'工坊试飞':'本地对战';
    ending=!home&&!paused&&state==='over'&&!!game?.ending;
    $('overlay').classList.toggle('ending',ending);
    if(state==='over'&&game) $('mission').hidden=$('flight').hidden=$('rift-controls').hidden=true;
    if(ending) $('status').textContent='护航完成';
    $('board').setAttribute('aria-label',edit?'关卡工坊，选择物件后点击格点放置':game?'拖动青色圆点调整弹道':'函数导弹坐标战场');
    $('overlay').hidden=home||(!paused&&state!=='over');
    if(!$('overlay').hidden) {
      const winner=world?.players.find(p=>p.hp>0);
      $('overlay-title').textContent=paused?'已暂停':game?'试飞成功！':winner?winner.name+' 获胜':'对局结束';
      $('milestone').hidden=paused||Voyage.number(game)<0;
      $('dispatch').textContent='';
      $('medals').hidden=paused||!game;
      if(!$('medals').hidden) {
        $('medals').replaceChildren(...[1,2,3].map(i=>{
          const star=document.createElement('span');
          star.className=game.score>=i?'won':'';
          star.textContent='★';
          return star;
        }));
        $('medals').setAttribute('aria-label','获得 '+game.score+' 颗星');
      }
      $('overlay-text').textContent=!paused&&game?'共发射 '+game.attempts+' 次':'';
      $('resume').hidden=!paused;
      $('restart').hidden=paused||!!game;
      $('retry').hidden=$('next').hidden=paused||!game;
      $('next').textContent='回到工坊';
      if(!$('milestone').hidden) campaignResult();
    }
    if(game) flightUI();
  }
  function toMenu() {
    savePoint();rifts.endPoint(game,true);home=true;dragging=null;showGame();
  }
  function pause() {
    if(home||state==='over'||game?.edit) return;
    rifts.endPoint(game,true);
    paused=!paused;dragging=null;showGame();
  }
  function enter() {
    home=paused=false;state='input';dragging=pointer=target=null;
    fx=[];mode='shoot';acc=0;showGame();
  }

  // Local battle
  function message(text,error=false) {
    $('message').textContent=text;
    $('message').classList.toggle('error',error);
  }
  function current() { return world?.players[index]; }
  // Only trace the simple polynomial created by tapping a player. Use the
  // actual bullet's collision steps, but never carve the real cover or hit anyone.
  function sightline() {
    if(!target.name) return '点对手瞄准，调弧度绕障';
    const shot=M.bullet(preview,current(),Math.sign(target.x-current().x));
    const scene={players:[{...target}],obstacles:world.obstacles.map(o=>({...o,holes:o.holes.slice()}))};
    while(shot.alive&&!shot.hits.size&&shot.steps<700) M.advance(shot,scene,undefined,p=>{preview.block=p;});
    preview.locked=shot.hits.size>0;
    if(preview.locked) return '预计命中 '+target.name+' · 可发射';
    return preview.block?'掩体挡住，调弧度绕开':'弹道越界，调小弧度';
  }
  function updatePreview() {
    preview=null;
    if(!world||state!=='input'||current().ai) return;
    try {
      preview=M.parse($('formula').value,current());
      message(target?sightline():preview.display());
    } catch(e) {message(e.message,true);}
  }
  function clearAim() {
    target=null;
    $('bend-label').hidden=true;$('bend').disabled=false;
    $('bend').value=0;
    $('samples').hidden=false;
  }
  function aim() {
    if(!target||frozen()||state!=='input') return;
    const p=current();
    // The additional term vanishes at both ends and raises the midpoint by bend.
    const n=v=>Number(v.toFixed(8));
    const slope=n((target.y-p.y)/(target.x-p.x));
    const k=n(-4*Number($('bend').value)/(target.x-p.x)**2);
    $('formula').value=slope+'*x'+(k===0?'':' + ('+k+')*(x-('+n(p.x)+'))*(x-('+n(target.x)+'))');
    $('bend-label').hidden=false;$('samples').hidden=true;
    updatePreview();
  }
  function roster() {
    $('roster').replaceChildren(...world.players.map((p,i)=>{
      const el=document.createElement('span');
      el.className='player'+(i===index?' active':'')+(p.hp<=0?' dead':'');
      el.style.setProperty('--player',p.color);
      el.textContent=p.name+' '+'●'.repeat(p.hp)+'○'.repeat(3-p.hp);
      return el;
    }));
  }
  function begin() {
    state='input';mode='shoot';remaining=60000;aiWait=650;preview=null;
    bullets=[];pointer=null;acc=0;clearAim();
    $('formula').value='';$('mode').textContent='移动';
    const p=current();
    $('turn').textContent=p.name+' 的回合';
    $('formula').disabled=$('fire').disabled=$('examples').disabled=p.ai;
    $('mode').disabled=p.ai||p.moved;
    message(p.ai?'AI 正在选择弹道…':p.moved?'本回合必须射击':'命中扣 1 点生命，最后存活者获胜');
    roster();
    if(!p.ai&&!home&&!matchMedia('(pointer:coarse)').matches) $('formula').focus();
  }
  function next() {
    if(!world) return;
    if(world.players.filter(p=>p.hp>0).length<=1) {
      state='over';preview=null;roster();showGame();return;
    }
    do {index=(index+1)%world.players.length;} while(current().hp<=0);
    begin();
  }
  function shoot(raw) {
    if(!world||frozen()||state!=='input') return;
    try {
      const curve=M.parse(raw,current());
      current().moved=false;preview=curve;clearAim();
      bullets=[M.bullet(curve,current(),1),M.bullet(curve,current(),-1)];
      state='firing';
      $('banner').textContent=current().name+'　'+curve.display();
      $('formula').disabled=$('fire').disabled=$('mode').disabled=$('examples').disabled=true;
      message('导弹飞行中');
      if(!current().ai) tone(180,780,.3);
    } catch(e) { message(e.message,true); }
  }
  function move(p) {
    if(!M.valid(world,p,current())||current().moved) return;
    Object.assign(current(),p,{moved:true});
    $('banner').textContent=current().name+' 已移动';
    next();
  }
  function start() {
    const h=Number($('humans').value),a=Number($('ais').value);
    if(!Number.isInteger(h)||!Number.isInteger(a)||h<0||a<0||h+a<2||h+a>8) {
      $('setup-error').textContent='真人与 AI 总数须为 2–8 人';return;
    }
    $('duel-dialog').close();
    save();level=$('difficulty').value;
    world=M.spawn(h,a);game=null;index=0;
    $('setup-error').textContent=$('banner').textContent='';
    enter();begin();
  }
  function toggleMode() {
    if(frozen()||!world||state!=='input'||current().ai||current().moved) return;
    mode=mode==='shoot'?'move':'shoot';
    $('mode').textContent=mode==='move'?'取消移动':'移动';
    $('formula').disabled=$('fire').disabled=$('examples').disabled=$('bend').disabled=mode==='move';
    message(mode==='move'?'点击战场中的合法位置，移动后结束回合':'输入函数后发射');
    if(mode==='shoot'&&$('formula').value) updatePreview();
  }
  function battleFrame(dt) {
    if(state==='input') {
      const p=current();
      if(p.ai) {
        aiWait-=dt;
        if(aiWait<=0) {
          const action=M.choose(world,p,level);
          action.type==='move'?move(action.point):shoot(action.raw);
        }
      } else {
        remaining-=dt;
        if(remaining<=0) {
          try {M.parse($('formula').value,p);shoot($('formula').value);}
          catch {next();}
        }
      }
    } else if(state==='firing') {
      acc+=dt;
      while(acc>=1000/60&&state==='firing') {
        acc-=1000/60;
        for(let i=0;i<2;i++) for(const b of bullets) M.advance(b,world,p=>{effect('hit',p);roster();},p=>effect('rock',p));
        if(bullets.every(b=>!b.alive)) next();
      }
    }
    const time=state==='input'&&!current().ai?Math.ceil(remaining/1000)+' 秒':'';
    if($('timer').textContent!==time) $('timer').textContent=time;
  }

  // Single-player orbit
  function stars(n) {return '★'.repeat(n)+'☆'.repeat(3-n);}
  function openMap(remote=itinerary.next>=levels.length) {
    const {next,done,stars:sum}=itinerary;
    const start=remote?levels.length:0;
    $('map-progress').textContent=done+' / '+Voyage.total+' 关 · ★ '+sum;
    course('map-course');
    $('orbit-tab').setAttribute('aria-pressed',String(!remote));
    $('expedition').setAttribute('aria-pressed',String(remote));
    $('map-tip').textContent=remote?'清除金色靶机，摧毁吞星机神。可直接挑战任意一关。':'一发集够星星，击穿终点的护盾。过关后开启下一段。';
    $('map').hidden=remote;$('routes').hidden=!remote;
    const pane=$(remote?'routes':'map');
    const missions=remote?Rift.missions:levels;
    pane.replaceChildren(...missions.map((m,i)=>{
      const n=i+start;
      const b=document.createElement('button'),rating=document.createElement('b');
      b.disabled=!remote&&i>0&&!scores[i-1]&&!scores[i];
      b.textContent=(n+1)+' '+m.name;
      if(next===n) b.setAttribute('aria-current','step');
      rating.textContent=b.disabled?'未解锁':stars(itinerary.scores[n]);
      b.append(rating);
      b.onclick=()=>{$('map-dialog').close();travel(n);};
      return b;
    }));
    if(!$('map-dialog').open) $('map-dialog').showModal();
  }
  function travel(n) {
    if(n===itinerary.next&&Voyage.number(game)===n) {
      home=paused=false;showGame();return;
    }
    savePoint();
    const resume=n===itinerary.next?checkpoint:null;
    if(n>=levels.length) rifts.start(n-levels.length,resume);
    else startLevel(n,resume);
  }
  function startLevel(i,resume) {
    world=null;game=Orbit.create(i);
    if(!Voyage.restore(game,resume)) Orbit.plan(game);
    $('mission-no').textContent=(i+1)+' / '+Voyage.total;
    $('mission-name').textContent=game.level.name;
    $('handles').replaceChildren(...game.handles.map((y,i)=>{
      const label=document.createElement('label'), slider=document.createElement('input');
      label.textContent=game.handles.length===1?'高度':(i+1)+' 号';
      slider.type='range';slider.min=-10;slider.max=10;slider.step=.1;slider.value=y;
      slider.oninput=()=>adjust(i,Number(slider.value));
      slider.onfocus=()=>{game.selected=i;};
      label.append(slider);
      return label;
    }));
    enter();
  }
  function flightUI() {
    if(game.rift) return rifts.render(game,state==='input'&&!frozen());
    const {plan,level,result,shot}=game;
    const patrolling=game.patrol&&!game.patrol.down;
    const unknown=plan.crossing.length&&!game.guide&&!shot&&result!=='win';
    $('objective').textContent='一发至少 '+level.required+' 星，'+(patrolling?'避开紫色巡逻机':'击穿右侧护盾');
    const ready=state==='input'&&!frozen();
    $('launch').disabled=!ready;
    $('orbit-guide').hidden=game.index===0;
    $('orbit-guide').disabled=!ready;
    $('orbit-guide').setAttribute('aria-pressed',String(!!game.guide));
    $('orbit-guide').textContent=game.guide?'收起提示':'航线提示';
    $('reset').disabled=state!=='input'||frozen();
    $('handles').querySelectorAll('input').forEach((slider,i)=>{
      slider.value=game.handles[i];slider.disabled=!ready;
    });
    const n=shot?shot.stars:plan.pickups.length;
    const clear=!plan.blocked&&n>=level.required;
    $('launch').classList.toggle('on-target',!!(ready&&clear&&!patrolling));
    $('mission-stars').textContent=unknown?'★'.repeat(plan.forecast.size)+'?'.repeat(3-plan.forecast.size):stars(n);
    $('launch').textContent=shot?'飞行中':plan.crossing.length?'护航发射':clear?'破盾发射 ↗':plan.blocked&&plan.blocked!=='edge'?'炸开陨石':'试射 ↗';
    let hint;
    if(shot) hint=patrolling&&n>=2?'曙光号已充满电 · '+n+' 星':clear?'集星达标，护盾解除':'飞行中 · 已收集 '+n+' 颗星';
    else if(result==='win') hint='航道安全，曙光号通过！';
    else if(game.index===0&&!clear) {
      const dir=game.handles[0]<level.solution[0]?'上':'下';
      const cause=result?(game.rockHit?'陨石已碎':'没收集到星')+'，':plan.blocked?'陨石挡路，':'';
      hint=cause+'向'+dir+'拖青点到虚圈，让橙线穿过星星';
    }
    else if(game.guide&&game.handles.some((y,i)=>Math.abs(y-level.solution[i])>.25)) {
      const i=game.handles.findIndex((y,i)=>Math.abs(y-level.solution[i])>.25);
      hint='把'+(game.handles.length>1?(i+1)+' 号':'')+'青点向'+(game.handles[i]<level.solution[i]?'上':'下')+'拖到虚圈，描出三星航线';
    }
    else if(result&&game.rockHit) {
      let next=clear?'沿原路再发射就能破盾':'调整青点再集星';
      if(plan.blocked==='edge')next='调平弯道，避免越界';
      else if(game.index===1&&!clear&&game.handles[0]>level.solution[0])
        next=plan.blocked?'向下拖青点绕行，也可继续炸':'向下拖青点，穿过星星';
      else if(plan.blocked)next='可以再炸一颗或绕行';
      else if(patrolling&&clear)next='看准巡逻机再发射';
      hint='陨石已碎，'+next;
    }
    else if(result) hint=result;
    else if(plan.blocked==='edge') hint='弹道越界，调低弯曲幅度';
    else if(plan.crossing.length) hint=game.guide?'看虚影，等「可穿过」时发射':plan.blocked?'巡逻机后还有陨石，炸碎它或绕行':'预报到紫线为止。先集两星给曙光号充电';
    else if(plan.blocked) hint='前方有陨石，炸碎它或绕过去';
    else if(clear) hint='预计收集 '+n+' 星，发射即可破盾';
    else hint=(game.handles.length>1?'分别拖动青点':'上下拖动青点')+'，还差 '+(level.required-n)+' 颗星';
    $('flight-hint').textContent=hint;
  }
  function adjust(i,y) {
    if(!game||frozen()||state!=='input'||!Number.isFinite(y)) return;
    game.selected=i;game.result=null;
    game.handles[i]=Math.round(Math.min(10,Math.max(-10,y))*10)/10;
    Orbit.plan(game);
    flightUI();
  }
  function launch() {
    if(!game||game.edit||frozen()||state!=='input') return;
    savePoint();dragging=null;rifts.endPoint(game);state='firing';
    if(game.rift) Rift.launch(game);
    else Orbit.launch(game);
    tone(120,910,.42);
    flightUI();
  }
  function riftFrame(dt) {
    if(game.edit) return;
    if(state==='firing') {
      Rift.tick(game,dt/1000,e=>{
        if(e.type==='target') rifts.updateCount(game);
        if(e.type==='target'||e.type==='rock'||e.type==='shield') effect(e.type,e);
        else if(e.type==='warp') {tone(400,1400,.18);tone(1100,420,.2,.09);}
        else if(e.type==='bounce') tone(620,860,.17);
        else if(e.type==='split') tone(420,810,.16);
      });
      if(!game.shot) {
        const win=game.result==='win';
        state=win?'celebrate':'input';
        if(win) {
          rifts.win(game);victory();
          effect('win',game.mission.boss?{x:16,y:0}:game.plan.events.find(e=>e.type==='target'));
          acc=0;
        } else if(game.result==='phase') {
          tone(190,480,.35);tone(370,740,.37,.12);
          if(game.phase===2) effect('hit',{x:16,y:0});
        }
        if(!win) savePoint();
        flightUI();
      }
    }
  }
  function flightFrame(dt) {
    if(game.rift&&state!=='celebrate') return riftFrame(dt);
    if(state==='input') Orbit.advance(game,dt/1000);
    else if(state==='firing') {
      const before=game.shot.stars;
      Orbit.tick(game,dt/1000,effect);
      if(!game.shot) {
        const win=game.result==='win';
        state=win?'celebrate':'input';
        if(win) {
          scores[game.index]=Math.max(scores[game.index],game.score);
          store(progressKey,scores);victory();acc=0;
        } else {
          game.rockHit=!!game.plan.blocked?.broken;
          Orbit.plan(game);savePoint();
        }
        flightUI();
      } else if(game.shot.stars!==before) flightUI();
    } else if(state==='celebrate') {
      acc+=dt;
      game.crossing=acc/930;
      if(acc>(reduce.matches||game.index<0?700:960)) {state='over';showGame();}
    }
  }

  window.addEventListener('pagehide',savePoint);
  $('duel-open').onclick=()=>{$('setup-error').textContent='';$('duel-dialog').showModal();};
  $('setup').onsubmit=e=>{e.preventDefault();start();};
  $('restart').onclick=start;
  $('continue').onclick=()=>{home=paused=false;showGame();};
  $('menu').onclick=toMenu;
  $('pause').onclick=$('resume').onclick=pause;
  $('formula').oninput=()=>{clearAim();updatePreview();};
  $('fire').onclick=()=>shoot($('formula').value);
  $('mode').onclick=toggleMode;
  $('bend').oninput=aim;
  $('examples').onchange=()=>{
    if($('examples').value) {
      clearAim();$('formula').value=$('examples').value;
      updatePreview();$('formula').focus();$('examples').value='';
    }
  };
  $('settings').onclick=()=>{dragging=null;$('settings-dialog').showModal();};
  const chapters=[...document.querySelectorAll('[data-help]')];
  $('help').onclick=()=>{
    dragging=null;
    const topic=home?'orbit':$('app').className;
    const reader=$('help-dialog').querySelector('.reading');
    reader.replaceChildren(...chapters);
    reader.prepend(chapters.find(node=>node.dataset.help===topic));
    reader.scrollTop=0;
    $('help-dialog').showModal();
  };
  document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
  for(const id of [...setup,'coords','volume']) $(id).addEventListener('change',save);
  $('campaign').onclick=()=>travel(Math.min(Voyage.total-1,itinerary.next));
  $('levels').onclick=()=>openMap();
  $('orbit-tab').onclick=()=>openMap(false);
  $('expedition').onclick=()=>openMap(true);
  $('orbit-guide').onclick=()=>{game.guide=!game.guide;flightUI();};
  $('launch').onclick=launch;
  $('reset').onclick=$('retry').onclick=$('rift-reset').onclick=()=>{
    if(game.rift) rifts.start(game.index);
    else startLevel(game.index);
    savePoint();
  };
  $('next').onclick=()=>{
    if(game.index===-1) return rifts.openEditor();
    if(ending) return toMenu();
    if(game.next===Voyage.total) {toMenu();openMap();}
    else travel(game.next);
  };

  function position(e) {
    const r=$('board').getBoundingClientRect();
    return (game?Space:V).from(e.clientX-r.left,e.clientY-r.top);
  }
  $('board').onpointermove=e=>{
    if(frozen()||state!=='input') return;
    if(game?.rift) rifts.pointMove(game,position(e),e.pointerId);
    else if(game) {
      if(dragging===e.pointerId) adjust(game.selected,position(e).y);
    } else if(mode==='move') {
      pointer=position(e);
      pointer.valid=M.valid(world,pointer,current());
    }
  };
  $('board').onpointerdown=e=>{
    if(frozen()||state!=='input'||!e.isPrimary||e.button!==0&&!(game?.edit&&e.button===2)) return;
    const p=position(e);
    if(game?.rift) {
      $('board').setPointerCapture(e.pointerId);
      rifts.pointDown(game,p,e.button,e.pointerId);
    } else if(game) {
      const anchors=game.plan.anchors;
      const nearest=anchors.reduce((a,b)=>Math.abs(a.x-p.x)<Math.abs(b.x-p.x)?a:b);
      dragging=e.pointerId;
      $('board').setPointerCapture(dragging);
      adjust(anchors.indexOf(nearest),p.y);
    } else if(!current().ai) {
      if(mode==='move') {
        if(M.valid(world,p,current())) move(p);
        else message('此处不能移动，须在边界内、避开掩体并远离玩家',true);
      } else if(Math.abs(p.x)<=24&&Math.abs(p.y)<=15) {
        const enemy=world.players.find(q=>q!==current()&&q.hp>0&&Math.hypot(q.x-p.x,q.y-p.y)<.85);
        const aimPoint=enemy||p;
        if(Math.abs(aimPoint.x-current().x)<.001) {
          message('请在发射点左侧或右侧选择目标',true);return;
        }
        target=aimPoint;aim();
      }
    }
  };
  $('board').onpointerup=e=>{if(game?.drag?.pointerId===e.pointerId) rifts.endPoint(game);};
  $('board').onlostpointercapture=()=>{dragging=null;rifts.endPoint(game,true);};
  $('board').onpointerleave=()=>{if(game?.edit&&!game.drag) game.cursor=null;};
  $('board').oncontextmenu=e=>{if(game?.edit) e.preventDefault();};
  document.addEventListener('keydown',e=>{
    if(document.querySelector('dialog[open]')||home) return;
    const typing=/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
    if(e.key==='Escape') {e.preventDefault();toMenu();return;}
    if(typing&&e.target===$('formula')) {
      if(e.key==='Enter') {e.preventDefault();$('fire').click();}
      return;
    }
    const key=e.key.toLowerCase();
    if(key==='p') {e.preventDefault();pause();return;}
    if(paused) return;
    if(key==='r'&&state==='over') {game?$('retry').click():start();return;}
    if(game?.edit) return;
    if(game&&state==='input') {
      if(key===' '&&!e.target.closest('button,select')) {e.preventDefault();launch();}
      if(typing||!key.startsWith('arrow')) return;
      e.preventDefault();
      const n=game.handles.length;
      if(key==='arrowleft'||key==='arrowright') {
        game.selected=(game.selected+(key==='arrowleft'?-1:1)+n)%n;
        flightUI();
      } else {
        const y=game.handles[game.selected]+(key==='arrowup'?.3:-.3);
        if(game.rift) rifts.adjust(game,game.selected,y);
        else adjust(game.selected,y);
      }
    }
  });

  let last=performance.now();
  function frame(now) {
    const dt=Math.min(100,now-last);last=now;
    if(!frozen()) {
      clock+=dt;
      fx=fx.filter(f=>(f.age+=dt)<650);
      if(game) flightFrame(dt); else battleFrame(dt);
    }
    if(home||ending) Space.menu(reduce.matches?0:now,itinerary,ending);
    else if(game?.rift) RiftView.draw(game,reduce.matches?0:clock,fx);
    else if(game) Space.draw(game,reduce.matches?0:clock,fx);
    else V.draw(world,preview,bullets,showCoords,mode==='move'?pointer:null,fx,target,current(),reduce.matches?0:clock);
    requestAnimationFrame(frame);
  }
  showGame();requestAnimationFrame(frame);
  window.MissileApp={
    get world(){return world;}, get state(){return state;}, get remaining(){return remaining;},
    get home(){return home;}, get paused(){return paused;}, get current(){return current();},
    get game(){return game;},start,shoot,next,toMenu,pause,move
  };
})();
