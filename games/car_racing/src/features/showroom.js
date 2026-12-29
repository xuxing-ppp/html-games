import { GAME, CARS, PAINTS } from '../config.js';
import { TRACKS } from '../world/tracks.js';
import { MODELS, PARTS, CUPS, equip, series, buildSpec } from './career.js';
import { makeKartMesh } from '../world/kart.js';

const money = n=>'◉ '+n;
const previewColor = ()=>PAINTS[GAME.paint]??CUPS[GAME.paint-PAINTS.length].paint;

export function showroom({$,scene,karts,isHuman,hex},p,save,refreshRecord) {
  let model=p.model,part=p.part,source;
  const stock = new Map();
  function install(k,index) {
    if(k.mesh.userData.model===index)return;
    const id=karts.indexOf(k);
    stock.set(id+'-'+k.mesh.userData.model,k.mesh);
    scene.remove(k.mesh);
    k.mesh=stock.get(id+'-'+index)??makeKartMesh(k.color,id+1,index);
    scene.add(k.mesh);
  }
  function paint() {
    const k=karts[0];
    k.color=previewColor();
    k.mesh.userData.paint.color.setHex(k.color);
  }
  function prepare(){
    for(const [i,k] of karts.entries()){
      const id=isHuman(k)?p.model:i%MODELS.length;
      install(k,id);
      k.spec=buildSpec(id,CARS[isHuman(k)?GAME.car:0],isHuman(k)?p.part:0,GAME.weather);
    }
    paint();
  }
  function preview(){
    const k=karts[0],previous=k.mesh;
    install(k,$('showroom').hidden?p.model:model);
    k.mesh.position.copy(previous.position);
    k.mesh.quaternion.copy(previous.quaternion);
    k.mesh.scale.setScalar(1);k.mesh.visible=true;
    k.mesh.userData.shadow.visible=true;
    for(const flame of k.mesh.userData.flames)flame.visible=false;
    paint();
  }
  function wallet() {
    $('garageOpen').textContent='车库　'+money(p.coins);
    $('shopWallet').textContent='可用金币　'+money(p.coins);
    if(!$('showroom').hidden){
      $('launchLabel').textContent='驾驶'+MODELS[p.model].name.split(' ')[0];
      $('quickKeys').textContent='出赛配置　'+MODELS[p.model].name+' · '+CARS[GAME.car].label+' · '+PARTS[p.part].name;
    }
    $('tuneModel').textContent=MODELS[p.model].name+' · '+PARTS[p.part].name+' ↗';
  }
  function draw(){
    wallet();preview();
    const m=MODELS[model],spec=buildSpec(model,CARS[GAME.car],part,GAME.weather);
    $('modelName').textContent=m.name;
    $('modelType').textContent=(model!==p.model||part!==p.part?'仅预览 · ':'')+m.type;
    $('modelNote').textContent=m.note;
    $('modelStats').innerHTML=[['极速',spec.speed],['加速',spec.accel],['转向',spec.grip],['车重',spec.mass]]
      .map(([name,value])=>`<div>${name}<i><b style="width:${Math.min(100,value*65)}%"></b></i>${Math.round(value*100)}</div>`).join('');
    $('partNote').textContent=PARTS[part].note;
    for (const [key,category,index,items] of [['Model','model',model,MODELS],['Part','part',part,PARTS]]){
      const b=$('buy'+key), owned=p[category+'s'].includes(index), cost=items[index].cost;
      b.disabled=p[category]===index||(!owned&&p.coins<cost);
      b.textContent=p[category]===index?'已装备 · '+items[index].name:owned?'装备 '+items[index].name:
        p.coins<cost?money(cost)+'　还差 '+(cost-p.coins)+' 枚金币':'购买并装备　'+money(cost);
      b.onclick=()=>{if(equip(p,category,index)){save();draw();refreshRecord();}};
      for(const [i,option] of Array.from($(category+'Names').children).entries()){
        option.classList.toggle('on',i===index);
        option.setAttribute('aria-pressed',String(i===index));
      }
    }
  }
  function toggle(open,from) {
    $('showroom').hidden=!open;
    $('garageOpen').setAttribute('aria-expanded',String(open));
    if(open) {
      source=from;model=p.model;part=p.part;draw();$('garageClose').focus();
    } else {preview();refreshRecord();source?.focus();}
  }
  function addPaint(color,index,name) {
    const button=document.createElement('button');
    button.className='paint';button.dataset.paint=index;
    button.setAttribute('aria-label','车漆 '+name);button.title=name;
    button.style.background=hex(color);
    button.classList.toggle('on',index===GAME.paint);
    button.onclick=()=>{
      GAME.paint=index;p.paint=index;
      document.querySelectorAll('[data-paint]').forEach(b=>b.classList.toggle('on',b===button));
      paint();save();
    };
    $('paintPicker').append(button);
  }
  function swatches() {
    $('paintPicker').replaceChildren();
    PAINTS.forEach((color,i)=>addPaint(color,i,['珊瑚橙','薄荷绿','柠檬黄','薰衣草','珍珠白'][i]));
    CUPS.forEach((cup,i)=>{if(p.trophies[i])addPaint(cup.paint,PAINTS.length+i,cup.prize);});
  }
  function init() {
    if(Number.isInteger(p.paint)&&(PAINTS[p.paint]||p.trophies[p.paint-PAINTS.length])) GAME.paint=p.paint;
    wallet();swatches();
    for(const [items,holder] of [[MODELS,'modelNames'],[PARTS,'partNames']]) {
      items.forEach((item,i)=>{
        const b=document.createElement('button');b.textContent=item.name.split(' ')[0];
        b.onclick=()=>{if(items===MODELS)model=i;else part=i;draw();};
        $(holder).append(b);
      });
    }
    $('garageOpen').onclick=e=>toggle($('showroom').hidden,e.currentTarget);
    $('tuneModel').onclick=e=>toggle(true,e.currentTarget);
    $('garageClose').onclick=()=>toggle(false);
    addEventListener('keydown',e=>{
      if(e.key==='Escape'&&!$('showroom').hidden&&$('drivingGuide').classList.contains('hidden')&&$('settings').classList.contains('hidden'))toggle(false);
    });
    $('cupList').innerHTML=CUPS.map((cup,i)=>`<button data-cup="${i}">${cup.name}</button>`).join('');
    for(const b of $('cupList').children)b.onclick=()=>{p.cup=+b.dataset.cup;save();selectCup();};
  }
  function selectCup() {
    const active=GAME.event==='cup';
    $('cupSelection').hidden=!active;
    if(!active)return;
    const cup=CUPS[p.cup],{stage,scores}=series(p,GAME.mode);
    $('itinerary').innerHTML=cup.tracks.map((id,i)=>`<div class="${i===stage?'current':''}"><b>${i<stage?'✓':'0'+(i+1)}</b>${TRACKS[id].name}</div>`).join('');
    for(const [i,b] of Array.from($('cupList').children).entries())b.classList.toggle('on',i===p.cup);
    const place=p.trophies[p.cup];
    $('cupProgress').textContent=(stage?'第 '+(stage+1)+' 站 · P1 '+scores[0]+' 分'+(GAME.mode==='2p'?' / P2 '+scores[1]+' 分':''):'三站 · 每站一圈')+
      (place?'　最佳第 '+place+' 名':'　前三赢「'+cup.prize+'」');
    const id=cup.tracks[stage];
    const button=document.querySelector(`[data-track="${id}"]`);
    if(id!==GAME.track||!button.classList.contains('on'))button.click();
    refreshRecord();
  }
  return {init,prepare,preview,swatches,selectCup,wallet,toggle};
}
