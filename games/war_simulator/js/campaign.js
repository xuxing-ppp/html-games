// A finite campaign: immutable enemy deployment, budgeted player army and local best stars.
(function(){
  const $=id=>document.getElementById(id),T=W.Config.UNIT_TYPES;
  const levels=[
    {name:'初阵 · 林地遭遇',budget:260,mode:'classic',enemy:[['tribesman',10]],army:[['roman_swordsman',4],['archer',3]],tip:'步兵在前，弓手在后。少量精兵也能挡住散乱的冲锋。'},
    {name:'破阵 · 盾墙之后',budget:460,mode:'classic',enemy:[['shielder',4],['archer',3]],army:[['shielder',3],['roman_swordsman',2],['mage',3]],tip:'正面盾牌很坚固，试试范围伤害，或把近战拆成两翼。'},
    {name:'截击 · 风驰电掣',budget:520,mode:'classic',enemy:[['lancer',4],['mounted_archer',2]],army:[['pikeman',5],['frost_mage',1],['ballista',1],['roman_swordsman',1]],tip:'长戟迎击冲锋，寒冰限制骑兵。让前排有足够宽度。'},
    {name:'夺旗 · 中央高地',budget:600,mode:'control',controlTarget:7,enemy:[['pikeman',2],['roman_swordsman',6],['priest',2],['standard',1]],army:[['hammerer',2],['shielder',2],['priest',2],['standard',1],['roman_swordsman',2]],tip:'用剑士抢先占点，重锤击退守军。双方都在圈内时不计分。'},
    {name:'攻坚 · 巨人之门',budget:690,mode:'classic',enemy:[['giant',3],['priest',2],['ember',1]],army:[['pikeman',3],['ballista',3],['frost_mage',1],['duelist',1]],tip:'长戟拦住巨人，剑客夹击后排。把弩炮分散开，避开女巫的陨星。'},
    {name:'突围 · 奥术火线',budget:740,mode:'classic',enemy:[['pikeman',2],['mage',5],['frost_mage',2],['shielder',3]],army:[['duelist',5],['lancer',2],['priest',2]],tip:'分散站位避开火球。让枪骑绕开长戟，优先追击后排法师。'},
    {name:'绝境 · 风暴之眼',budget:840,mode:'storm',storm:{delay:6,radius:560,speed:42},enemy:[['hammerer',3],['bomber',3],['standard',1]],army:[['heavy_knight',3],['priest',3],['frost_mage',2],['bomber',1],['duelist',2]],tip:'安全圈很快会缩到中央。远程别站太远，让重甲保护牧师。'},
    {name:'终章 · 万军之锋',budget:1100,mode:'control',controlTarget:10,enemy:[['pikeman',4],['ballista',2],['hammerer',2],['priest',2],['standard',1]],army:[['hammerer',3],['mage',3],['priest',2],['shielder',3],['standard',2],['lancer',1]],tip:'用重锤把敌军震出据点，或让枪骑绕开长戟去突袭弩炮。'}
  ];
  let active=false,index=0,progress=Array(levels.length).fill(0),spent=0;
  function read(){try{const v=JSON.parse(localStorage.getItem('war-lab-campaign-v1'));if(Array.isArray(v))progress=levels.map((_,i)=>Number.isInteger(v[i])?Math.max(0,Math.min(3,v[i])):0);}catch(e){}}
  function unlocked(){let n=0;while(n<levels.length-1&&progress[n]>0)n++;return n;}
  const starBudget=i=>Math.floor(levels[i].budget*.85);
  function preview(){
    const i=Number($('levelSelect').value),level=levels[i];
    if(!level)return;
    const aim=level.mode==='control'?'累计独占据点 '+level.controlTarget+' 秒':level.mode==='storm'?level.storm.delay+' 秒后缩圈，击败蓝军':'击败蓝军';
    $('missionGoal').textContent='你指挥红军 · '+aim;
    $('missionTip').textContent='已配兵。至少半数存活、花费不超 '+starBudget(i)+' 金，各加一星。';
    $('btnEnter').textContent='第 '+(i+1)+' 关 · 布阵 →';
  }
  function deploy(team,groups){let col=0;for(const [id,n] of groups){for(let i=0;i<n;i++)W.Game.createUnit(id,team,(team==='red'?-1:1)*(180+(col+Math.floor(i/6))*66),(i%6-(Math.min(n,6)-1)/2)*56);col+=Math.ceil(n/6);}}
  function restoreEnemy(){if(!active)return;W.Game.state.units=W.Game.state.units.filter(u=>u.team!=='blue');deploy('blue',levels[index].enemy);W.Game.recomputeCosts();}
  function load(i){if(i<0||i>=levels.length||i>unlocked())return false;active=true;index=i;W.Orders?.set();W.Terrain.setMap('meadow');W.Game.clearAll(true);W.Lab.clearHistory();deploy('blue',levels[i].enemy);deploy('red',levels[i].army);W.Game.recomputeCosts();$('battleMode').value=levels[i].mode;$('battleMode').onchange?.();W.UI.updatePhaseUI();W.Renderer.fit();refresh();return true;}
  function leave(){active=false;W.Game.clearAll(true);W.Lab.clearHistory();$('btnNextLevel').hidden=true;W.UI.updatePhaseUI();refresh();}
  function allow(typeId,team){if(!active)return true;if(team!=='red'){W.UI.flash('闯关时只能调整红军');return false;}W.Game.recomputeCosts();if(W.Game.state.redCost+T[typeId].cost>levels[index].budget){W.UI.flash('预算不足，删除士兵可返还预算');return false;}return true;}
  function canStart(){if(!active)return true;W.Game.recomputeCosts();if(W.Game.state.redCost>levels[index].budget){W.UI.flash('超出关卡预算，请调整阵容');return false;}spent=W.Game.state.redCost;return true;}
  function result(winner,cause){if(!active)return;const won=winner==='red',alive=W.Game.state.units.filter(u=>u.alive&&u.team==='red').length,original=W.Game.state.setupSnapshot.filter(u=>u.team==='red').length;
    const stars=won?1+(alive>=Math.ceil(original/2)?1:0)+(spent<=starBudget(index)?1:0):0;
    if(won){progress[index]=Math.max(progress[index],stars);try{localStorage.setItem('war-lab-campaign-v1',JSON.stringify(progress));}catch(e){W.UI.flash('进度暂存于本次游戏，浏览器未允许保存');}}
    $('bannerTitle').textContent=won?(index===levels.length-1?'战役通关！':'关卡胜利！'):winner==='draw'?'平局 · 未过关':'蓝军胜 · 未过关';
    if(won){
      const missed=[];
      if(alive<Math.ceil(original/2))missed.push('存活至少 '+Math.ceil(original/2)+' 人');
      if(spent>starBudget(index))missed.push('花费 '+spent+' 金，降到 '+starBudget(index)+' 金');
      const goal=missed.length?missed.join('，'):'三星达成';
      $('bannerSub').textContent='★'.repeat(stars)+'☆'.repeat(3-stars)+' · '+goal;
    }else $('bannerSub').textContent=levels[index].tip;
    if(levels[index].mode==='control')$('bannerSub').textContent=cause+' · '+$('bannerSub').textContent;
    $('btnNextLevel').hidden=!won||index===levels.length-1;refresh();
  }
  function refresh(){const selector=$('levelSelect');selector.innerHTML=levels.map((l,i)=>`<option value="${i}" ${i>unlocked()?'disabled':''}>${i+1}. ${l.name} ${i>unlocked()?'🔒':progress[i]?'★'.repeat(progress[i]):''}</option>`).join('');selector.value=String(index);$('campaignBrief').textContent=active?levels[index].tip:'八场战术挑战。红军由你指挥，固定敌军、有限预算，逐关解锁。';$('campaignBudget').hidden=!active;document.body.classList.toggle('campaign-active',active);$('btnLeaveCampaign').hidden=!active;if(W.Menu)W.Menu.sync();}
  function hud(){$('btnClear').textContent=active?'✕ 清空红军':'✕ 清空全部';$('btnRandom').textContent=active?'随机红军':'随机配兵（每边）';$('budgetInput').hidden=active;const battle=W.Game.state.phase==='battle';if(active){$('campaignBudget').textContent=`第 ${index+1} / ${levels.length} 关 · 可用预算 ${levels[index].budget-W.Game.state.redCost} / ${levels[index].budget}`;for(const id of ['scenario','btnScenario','battleMode','btnLoad','btnSave'])$(id).disabled=true;}for(const id of ['levelSelect','btnCampaign','btnLeaveCampaign'])$(id).disabled=battle&&!W.Game.state.winner;}
  function random(){if(!active)return false;W.Lab.remember();W.Game.clearAll();W.Game.randomArmy('red',levels[index].budget);W.Game.recomputeCosts();return true;}
  function init(){read();index=unlocked();$('btnCampaign').onclick=()=>load(Number($('levelSelect').value));$('btnLeaveCampaign').onclick=leave;$('btnNextLevel').onclick=()=>load(index+1);refresh();}
  W.Campaign={init,load,leave,preview,unlocked,allow,canStart,result,hud,random,restoreEnemy,levels,get current(){return active?levels[index]:null;},get active(){return active;},get index(){return index;},get progress(){return progress.slice();}};
})();
