(function () {
  'use strict';
  const $=id=>document.getElementById(id);
  const E=EcoWorld,{W,H,FPS,DAY,climate,named,kinds,coats}=E;
  const main=$('ecology'),map=$('eco-map'),menu=$('eco-menu'),view=EcoView.view(map);
  const notes=LifeGarden.notes;
  const ui={selected:0,hover:0,pointer:null,follow:false,tool:'look'};
  const choices={
    plot:{plant:'移栽叶子',cut:'取样到苗床'},
    release:{rabbit:'放野兔',fox:'放狐狸'},
    terrain:{forest:'林地',pond:'湖水',rock:'石坡',meadow:'草甸'},
    disaster:{fire:'点燃山火',meteor:'陨石撞击'}
  };
  const hints={cut:'点一处草丛，带走周围 11 × 7 格内的茂草。',plant:'点草地种下叶子。黄圈里的野兔正有胃口。',look:'点一只动物，看看它的家族。拖动可平移。',sow:'在草地上点按或拖动播种',
    rabbit:'点草地放一只野兔，至少两只才有机会繁衍。',fox:'点草地放一只狐狸，它饿了就会出发狩猎。',
    shower:'点按或拖动，滋润土地、扑灭山火。',fire:'点一处草地引发山火，草木会被烧毁。',meteor:'点选陨石落点，撞击会夺走生命并留下湖泊。'};
  const cause={'寿终':'寿终','捕食':'被捕食','饥饿':'饥饿离世','山火':'遇上山火','陨石':'陨石撞击','失去栖地':'失去栖地'};
  const behaviors={wander:'散步',forage:'找嫩草',court:'寻找伴侣',flee:'逃跑',hunt:'追猎',eat:'进食',sleep:'打盹',idle:'休息'};
  const rates=[1,2,5,10], pointers=new Map();
  let w, paused=false, rate=0, frame, mark=0, savedAt=0, hudAt=0, lag=0, saved='',saveBlocked=false;
  let panel='', nextWorld=null, dirty=true, messageTimer, action=null, pinch=null;
  const active=()=>!main.hidden;
  const running=()=>active() && !paused && !menu.open && !document.hidden;
  const find=id=>w.animals.find(a=>a.id===id)||w.dead.find(a=>a.id===id);
  const label=a=>named(a)+' #'+a.id;
  const hue=a=>coats[a.kind][a.coat][0];
  function hint(text,duration=3300) {
    clearTimeout(messageTimer);
    $('eco-message').textContent=text;$('eco-message').hidden=!text;
    if (text) messageTimer=setTimeout(()=>$('eco-message').hidden=true,duration);
  }
  function button(name,callback) {
    const b=document.createElement('button');b.textContent=name;b.onclick=callback;return b;
  }
  function save(force=false) {
    if (!w || saveBlocked && !force) return;
    savedAt=performance.now();
    try {
      EcoSave.store(w);saveBlocked=false;
      saved='已保存第 '+(Math.floor(w.tick/DAY)+1)+' 日 · 本浏览器每 8 秒自动保存';
    } catch {
      saved='浏览器无法保存。请导出世界文件，以便下次继续。';
      if (!menu.open && !saveBlocked) hint(saved,6000);
      saveBlocked=true;
    }
    $('eco-storage').textContent=saved;
  }
  function resetWorld(world) {
    w=world;paused=false;rate=0;lag=0;
    closePanel();tool('look',false);
    view.invalidate();view.resize();view.reset();
    updateTime();updateHUD();dirty=true;
  }
  // The meadow beneath the board is the player's own world. In the
  // background it is a still image: no time, random state or saves advance.
  let origin='garden', parked=null, visited=false;
  function backdrop(){
    $('surround').append(map);map.tabIndex=-1;
    view.resize();view.reset();view.render(w,{});
  }
  function enter(points,animal){
    const from=document.body.dataset.scene;
    const resume=from==='home'&&parked;
    if(!resume)origin=from;
    if(from==='garden')LifeGarden.leave();
    else if(from==='lab'){LifeApp.leave();$('app').hidden=true;}
    visited=true;
    document.body.dataset.scene='river';
    $('eco-bar').prepend(document.querySelector('.brand'));
    main.hidden=false;$('eco-scene').prepend(map);map.tabIndex=0;
    // The garden can change while the river is parked. A lab cutting,
    // however, comes from the worker and must survive a trip to the cover.
    if(!resume||origin!=='lab'){
      ui.pattern=points;
      ui.source=origin==='lab'?'苗床':LifeGarden.progress.name;
    }
    if(resume){
      parked=null;view.resize();view.restore(resume);
      if(ui.tool==='plant'&&!ui.pattern.length)tool('look',false);
      const picker=$('eco-picker');
      if(!picker.hidden&&picker.dataset.name==='plot')showChoices('plot');
      hint(saveBlocked?saved:ui.tool==='look'?'':hints[ui.tool]);updateTime();updateHUD();
      savedAt=mark=performance.now();frame=requestAnimationFrame(loop);
      return;
    }
    parked=null;
    $('eco-exit').hidden=origin==='home';
    $('eco-exit').title=origin==='lab'?'返回苗床':'返回花圃';
    $('eco-exit').setAttribute('aria-label',$('eco-exit').title);
    $('eco-exit').lastElementChild.textContent=origin==='lab'?'回苗床':'回花圃';
    view.resize();view.reset();updateTime();updateHUD();dirty=true;
    notes(392,494,659);
    const carry=!animal && points.length && (origin==='lab'||origin==='garden'&&LifeGarden.canPlant);
    tool(carry?'plant':'look',false);
    const text=origin==='home'?(w.animals.length?'点一只动物，跟着它看看河湾。':'先播种，让草地长起来，再放生野兔。'):carry?'点草地种下 '+points.length+' 片叶。黄圈里的野兔正有胃口。':
      points.length?'点一只兔子观察。选「移栽」能种下花圃里的叶子。':'中心没有活叶。选「移栽」取样，或点兔子观察。';
    if(animal)select(animal.id);
    if(!animal||saveBlocked)hint(saveBlocked?saved:text,5500);
    savedAt=mark=performance.now();
    frame=requestAnimationFrame(loop);
  }
  function nearby(e) {
    if(e.target!==$('meadow'))return null;
    const p=here(e),[x,y]=view.pos(p.x,p.y);
    return spot(x,y);
  }
  $('meadow').onpointermove=e=>{$('meadow').style.cursor=nearby(e)?'pointer':'';};
  $('meadow').onclick=e=>{
    const a=nearby(e);
    if(a)enter(LifeGarden.pattern(),a);
  };
  $('eco-open').onclick=()=>{
    if(document.body.dataset.scene==='lab') LifeApp.cut(enter);
    else enter(LifeGarden.pattern());
  };
  function exit(sample,home=false){
    save();cancelAnimationFrame(frame);clearTimeout(messageTimer);pointers.clear();
    action=pinch=null;ui.hover=0;ui.pointer=null;main.hidden=true;
    $('bar').prepend($('go-home'));
    if(home){
      // Keep the active inspector and zoom for a direct return. The board
      // background has its own framing and never advances the world clock.
      parked=view.snapshot();
      backdrop();return;
    }
    closePanel();backdrop();
    if(Array.isArray(sample))LifeApp.extend(sample,'河湾取样');
    else if(origin==='lab')LifeApp.showLab();
    else LifeGarden.open();
  }
  $('eco-exit').onclick=()=>exit();
  window.LifeRiver={
    open(){enter(LifeGarden.pattern());},
    leave(){exit(null,true);},
    get visited(){return visited;}
  };
  window.addEventListener('pagehide',()=>{if (active()) save();});
  document.addEventListener('visibilitychange',()=>{
    if (!active()) return;
    if (document.hidden) save();
    mark=performance.now();lag=0;
  });

  // The menu pauses the current world while users inspect or replace a save.
  function confirm(world,question) {
    nextWorld=world;
    $('eco-confirm').querySelector('p').textContent=question+' 将替换当前世界和自动存档。可先导出备份。';
    $('eco-confirm').hidden=false;
  }
  function silence() {$('eco-sound').textContent=LifeGarden.sound?'声音开':'声音关';}
  $('eco-world').onclick=()=>{
    if (!saveBlocked) save();
    $('eco-storage').textContent=saved;
    $('eco-confirm').hidden=true;nextWorld=null;
    silence();menu.showModal();menu.scrollTop=0;
  };
  $('eco-sound').onclick=()=>{document.querySelector('#home .sound').click();silence();};
  $('eco-return').onclick=()=>menu.close();
  menu.onclose=()=>{nextWorld=null;mark=performance.now();dirty=true;};
  $('eco-save').onclick=()=>saveBlocked?confirm(w,'确认手动保存？'):save();
  $('eco-empty').onclick=()=>confirm(E.create(true,Date.now()),'从空白草甸开始？');
  $('eco-sample').onclick=()=>confirm(E.create(),'回到最初的河湾？');
  $('eco-cancel').onclick=()=>{nextWorld=null;$('eco-confirm').hidden=true;};
  $('eco-accept').onclick=()=>{
    if (!nextWorld) return;
    const replacing=nextWorld!==w;
    if (replacing) resetWorld(nextWorld);
    save(true);menu.close();
    if (saveBlocked) {hint(saved,6000);return;}
    if (replacing && !w.animals.length) tool('sow');
    else hint(replacing?'世界已载入。':saved);
  };
  $('eco-download').onclick=()=>{
    const file=new Blob([JSON.stringify(w)],{type:'application/json'});
    const url=URL.createObjectURL(file), a=document.createElement('a');
    a.href=url;a.download='微观生态-第'+(1+Math.floor(w.tick/DAY))+'日.json';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  };
  $('eco-upload').onclick=()=>$('eco-file').click();
  $('eco-file').onchange=async()=>{
    const file=$('eco-file').files[0];if(!file)return;
    $('eco-cancel').click();
    try {
      if(file.size>EcoSave.limit) throw Error('文件过大');
      const world=EcoSave.read(await file.text());
      if(menu.open) confirm(world,'载入第 '+(1+Math.floor(world.tick/DAY))+' 日的世界？');
    } catch {$('eco-storage').textContent='导入失败，世界文件无效。当前世界和存档均未更改。';}
    $('eco-file').value='';
  };

  function updateTime() {
    $('eco-pause').textContent=paused?'继续':'暂停';$('eco-speed').textContent=rates[rate]+'×';
    $('eco-pause').setAttribute('aria-pressed',String(paused));dirty=true;
  }
  $('eco-pause').onclick=()=>{paused=!paused;mark=performance.now();updateTime();};
  $('eco-speed').onclick=()=>{rate=(rate+1)%rates.length;updateTime();};
  // Keep the same single line above the tools. Once a visitor arrives, its
  // name becomes a shortcut to the live family tree, even after a reload.
  function updateStory() {
    const b=$('eco-sprouts'), plot=w.plot;
    const growing=w.patch?'第 '+Math.floor((w.tick-w.patch.planted)/(2*FPS))+' / 12 代':'';
    const guest=plot && find(plot.guest);
    const remembered=find(w.favorite);
    const focus=(!growing && remembered) || guest || remembered;
    b.hidden=(!focus&&!plot&&!growing) || ui.tool!=='look' || !!panel || !$('eco-picker').hidden;
    if(b.hidden)return;
    const parts=[];
    if(growing)parts.push(growing);
    if(plot && (growing||!remembered||remembered===guest))parts.push(plot.source+' · '+plot.tiles.length+' 格');
    if(focus) {
      const family=plot?.guest===focus.id && plot.child;
      const story=focus.died!==undefined?'的足迹':family?'有了小兔':focus===guest&&w.tick-plot.first<DAY/3?'来吃草了':'在'+behaviors[focus.state];
      parts.push(named(focus)+story+' ›');
    } else if(plot)parts.push(plot.meals?'吃草 '+plot.meals+' 次':!w.animals.some(a=>!a.kind)?'可以放野兔':'等小兔来');
    b.disabled=!focus;
    b.textContent=parts.join(' · ');
    b.onclick=focus?()=>select(focus.id):null;
  }
  function updateHUD() {
    const c=climate(w);
    const day='第 '+(1+Math.floor(c.day))+' 日';
    const sky=c.rain?(c.temp<4?'雪':'雨'):c.sun<.16?'夜':'晴';
    updateStory();
    $('eco-clock').textContent=E.seasons[c.season]+' · '+day+'  '+sky+' '+Math.round(c.temp)+'°';
    const fox=w.animals.reduce((n,a)=>n+a.kind,0);
    $('eco-g').textContent=w.grass.reduce((n,g)=>n+Number(g>.1),0);
    $('eco-r').textContent=w.animals.length-fox;
    $('eco-f').textContent=fox;
    if (panel==='inspect') inspect();
    if (panel==='records') records();
    if (panel==='weather') {
      $('eco-now').textContent='当前 '+c.temp.toFixed(1)+' °C · 光照 '+Math.round(c.sun*100)+'%';
      $('eco-temp-value').textContent=w.temperature+' °C';
      $('eco-rain-value').textContent=w.rainfall+'%';
    }
  }
  function loop(time) {
    if (!active()) return;
    frame=requestAnimationFrame(loop);
    if (time-mark<30&&!dirty) return;
    const elapsed=Math.max(0,Math.min(time-mark,300));mark=time;
    if(running()) {
      lag+=elapsed*rates[rate]*FPS/1000;
      const planted=w.patch?.planted;
      const guest=w.plot?.guest;
      while(lag>=1) {
        if(w.events.some(e=>e.type==='fire' && (w.tick+1-e.tick)%4===0)) view.invalidate();
        E.step(w);lag--;
      }
      if(w.plot?.guest && !guest && ui.tool==='look'&&!panel&&!saveBlocked){
        notes(659,784,988);hint('');save();
      } else if(planted!==undefined&&!w.patch&&ui.tool==='look'&&!panel&&!saveBlocked){
        hint(w.tick-planted>=DAY?'长过十二代了。试试「移栽」里的「取样到苗床」。':'新芽停下了。留下的草还能喂兔子。',4200);
      }
    }
    if(time-savedAt>8000 && !saveBlocked && !menu.open && !document.hidden) save();
    if (time-hudAt>300 || dirty) {updateHUD();hudAt=time;}
    if (running() || dirty) view.render(w,ui,lag);
    dirty=false;
  }
  new ResizeObserver(()=>{
    view.resize();
    if(active())dirty=true;
    else {view.reset();view.render(w,{});}
  }).observe(map);
  EcoView.portrait($('eco-rabbit'),{id:1,kind:0,coat:0});
  EcoView.portrait($('eco-fox'),{id:2,kind:1,coat:0});

  // The inspector remains live. All family links point at IDs, not recycled slots.
  function openPanel(mode,title) {
    panel=mode;
    $('eco-panel-head').querySelector('h2').textContent=title;
    for(const name of ['inspect','weather','records']) $('eco-'+name).hidden=mode!==name;
    $('eco-panel').hidden=false;$('eco-scroll').scrollTop=0;dirty=true;
  }
  function closePanel() {
    if (ui.follow) view.reset();
    panel='';ui.selected=ui.hover=0;ui.follow=false;
    $('eco-panel').hidden=true;dirty=true;
  }
  $('eco-close').onclick=closePanel;
  let kinKey='';
  function inspect() {
    const a=find(ui.selected);
    if (!a) {closePanel();hint('这只动物的记录已归档。');return;}
    const alive=a.died===undefined;
    if (!alive) ui.follow=false;
    $('eco-name').textContent=label(a);
    $('eco-action').textContent=hue(a)+kinds[a.kind]+' · '+(alive?behaviors[a.state]:cause[a.cause]);
    $('eco-follow').hidden=!alive;
    $('eco-follow').textContent=ui.follow?'停止跟随':'跟随它';
    $('eco-age').textContent='年龄 '+(((a.died??w.tick)-a.born)/DAY).toFixed(1)+' 天';
    $('eco-energy').hidden=!alive;$('eco-energy').value=a.energy||0;
    $('eco-food').textContent=alive?'体力 '+Math.ceil(a.energy)+'%':(1+Math.floor(a.died/DAY))+' 日离世';
    const memory=$('eco-memory'), plot=w.plot;
    memory.hidden=a.id!==plot?.guest && a.id!==plot?.child;
    if(a.id===plot?.guest) {
      memory.textContent='第 '+(1+Math.floor(plot.first/DAY))+' 日，'+named(a)+'最先来尝「'+plot.source+'」的新草。野兔在这 '+plot.tiles.length+' 格地上吃了 '+plot.meals+' 次草。'+
        (plot.child?'后来它有了小兔「'+named({id:plot.child})+'」。':'');
    } else if(a.id===plot?.child) {
      memory.textContent='它的亲代「'+named({id:plot.guest})+'」曾在你的「'+plot.source+'」草地吃草。';
    }
    $('eco-remember').textContent=w.favorite===a.id?'不再标记':'记住它';
    $('eco-remember').setAttribute('aria-pressed',String(w.favorite===a.id));
    const key=a.id+':'+w.births+':'+w.dead.at(-1)?.id+':'+a.meals;
    if (key===kinKey) return;
    kinKey=key;
    EcoView.portrait($('eco-face'),a);
    const traits=[['毛色',hue(a)+(a.mutant?' · 新生变色':'')],['成年体型',Math.round(a.size*100)+'%'],
      ['奔跑速度',a.speed.toFixed(2)+' 格 / 秒'],['自然寿命',a.life.toFixed(1)+' 天'],['适温',a.comfort.toFixed(1)+' °C'],
      [a.kind?'捕猎成功':'吃草',a.meals+' 次']];
    $('eco-genes').replaceChildren(...traits.map(([k,v])=>{
      const row=document.createElement('div'),title=document.createElement('span'),value=document.createElement('b');
      title.textContent=k;value.textContent=v;row.append(title,value);return row;
    }));
    $('eco-generation').textContent=named({id:a.family})+'家 · 第 '+a.generation+' 代';
    const list=$('eco-kin');list.replaceChildren();
    if (alive && (a.parent || a.young)) {
      const note=document.createElement('small');note.textContent='浅蓝圈标出附近的双亲和子女。';list.append(note);
    }
    function group(name,ids) {
      const label=document.createElement('span');label.textContent=name;list.append(label);
      for(const id of ids) {
        const b=find(id),past=b?.died!==undefined;
        const item=button(named({id})+' #'+id+(past?' †':!b?' · 已归档':''),()=>select(id));
        item.disabled=!b;item.classList.toggle('past',past);list.append(item);
      }
    }
    group(a.parent?'双亲':'这一支家族从它开始。',a.parent?[a.parent,a.mate]:[]);
    const children=[...w.animals,...w.dead].filter(b=>b.parent===a.id||b.mate===a.id);
    group('子女 '+a.young+' 只'+(children.length<a.young?' · 较早记录已归档':''),children.map(b=>b.id));
  }
  function select(id) {
    const a=find(id);if (!a) return;
    tool('look',false);ui.selected=id;ui.follow=a.died===undefined;
    if(ui.follow) view.zoom(Math.max(1.8,view.cam.z));
    openPanel('inspect','动物手记');kinKey='';inspect();
  }
  $('eco-remember').onclick=()=>{
    if(w.favorite===ui.selected)delete w.favorite;
    else w.favorite=ui.selected;
    dirty=true;inspect();save();
  };
  $('eco-follow').onclick=()=>{
    ui.follow=!ui.follow;
    if(ui.follow)view.zoom(Math.max(1.8,view.cam.z));
    dirty=true;
  };
  function chart() {
    const c=$('eco-chart'),g=c.getContext('2d'), data=w.history;
    g.clearRect(0,0,c.width,c.height);
    g.font='26px "PingFang SC",sans-serif';g.textAlign='left';g.lineWidth=4;
    for(let k=1;k<=3;k++) {
      const tint=['','#3e853d','#7765ac','#bd582f'][k], y=72*(k-1);
      const top=Math.max(1,...data.map(d=>d[k]));
      g.fillStyle=tint;g.strokeStyle=tint;
      g.fillText(['','草丛','野兔','狐狸'][k],17,y+39);
      g.fillText(String(data.at(-1)[k]),17,y+68);
      g.beginPath();
      data.forEach((d,i)=>{
        const x=112+464*i/Math.max(1,data.length-1),yy=y+72-52*d[k]/top;
        g.lineTo(x,yy);
      });
      g.stroke();
      if(data.length===1) {g.beginPath();g.arc(112,y+72-52*data[0][k]/top,4,0,Math.PI*2);g.fill();}
      g.fillStyle='#d4cb9f';g.fillRect(110,y+76,466,1);
    }
    g.fillStyle='#3f5643';g.font='24px "PingFang SC",sans-serif';
    g.fillText('第 '+(1+Math.floor(data[0][0]/DAY))+' 日',102,266);
    g.textAlign='right';g.fillText('第 '+(1+Math.floor(w.tick/DAY))+' 日',580,266);
  }
  let censusKey='';
  function records() {
    const key=w.next+':'+w.dead.at(-1)?.id+':'+w.history.at(-1)[0];
    if (censusKey===key) return;
    censusKey=key;chart();
    $('eco-total').textContent='已迎来 '+w.births+' 只幼崽，现有 '+w.animals.length+' 只动物。每天采样四次，曲线按各自峰值显示。';
    $('eco-coats').replaceChildren(...kinds.map((name,k)=>{
      const line=document.createElement('div');line.textContent=name;
      for (const [i,[title,hue]] of coats[k].entries()) {
        const count=w.animals.filter(a=>a.kind===k && a.coat===i).length;
        if (!count) continue;
        const label=document.createElement('span'),swatch=document.createElement('i');
        swatch.style.backgroundColor=hue;label.title=title+' · '+count+' 只';
        label.append(swatch,String(count));line.append(label);
      }
      return line;
    }));
    const families=new Map();
    for(const a of w.animals) {
      if (!families.has(a.family)) families.set(a.family,[]);
      families.get(a.family).push(a);
    }
    const list=[...families.values()].sort((a,b)=>b.length-a.length);
    $('eco-families').replaceChildren(...list.map(clan=>{
      const a=clan.reduce((a,b)=>a.generation>b.generation?a:b);
      return button(named({id:a.family})+'家 · '+kinds[a.kind]+' '+clan.length+' 只 · 第 '+a.generation+' 代',()=>select(a.id));
    }));
    $('eco-log').replaceChildren(...w.log.map(item=>{
      const b=button('第 '+(1+Math.floor(item.tick/DAY))+' 日 · '+item.text,()=>select(item.id));
      b.disabled=!item.id||!find(item.id);return b;
    }));
  }
  function clanTab(show) {
    $('eco-clans').setAttribute('aria-pressed',String(show));
    $('eco-stories').setAttribute('aria-pressed',String(!show));
    $('eco-families').hidden=!show;$('eco-log').hidden=show;
  }
  $('eco-clans').onclick=()=>clanTab(true);
  $('eco-stories').onclick=()=>clanTab(false);
  $('eco-pop').onclick=$('eco-family').onclick=()=>{
    if(panel==='records') {closePanel();return;}
    tool('look',false);openPanel('records','种群与家族');
    clanTab(true);censusKey='';records();
  };
  function weather() {
    tool('look',false);openPanel('weather','气候');
    $('eco-temp').value=w.temperature;$('eco-rain').value=w.rainfall;
    updateHUD();
  }
  $('eco-temp').oninput=()=>{w.temperature=Number($('eco-temp').value);dirty=true;};
  $('eco-rain').oninput=()=>{w.rainfall=Number($('eco-rain').value);dirty=true;};
  document.querySelectorAll('[data-weather]').forEach(b=>b.onclick=()=>{
    [w.temperature,w.rainfall]=b.dataset.weather.split(',').map(Number);
    weather();notes(494,659);
  });

  function tool(id,show=true) {
    closePanel();
    ui.tool=id;ui.pointer=null;
    $('eco-picker').hidden=true;
    document.querySelectorAll('#eco-dock button').forEach(b=>{
      if (b.dataset.pick) {
        const group=b.dataset.pick;
        const chosen={plant:'移栽',cut:'取样',rabbit:'野兔',fox:'狐狸',shower:'降雨',fire:'山火',meteor:'陨石',...choices.terrain};
        const titles={plot:'移栽',release:'放生',terrain:'地形',climate:'气候',disaster:'天灾'};
        const selected=id==='shower'?group==='climate':Object.hasOwn(choices[group]||{},id);
        b.lastChild.textContent=selected?chosen[id]:titles[group];
        b.setAttribute('aria-label',titles[group]+(selected?' · '+chosen[id]:''));
      }
      b.classList.toggle('active',b.dataset.tool===id || Object.hasOwn(choices[b.dataset.pick]||{},id) ||
        id==='shower'&&b.dataset.pick==='climate');
    });
    map.style.cursor=id==='look'?'grab':'crosshair';
    if(show)hint(hints[id]||'按住拖动绘制'+choices.terrain[id]+'。');
    else hint('');
  }
  main.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>tool(b.dataset.tool));
  main.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{
    const name=b.dataset.pick;
    if(name==='climate') {weather();return;}
    const p=$('eco-picker');
    if (p.dataset.name===name && !p.hidden) {p.hidden=true;return;}
    tool('look',false);
    showChoices(name);
  });
  function showChoices(name){
    const p=$('eco-picker');
    p.hidden=false;p.dataset.name=name;
    p.replaceChildren(...Object.entries(choices[name]).map(([id,title])=>{
      const option=button(id==='plant'?title+' · '+ui.pattern.length+' 片':title,()=>tool(id));
      option.disabled=id==='plant'&&!ui.pattern.length;
      return option;
    }));
  }
  function change(x,y,drag=false) {
    const toolName=ui.tool;
    if(toolName==='cut'){
      const sample=E.cut(w,x,y);
      if(sample.length)exit(sample);
      else hint('这里没有茂草。选叶子多的地方。');
      return;
    }
    if(toolName==='plant'){
      const source=ui.source;
      const added=E.plant(w,ui.pattern,x,y,source);
      if(!added){hint('这里栽不下。试试平坦的草地。');return;}
      dirty=true;tool('look',false);
      hint('从「'+source+'」种下 '+added+' 片。'+(paused?'点「继续」看它们发芽。':'看看哪只兔子先来吃草。'),1800);
      notes(440,587,784);save();return;
    }
    const result=E.intervene(w,toolName,x,y);
    if(!result) {
      if(!drag) hint(w.animals.length>=E.MAX && ['rabbit','fox'].includes(toolName)?
        '动物已经住满了这片河湾。':'这里不能放置，试试附近的草地。');
      return;
    }
    dirty=true;censusKey='';
    if(toolName in choices.terrain || toolName==='meteor')view.invalidate();
    if(['fire','meteor'].includes(toolName)) {
      tool('look',false);hint(w.log[0].text);notes(185,123);
    } else if(typeof result==='object') {
      hint('欢迎 '+hue(result)+kinds[result.kind]+'「'+named(result)+'」',1900);
      notes(result.kind?330:523,659);
    } else if (!drag) notes(440);
  }
  function spot(x,y) {
    let closest=null,min=Math.max(1.25,14/view.scale)**2;
    for(const a of w.animals) {
      const offset=.66*a.size;
      const d=(x-a.x+(view.rotated?offset:0))**2+(y-a.y+(view.rotated?0:offset))**2;
      if(d<min) {closest=a;min=d;}
    }
    return closest;
  }
  function observe(x,y) {
    const a=spot(x,y);
    if(a) {select(a.id);notes(659);return;}
    if(panel) {closePanel();return;}
    const i=E.index(x,y);
    const habitat=E.grounds[w.terrain[i]];
    hint([E.ROCK,E.WATER].includes(w.terrain[i])?habitat+' · 不能通行':
      habitat+' · 土壤湿度 '+Math.round(w.moisture[i]*100)+'% · 草量 '+Math.round(w.grass[i]*100)+'%');
  }

  function here(e) {
    const r=map.getBoundingClientRect();
    return {x:e.clientX-r.left,y:e.clientY-r.top};
  }
  function inBounds(x,y){return x>=0&&y>=0&&x<W&&y<H;}
  function pinchInfo() {
    const [a,b]=[...pointers.values()];
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)};
  }
  map.onpointerdown=e=>{
    if (e.button>1) return;
    map.setPointerCapture(e.pointerId);$('eco-picker').hidden=true;
    const p=here(e);pointers.set(e.pointerId,p);
    if (pointers.size>=2) {action=null;pinch=pinchInfo();return;}
    const brush=['sow','shower',...Object.keys(choices.terrain)].includes(ui.tool);
    action={start:p,last:p,drag:false,brush:brush&&e.button!==1,pan:e.button===1,cell:-1};
  };
  map.onpointermove=e=>{
    const p=here(e), [x,y]=view.pos(p.x,p.y);
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId,p);
    if(pinch && pointers.size>=2) {
      const next=pinchInfo();
      ui.follow=false;view.pan(next.x-pinch.x,next.y-pinch.y);
      view.zoom(view.cam.z*next.d/Math.max(1,pinch.d),next.x,next.y);pinch=next;dirty=true;return;
    }
    ui.pointer=inBounds(x,y)?[x,y]:null;dirty=true;
    if (!action) {
      ui.hover=ui.tool==='look'?spot(x,y)?.id||0:0;
      if (ui.tool==='look') map.style.cursor=ui.hover?'pointer':'grab';
      return;
    }
    if (Math.hypot(p.x-action.start.x,p.y-action.start.y)>4) action.drag=true;
    if (!action.drag) return;
    if (action.brush) {
      if(inBounds(x,y) && action.cell!==E.index(x,y)) {change(x,y,true);action.cell=E.index(x,y);}
    } else {
      ui.follow=false;view.pan(p.x-action.last.x,p.y-action.last.y);
    }
    action.last=p;
  };
  map.onpointerup=e=>{
    pointers.delete(e.pointerId);pinch=null;
    const a=action;action=null;
    if (e.pointerType==='touch') ui.pointer=null;
    if (a && !a.drag && !a.pan) {
      const [x,y]=view.pos(a.start.x,a.start.y);
      if(inBounds(x,y)) ui.tool==='look'?observe(x,y):change(x,y);
    }
  };
  map.onpointercancel=e=>{pointers.delete(e.pointerId);action=null;pinch=null;};
  map.onpointerleave=()=>{ui.hover=0;ui.pointer=null;dirty=true;};
  map.oncontextmenu=e=>{e.preventDefault();tool('look',false);};
  map.addEventListener('wheel',e=>{
    e.preventDefault();ui.follow=false;const p=here(e);view.zoom(view.cam.z*(e.deltaY<0?1.17:.855),p.x,p.y);dirty=true;
  },{passive:false});
  $('eco-plus').onclick=()=>{view.zoom(view.cam.z*1.25);dirty=true;};
  $('eco-minus').onclick=()=>{view.zoom(view.cam.z*.8);dirty=true;};
  $('eco-fit').onclick=()=>{ui.follow=false;view.zoom(1);dirty=true;};
  document.addEventListener('keydown',e=>{
    if(!active() || menu.open || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key==='Escape') {
      if(panel)closePanel();
      else if(ui.tool!=='look'||!$('eco-picker').hidden)tool('look',false);
      else if(origin==='home')$('go-home').click();
      else exit();
    }
    if (e.target.tagName==='INPUT') return;
    if (e.key===' ') {e.preventDefault();if(!e.repeat)$('eco-pause').click();}
    if (e.key==='+' || e.key==='=') $('eco-plus').click();
    if (e.key==='-') $('eco-minus').click();
    if (e.key.startsWith('Arrow')) {
      e.preventDefault();ui.follow=false;
      view.pan((Number(e.key==='ArrowLeft')-Number(e.key==='ArrowRight'))*45,
        (Number(e.key==='ArrowUp')-Number(e.key==='ArrowDown'))*45);dirty=true;
    }
  });
  try {w=EcoSave.load();}
  catch {
    saved='未能读取存档，已暂时关闭自动保存。请导出新世界或手动确认替换。';
    saveBlocked=true;
  }
  visited=!!w;
  w??=E.create();
  backdrop();
})();
