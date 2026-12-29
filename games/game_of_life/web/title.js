// The cover reads the existing worlds. Entering and leaving it never
// creates an experiment, advances a turn, or replaces a saved habitat.
(function () {
  'use strict';
  const $=id=>document.getElementById(id);
  const start=$('title-start');
  const invitation=$('invitation');
  let message='';
  for(const [id,text] of [
    ['lab-open','自由播种，换个规则试试。'],
    ['title-river','看野兔和狐狸，移栽叶子。']
  ]){
    const link=$(id);
    link.setAttribute('aria-description',text);
    link.onpointerenter=e=>{if(e.pointerType==='mouse')invitation.textContent=text;};
    link.onfocus=()=>{if(link.matches(':focus-visible'))invitation.textContent=text;};
    link.onpointerleave=link.onblur=()=>{invitation.textContent=message;};
  }
  function home(){
    const from=document.body.dataset.scene;
    if(from==='garden')LifeGarden.leave();
    if(from==='lab'||from==='setup'){LifeApp.leave(true);$('app').hidden=true;}
    if(from==='river')LifeRiver.leave();
    document.body.dataset.scene='home';
    const {index,name,turn,count,cleared,won}=LifeGarden.progress;
    const begun=cleared||LifeGarden.canPlant;
    start.querySelector('span').textContent=begun?'继续花圃':'进入花圃';
    $('garden-progress').textContent='第 '+(index+1)+' 关 · '+name+'　'+(cleared?'已完成 '+cleared+' / '+count:'共 '+count+' 关');
    message=won?(index===count-1?'十二关都开花了，去回看吧。':'花开齐了，可以去下一关了。'):
      LifeGarden.canPlant?(turn?'已停在第 '+turn+' 代，可以回看叶子。':'种子还在原处，接着种吧。'):
      index===0?'种下一颗种子，让两朵花一起开。':
      GardenLevels.levels[index].thorns?'让叶子经过花苞，绕开红刺。':'让叶子经过花苞，唤醒每一朵花。';
    invitation.textContent=message;
    $('lab-open').querySelector('span').textContent=LifeApp.config?'继续苗床':'自由苗床';
    $('title-river').querySelector('span').textContent=LifeRiver.visited?'继续河湾':'河湾观察';
    LifeCover.start(cleared);
  }
  $('go-home').onclick=home;
  start.onclick=()=>{
    LifeCover.stop();LifeGarden.open();LifeGarden.notes(523,659,784);
  };
  $('lab-open').onclick=()=>{
    LifeCover.stop();
    if(LifeApp.config)LifeApp.showLab();
    else LifeApp.setup();
  };
  $('title-river').onclick=()=>{LifeCover.stop();LifeRiver.open();};
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.repeat||e.metaKey||e.ctrlKey||e.altKey)return;
    if(document.body.dataset.scene==='setup'&&e.key==='Escape'&&!document.querySelector('dialog[open]')){
      home();return;
    }
    if(document.body.dataset.scene!=='home')return;
    if(e.target===document.body&&(e.key===' '||e.key==='Enter')){
      e.preventDefault();start.click();
    }
  });
  home();
})();
