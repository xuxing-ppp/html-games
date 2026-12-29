// Orders change target choice and opening paths, never a unit's stats.
(function(){
  const $=id=>document.getElementById(id),T=W.Config.UNIT_TYPES;
  const options={advance:'正面迎战',ambush:'列阵待敌',flank:'两翼包抄'};
  const teams=['red','blue'];
  let plan;
  function set(orders){
    plan={};
    for(const team of teams){
      const key=orders?.[team];
      plan[team]=Object.hasOwn(options,key)?key:'advance';
      $(team+'Order').value=plan[team];
      $(team+'Plan').textContent=options[plan[team]];
    }
  }
  function assign(u){
    u.order=plan[u.team];
    u.wing=u.pos.y===0?(u.id%2?1:-1):Math.sign(u.pos.y);
    u.skirmisher=u.order==='flank'&&T[u.typeId].kind==='melee'&&T[u.typeId].moveSpeed>=45;
  }
  function open(){
    const locked=W.Campaign.active;
    $('blueOrder').disabled=locked;
    $('enemyLocked').hidden=!locked;
    $('ordersDialog').showModal();
  }
  function init(){
    for(const team of teams)$(team+'Order').innerHTML=Object.entries(options).map(([key,name])=>`<option value="${key}">${name}</option>`).join('');
    set();
    $('btnOrders').onclick=open;
    $('btnAcceptOrders').onclick=()=>{
      set({red:$('redOrder').value,blue:W.Campaign.active?'advance':$('blueOrder').value});
      $('ordersDialog').close();
    };
    $('ordersDialog').addEventListener('close',()=>set(plan));
  }
  W.Orders={init,assign,set,get plan(){return {...plan};}};
})();
