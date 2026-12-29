// Main menu owns mode selection. Opening it suspends the battlefield without losing it.
(function(){
  const $=id=>document.getElementById(id);
  let home=true,choice='siege',hasSession=false,sessionMode='campaign',savedSettings=null;
  const modes={
    siege:['modeSiege','王城攻防','开始观战'],
    campaign:['modeCampaign','征途闯关','进入征途'],
    sandbox:['modeSandbox','自由沙盘','创建沙盘'],
    experiment:['modeExperiment','战役实验','查看布阵']
  };
  function select(mode){
    choice=mode;
    for(const [key,[id]]of Object.entries(modes))$(id).setAttribute('aria-pressed',String(key===mode));
    $('homeSiege').hidden=$('siegeBrief').hidden=mode!=='siege';
    $('campaignGoal').hidden=$('homeCampaign').hidden=mode!=='campaign';
    $('btnWatchScenario').hidden=$('homeScenario').hidden=mode!=='experiment';
    $('homeRules').hidden=$('homeMap').hidden=mode==='campaign'||mode==='siege';
    $('btnEnter').textContent=modes[mode][2]+' →';
    if(mode==='campaign')W.Campaign.preview();
    if(mode==='siege'){
      const touch=window.matchMedia?.('(pointer: coarse)').matches;
      const roles={
        dawn:['120 秒内攻破右侧主堡',touch?'左侧向右拖动过桥，按住「普攻」自动迎敌。':'按 D 过桥，按住 J 攻击，靠近敌人按 E 震退。','附身攻城'],
        ember:['守住主堡 120 秒，或歼灭红军',touch?'在右侧按住瞄准桥头，点技能召唤陨星。':'瞄准桥头，按住左键攻击，按 E 召唤陨星。','附身守城'],
        setup:['红军攻城，蓝军坚守 120 秒','双方已布阵。可调整兵力，开战后点「附身」亲自上阵。','进入布阵']
      };
      const role=roles[$('siegeRole').value];
      if(role){
        $('siegeGoal').textContent=role[0];$('siegeTip').textContent=role[1];
        $('btnEnter').textContent=role[2]+' →';
      }else{
        $('siegeGoal').innerHTML='<span>破城车强攻</span> 对阵 <span>女巫守城</span>';
        $('siegeTip').textContent='红军要在 120 秒内攻破蓝军主堡。';
        $('btnEnter').textContent='开始观战 ▶';
      }
    }
    const occupied=hasSession&&W.Game.state.units.length>0;
    $('launchHint').hidden=!occupied;
    $('launchHint').textContent=occupied?(W.Game.state.winner?'新战场将替换这份战报。':'新战场将替换当前布阵。'):'';
  }
  function sync(){
    W.Presentation?.refresh();
    const c=W.Campaign.active,mode=modes[sessionMode][1];
    $('sessionTitle').textContent=c?W.Campaign.levels[W.Campaign.index].name:mode;
    $('sessionTag').textContent=c?'征途 · '+(W.Campaign.index+1)+' / 8':mode;
    $('campaignBrief').hidden=!c;
    $('storageTools').hidden=c||W.Siege.active;
  }
  function resume(newSession=false){
    if(!newSession&&savedSettings){
      for(const [id,value]of Object.entries(savedSettings))$(id).value=value;
      select(sessionMode);
      $('battleMode').onchange?.();$('scenario').onchange?.();W.Maps?.preview();
    }
    if(newSession)W.Presentation?.reset();
    home=false;hasSession=true;$('homeScreen').hidden=true;$('app').hidden=false;
    W.Renderer.resize();W.UI.updatePhaseUI();sync();
    const s=W.Game.state;
    $(s.phase==='battle'&&!s.winner?'canvas':'btnHome').focus?.({preventScroll:true});
    if(!newSession)W.Lab.hud(true);
  }
  function open(){
    W.Pilot.reset();W.UI.clearFlash();
    if(hasSession&&!home)savedSettings={siegeRole:$('siegeRole').value,battleMode:$('battleMode').value,scenario:$('scenario').value,levelSelect:$('levelSelect').value,mapSelect:W.Terrain.current};
    home=true;W.UI.hideTooltip();
    $('app').hidden=true;$('homeScreen').hidden=false;$('btnResume').hidden=!hasSession;
    for(const id of ['levelSelect','scenario','battleMode'])$(id).disabled=false;
    if(hasSession){
      const s=W.Game.state,unit=W.Pilot.unit,mode=modes[sessionMode][1];
      const resume=s.winner?'查看战报':s.phase==='setup'?'继续布阵':'继续战斗';
      $('btnResume').textContent=resume+' · '+(unit?W.Config.UNIT_TYPES[unit.typeId].name:mode)+' ↗';
      if(W.Campaign.active&&s.winner==='red')$('levelSelect').value=String(W.Campaign.unlocked());
    }
    select(choice);(hasSession?$('btnResume'):$('btnEnter')).focus?.();
  }
  function enter(){
    W.Siege.leave();
    if(choice==='campaign'){
      if(!W.Campaign.load(Number($('levelSelect').value)))return;
    }else{
      if(W.Campaign.active)W.Campaign.leave();else W.Game.clearAll(true);
      W.Lab.clearHistory();W.Orders.set();
      if(choice==='siege')W.Siege.load($('siegeRole').value);
      else{
        W.Terrain.setMap($('mapSelect').value);
        if(choice==='experiment')W.Lab.preset();
      }
    }
    sessionMode=choice;resume(true);
    if(choice==='siege')W.Siege.lead();
    W.Lab.hud(true);
  }
  function init(){
    for(const [mode,[id]]of Object.entries(modes))$(id).onclick=()=>select(mode);
    $('siegeRole').onchange=()=>select('siege');
    $('btnWatchScenario').onclick=()=>{enter();W.Game.startBattle();W.UI.updatePhaseUI();W.Lab.hud(true);};
    $('levelSelect').onchange=W.Campaign.preview;
    $('btnEnter').onclick=enter;$('btnResume').onclick=()=>resume();$('btnHome').onclick=open;open();
  }
  W.Menu={init,open,resume,enter,sync,get isHome(){return home;}};
})();
