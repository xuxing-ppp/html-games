// Main menu owns mode selection. Opening it suspends the battlefield without losing it.
(function(){
  const $=id=>document.getElementById(id);
  let home=true,choice='siege',hasSession=false,sessionMode='campaign',savedSettings=null;
  const modes={
    siege:['modeSiege','王城攻防','附身上阵'],
    campaign:['modeCampaign','征途闯关','进入征途'],
    sandbox:['modeSandbox','自由沙盘','创建沙盘'],
    experiment:['modeExperiment','战役实验','开始实验']
  };
  function select(mode){
    choice=mode;
    for(const [key,[id]]of Object.entries(modes))$(id).setAttribute('aria-pressed',String(key===mode));
    $('homeSiege').hidden=$('siegeBrief').hidden=mode!=='siege';
    $('homeCampaign').hidden=mode!=='campaign';
    $('homeScenario').hidden=mode!=='experiment';
    $('homeRules').hidden=$('homeMap').hidden=mode==='campaign'||mode==='siege';
    const setup=mode==='siege'&&$('siegeRole').value==='setup';
    $('btnEnter').textContent=(setup?'进入布阵':modes[mode][2])+' →';
    $('launchHint').hidden=!hasSession;
    $('launchHint').textContent=hasSession?'新战场将替换当前布阵。':'';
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
      $('battleMode').onchange?.();$('scenario').onchange?.();W.Maps?.preview();
    }
    if(newSession)W.Presentation?.reset();
    home=false;hasSession=true;$('homeScreen').hidden=true;$('app').hidden=false;
    W.Renderer.resize();W.UI.updatePhaseUI();sync();$('btnHome').focus?.();
  }
  function open(){
    W.Pilot.reset();
    if(hasSession&&!home)savedSettings={battleMode:$('battleMode').value,scenario:$('scenario').value,levelSelect:$('levelSelect').value,mapSelect:W.Terrain.current};
    home=true;W.UI.hideTooltip();
    $('app').hidden=true;$('homeScreen').hidden=false;$('btnResume').hidden=!hasSession;
    for(const id of ['levelSelect','scenario','battleMode'])$(id).disabled=false;
    select(choice);$('btnEnter').focus?.();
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
  }
  function init(){
    for(const [mode,[id]]of Object.entries(modes))$(id).onclick=()=>select(mode);
    $('siegeRole').onchange=()=>select('siege');
    $('btnEnter').onclick=enter;$('btnResume').onclick=()=>resume();$('btnHome').onclick=open;open();
  }
  W.Menu={init,open,resume,enter,sync,get isHome(){return home;}};
})();
