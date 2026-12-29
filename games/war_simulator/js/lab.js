// Battle experiments, formation tools and local persistence. No network dependencies.
(function(){
  const $=id=>document.getElementById(id), C=W.Config.CONST, T=W.Config.UNIT_TYPES;
  const scenarios={
    legion:{desc:'双方各二十人。红军突骑绕阵，蓝军长戟护住弩炮。',red:[['shielder',5],['lancer',5],['standard',1],['archer',5],['mage',3],['priest',1]],blue:[['pikeman',6],['hammerer',3],['standard',1],['frost_mage',3],['ballista',3],['archer',4]]},
    balanced:{desc:'双方同等编制，步兵掩护远程。',red:[['roman_swordsman',8],['archer',4],['priest',1]],blue:[['roman_swordsman',8],['archer',4],['priest',1]]},
    swarm:{desc:'三名巨人对二十八名部落勇士。',red:[['giant',3]],blue:[['tribesman',28]]},
    arrows:{desc:'盾墙掩护狂战士突破箭雨。正面防御与侧翼突击的实验。',red:[['shielder',7],['berserker',5]],blue:[['archer',14],['spartan_spearman',4]]},
    arcane:{desc:'法师、牧师和重甲的协同战。密集阵型也可能成为火球的靶子。',red:[['heavy_knight',4],['mage',4],['priest',2]],blue:[['giant',2],['mounted_archer',7],['priest',2]]}
  };
  let history=[], elapsed=0, scores={red:0,blue:0}, mode='classic', initial={red:1,blue:1}, hudAt=0;
  const defaultStorm={delay:10,radius:650,speed:5};
  const storm=()=>W.Campaign?.current?.storm||defaultStorm;
  const controlTarget=()=>W.Campaign?.current?.controlTarget??30;
  const modes={classic:'击败全部敌军；180 秒后按剩余生命比例结算。',control:'独占中央据点持续得分，先到 30 分获胜；歼灭敌军也可获胜。',storm:'10 秒后安全圈收缩，圈外持续受伤。迫使远程部队进入近战！'};
  function snap(){return W.Game.state.units.map(u=>({typeId:u.typeId,team:u.team,x:u.pos.x,y:u.pos.y}));}
  function remember(){history.push({units:snap(),map:W.Terrain.current,orders:W.Orders?.plan});if(history.length>30)history.shift();}
  function editable(){if(W.Game.state.phase==='setup')return true;W.UI.flash('先重置战场，再调整布阵');return false;}
  function restore(data){W.Game.clearAll();for(const u of data)if(!W.Campaign?.active||u.team==='red')W.Game.createUnit(u.typeId,u.team,u.x,u.y);W.Game.recomputeCosts();W.UI.updatePhaseUI();}
  function preset(){if(!editable()||W.Campaign?.active)return;remember();const sc=scenarios[$('scenario').value];W.Game.clearAll();W.Orders?.set($('scenario').value==='legion'?{red:'flank',blue:'ambush'}:null);for(const team of ['red','blue']){let col=0;for(const [id,n] of sc[team]){for(let i=0;i<n;i++){const rows=Math.min(n,7);const p=W.Terrain.freeSpot(id,team,(team==='red'?-1:1)*(170+col*65+Math.floor(i/7)*48),(i%7-(rows-1)/2)*48);if(p)W.Game.createUnit(id,team,p.x,p.y);}col+=Math.ceil(n/7);}}W.Game.recomputeCosts();W.UI.updatePhaseUI();$('scenarioDesc').textContent=sc.desc;W.Renderer.fit();}
  function formationOffsets(point){const cfg=T[W.Game.state.input.selectedTypeId];if(!cfg)return [];const spacing=cfg.radius*2+12,kind=$('formation').value;
    let offsets=[[0,0]];
    if(kind==='line')offsets=Array.from({length:5},(_,i)=>[0,(i-2)*spacing]);
    if(kind==='wedge')offsets=[[0,0],[-1,-1],[-1,1],[-2,-2],[-2,0],[-2,2]].map(([x,y])=>[x*spacing*(point.x<0?1:-1),y*spacing]);
    if(kind==='cluster')offsets=Array.from({length:9},(_,i)=>[(Math.floor(i/3)-1)*spacing,(i%3-1)*spacing]);
    return offsets;
  }
  function place(point){const s=W.Game.state;if(s.input.erase){const u=W.UI.pickUnitAt(point);if(u){W.Game.removeUnit(u);W.Game.recomputeCosts();}return;}
    const id=s.input.selectedTypeId;if(!id)return;const cfg=T[id],offsets=formationOffsets(point);
    for(const [dx,dy] of offsets){let x=point.x+dx,y=point.y+dy;if(s.input.gridSnap){x=Math.round(x/C.GRID_SIZE)*C.GRID_SIZE;y=Math.round(y/C.GRID_SIZE)*C.GRID_SIZE;}
      if(!W.Terrain.passable({x,y},cfg.radius)||Math.abs(x)>C.BOUND_X-cfg.radius||Math.abs(y)>C.BOUND_Y-cfg.radius||s.units.length>=C.MAX_UNITS)continue;
      if((x<0)!==(point.x<0))continue;
      if(s.units.some(u=>Math.hypot(u.pos.x-x,u.pos.y-y)<u.radius+cfg.radius+2))continue;
      if(W.Campaign&&!W.Campaign.allow(id,x<0?'red':'blue'))break;
      W.Game.createUnit(id,x<0?'red':'blue',x,y);
    }W.Game.recomputeCosts();
  }
  function begin(){elapsed=0;scores={red:0,blue:0};mode=$('battleMode').value;initial={red:0,blue:0};for(const u of W.Game.state.units)initial[u.team]+=u.maxHp;}
  function finish(winner){
    const s=W.Game.state;
    if(s.winner)return;
    s.winner=winner;W.Pilot?.release();W.UI.clearFlash();W.UI.showBanner(winner);
    const alive=s.units.filter(u=>u.alive);
    const red=alive.filter(u=>u.team==='red').length,blue=alive.length-red;
    const time=elapsed.toFixed(1)+' 秒';
    const timed=elapsed>=180;
    const control=mode==='control'&&(timed||scores.red>=controlTarget()||scores.blue>=controlTarget());
    const cause=control?(timed?'限时积分':'据点积分')+' '+Math.floor(scores.red)+' : '+Math.floor(scores.blue):
      timed?'限时结束，按剩余生命比例结算':winner==='draw'?'双方同时阵亡':winner==='red'?'蓝军已全灭':'红军已全灭';
    $('bannerSub').textContent= cause+' · '+time+' · 红军剩 '+red+' 人，蓝军剩 '+blue+' 人';
    $('btnRematch').textContent='再战一局';$('btnChangeSide').hidden=true;
    if(W.Campaign)W.Campaign.result(winner,cause);
    if(W.Siege?.active){
      W.Siege.report();
      const played=s.lastPilotTeam;
      const result=winner==='red'?'红军攻城获胜':'蓝军守城获胜';
      $('bannerTitle').textContent=result+(played?' · '+(played===winner?'你赢了':'你输了'):'');
      const reason=winner==='red'?'主堡被摧毁':red?'守住主堡 120 秒':'攻城部队全灭';
      const side=played?'最后附身'+(played==='red'?'红军':'蓝军')+' · ':'';
      $('bannerSub').textContent=side+reason+' · '+time+' · '+W.Siege.objective();
    }
    W.Review?.finish(elapsed,scores);W.Sound?.finish(winner);
    ($('btnNextLevel').hidden?$('btnRematch'):$('btnNextLevel')).focus?.({preventScroll:true});
  }
  function radius(time=elapsed){const field=storm();return Math.max(85,field.radius-Math.max(0,time-field.delay)*field.speed);}
  function step(dt){const s=W.Game.state;elapsed+=dt;
    if(mode==='control'){
      const count={red:0,blue:0},target=controlTarget();
      for(const u of s.units)if(u.alive&&Math.hypot(u.pos.x,u.pos.y)<115)count[u.team]++;
      if(!!count.red!==!!count.blue){
        const team=count.red?'red':'blue';
        scores[team]+=dt;
        if(scores[team]>=target-1e-8){scores[team]=target;finish(team);}
      }
    }
    if(mode==='storm'&&elapsed>storm().delay){const r=radius();for(const u of s.units)if(u.alive&&Math.hypot(u.pos.x,u.pos.y)>r){u.hp=Math.max(0,u.hp-dt*(5+u.maxHp*.025));if(u.hp===0)W.Physics.kill(u);}}
    if(!s.winner)W.Review?.record(elapsed,scores);
    if(elapsed>=180&&!s.winner){const hp={red:0,blue:0};for(const u of s.units)if(u.alive)hp[u.team]+=u.hp;const diff=mode==='control'?scores.red-scores.blue:hp.red/initial.red-hp.blue/initial.blue;finish(Math.abs(diff)<.001?'draw':diff>0?'red':'blue');}
  }
  function steer(u){
    if(mode!=='control'&&!(mode==='storm'&&W.Campaign?.active))return;
    const d=Math.hypot(u.pos.x,u.pos.y);
    if(d<(mode==='control'?88:radius()))return;
    u.thrustX=-u.pos.x/d*u.moveSpeed*C.THRUST_SCALE;
    u.thrustY=-u.pos.y/d*u.moveSpeed*C.THRUST_SCALE;
  }
  function draw(ctx,replay){const tally=replay?.scores||scores;const s=W.Game.state, m=s.phase==='setup'?$('battleMode').value:mode;
    ctx.save();if(m==='control'){const leader=s.phase==='setup'||tally.red===tally.blue?'#ffe8a7':tally.red>tally.blue?'#e93b32':'#316fe7';ctx.fillStyle=leader+'18';ctx.strokeStyle=leader;ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,115,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.setLineDash([5,8]);ctx.beginPath();ctx.arc(0,0,125,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#283731';ctx.font='bold 15px sans-serif';ctx.textAlign='center';ctx.fillText('争夺据点 / '+controlTarget(),0,-140);}
    if(m==='storm'){const r=radius(s.phase==='setup'?0:replay?.time);ctx.fillStyle='#b676ce22';ctx.beginPath();ctx.rect(-C.BOUND_X,-C.BOUND_Y,2*C.BOUND_X,2*C.BOUND_Y);ctx.arc(0,0,r,0,Math.PI*2,true);ctx.fill('evenodd');ctx.strokeStyle='#c6a1da';ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke();}ctx.restore();
  }
  function caption(s,ready){
    if(s.winner||W.Review?.current)return '';
    if(s.input.panMode)return '拖动平移，再点「移动镜头」退出';
    if(s.phase==='battle')return W.Siege?.active?W.Siege.caption():'点士兵查看战况 · 可随时附身红蓝双方';
    if(s.input.inspect)return '点士兵查看，按住拖动调整站位';
    if(s.input.erase)return '点士兵删除，点兵种继续布阵';
    if(W.Campaign?.active)return '你指挥红军，可调整左侧阵容';
    if(!ready)return '点空地放兵，拖动可连续部署';
    return '可直接开战，也可调整阵容和军令';
  }
  function hud(force=false){
    const now=performance.now();if(!force&&now-hudAt<100)return;hudAt=now;
    const replay=W.Review?.current,s=W.Game.state,setup=s.phase==='setup',siege=W.Siege?.active;
    const hp={red:0,blue:0},count={red:0,blue:0};
    for(const u of replay?.units||s.units)if(u.alive){count[u.team]++;hp[u.team]+=u.hp;}
    for(const team of ['red','blue']){
      const cost=team==='red'&&W.Campaign?.active?s.redCost+'/'+W.Campaign.levels[W.Campaign.index].budget:s[team+'Cost'];
      const life=setup?(count[team]?100:0):Math.min(100,100*hp[team]/(initial[team]||1));
      $(team+'Count').textContent=count[team]+(setup?'':'人');
      $(team+'Budget').textContent=setup?cost+' 金':'生命 '+Math.ceil(life)+'%';
      $(team+'Strength').style.width=life+'%';
    }
    const tally=replay?.scores||scores,m=setup?$('battleMode').value:mode;
    const t=replay?.time??elapsed,clock=siege&&(!s.winner||replay)?Math.max(0,Math.ceil(120-t-1e-6)):Math.floor(t);
    const ready=count.red&&count.blue;
    $('btnStart').disabled=!setup||!ready;
    $('fieldCaption').textContent=caption(s,ready);
    const action=!count.red&&!count.blue?'左右各放兵':!count.red?'左侧放红军':!count.blue?'右侧放蓝军':'双方就绪';
    $('battleTime').textContent=setup?action:String(Math.floor(clock/60)).padStart(2,'0')+':'+String(clock%60).padStart(2,'0');
    $('phaseLabel').textContent=replay?'战况回放':W.Pilot?.picking?'选择士兵':s.winner?'战斗用时':
      setup?W.Campaign?.active?'你指挥红军':'准备部署':s.paused?'已暂停':siege?'攻城倒计时':W.Pilot?.unit?'附身中':'交战中';
    $('objectiveLabel').textContent=siege?(setup?'红攻蓝守 · 120 秒':W.Siege.objective(replay,W.Pilot?.unit?.team)):
      m==='control'?(setup?'累计独占据点 '+controlTarget()+' 秒':`据点 ${Math.floor(tally.red)} : ${Math.floor(tally.blue)} / ${controlTarget()}`):
      m==='storm'?(setup?storm().delay+' 秒后缩圈':t<storm().delay?Math.ceil(storm().delay-t)+' 秒后缩圈':'圈外持续受伤'):'歼灭全部敌军';
    const id=s.input.selectedTypeId;if(id&&$('unitDetail').dataset.unit!==id){$('unitDetail').dataset.unit=id;const [skill,cooldown,hint]=W.Combat.skill({typeId:id});
      $('unitDetail').innerHTML='<strong>'+T[id].name+'</strong><p>'+T[id].desc+'</p><p>生命 '+T[id].hp+' · 攻击 '+T[id].attack+' · 造价 '+T[id].cost+'</p><strong>附身 · '+skill+'</strong><p>'+hint+'。冷却 '+cooldown+' 秒。</p>';}
    for(const id of ['scenario','btnScenario','battleMode','formation','btnUndo','btnLoad','btnSave','btnErase','btnRandom'])$(id).disabled=s.phase==='battle';
    if(W.Campaign)W.Campaign.hud();if(!replay&&W.Interaction)W.Interaction.hud();
  }
  function init(){$('btnScenario').onclick=preset;$('scenario').onchange=()=>{$('scenarioDesc').textContent=scenarios[$('scenario').value].desc;};$('battleMode').onchange=()=>{$('modeDesc').textContent=modes[$('battleMode').value];};$('btnFit').onclick=()=>W.Renderer.fit();$('btnZoomIn').onclick=()=>W.Renderer.zoom(1.2);$('btnZoomOut').onclick=()=>W.Renderer.zoom(1/1.2);$('btnPan').onclick=()=>{W.Game.state.input.panMode=!W.Game.state.input.panMode;$('btnPan').classList.toggle('active',W.Game.state.input.panMode);};$('btnGrid').onclick=()=>{W.Game.state.input.gridSnap=!W.Game.state.input.gridSnap;$('btnGrid').classList.toggle('active',W.Game.state.input.gridSnap);};$('btnErase').onclick=()=>{W.Game.state.input.erase=!W.Game.state.input.erase;$('btnErase').classList.toggle('active',W.Game.state.input.erase);};$('btnUndo').onclick=()=>{if(editable()&&history.length){const old=history.pop();W.Terrain.setMap(old.map);restore(old.units);W.Orders?.set(old.orders);$('mapSelect').value=old.map;W.Maps?.preview();W.Renderer.fit();}};
    $('btnSave').onclick=()=>{if(!editable()||W.Campaign?.active)return;try{localStorage.setItem('war-lab-v1',JSON.stringify({units:snap(),mode:$('battleMode').value,map:W.Terrain.current,orders:W.Orders?.plan}));W.UI.flash('布阵已保存在这台设备');}catch(e){W.UI.flash('浏览器未允许本地保存');}};
    $('btnLoad').onclick=()=>{if(!editable()||W.Campaign?.active)return;try{const d=JSON.parse(localStorage.getItem('war-lab-v1'));if(!d||!Array.isArray(d.units)||d.units.length>C.MAX_UNITS||!d.units.every(u=>T[u.typeId]&&['red','blue'].includes(u.team)&&Number.isFinite(u.x)&&Number.isFinite(u.y)))throw Error();const map=d.map===undefined?'meadow':d.map;if(!W.Terrain.hasMap(map)||!d.units.every(u=>W.Terrain.passable({x:u.x,y:u.y},T[u.typeId].radius,map))||d.units.some((u,i)=>d.units.slice(0,i).some(v=>Math.hypot(u.x-v.x,u.y-v.y)<T[u.typeId].radius+T[v.typeId].radius)))throw Error();remember();W.Terrain.setMap(map);restore(d.units);W.Orders?.set(d.orders);$('mapSelect').value=map;W.Maps?.preview();W.Renderer.fit();$('battleMode').value=modes[d.mode]?d.mode:'classic';$('battleMode').onchange();W.UI.flash('布阵已读取');}catch(e){W.UI.flash('没有可用的本地布阵');}};
    document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-filter]').forEach(a=>a.classList.toggle('active',a===b));document.querySelectorAll('.unit-card').forEach(c=>c.hidden=b.dataset.filter!=='all'&&T[c.dataset.id].kind!==b.dataset.filter);});$('btnHelp').onclick=()=>{
      W.Pilot?.reset();
      const section=W.Pilot.unit||W.Pilot.picking?'pilot':W.Game.state.phase==='setup'?'deploy':W.Siege?.active?'siege':'battle';
      for(const d of document.querySelectorAll('#helpDialog details'))d.open=d.dataset.topic===section;
      $('helpDialog').showModal();
      $('helpBody').scrollTop=0;
    };$('btnCloseHelp').onclick=()=>$('helpDialog').close();new ResizeObserver(()=>W.Renderer.resize()).observe($('stage'));
  }
  W.Lab={get time(){return elapsed;},controlGoal(u){return mode==='control'&&Math.hypot(u.pos.x,u.pos.y)>=88?{x:0,y:0}:null;},preset,formationOffsets,clearHistory(){history=[];},init,place,remember,begin,step,steer,draw,hud,finish};
})();
