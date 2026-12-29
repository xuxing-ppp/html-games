import * as THREE from 'three';
import { GAME, SETTINGS, CARS, CFG, racing } from '../config.js';
import { THEMES, TRACKS, TAU } from '../world/tracks.js';
import { M } from '../world/kart.js';
import { sampleRoute, roadPoint, roadQuaternion } from '../world/course.js';
import { driftTier } from '../world/driving.js';
import { CUPS, loadProfile, scoreStage, series } from './career.js';
import { showroom } from './showroom.js';

export function createClub(ctx) {
const { scene, karts, hudEl, $, decorGroup, N, perpAt, tangentAt, fmtTime, hex, isHuman, nearestSeg, SND, showToast, keys, togglePause } = ctx;
/* Club expansion: progression, race variants, scenery and feedback. */
let profile;
try { profile = JSON.parse(localStorage.getItem('kart-club-v2')) || {}; } catch { profile = {}; }
profile=loadProfile(profile);
let cupResult,earnings;
function save(){
  try{localStorage.setItem('kart-club-v2',JSON.stringify(profile));}catch{showToast('无法写入存档，本次进度仅在当前页面保留');}
}
const shop=showroom(ctx,profile,save,refreshRecord);
const raceCoins = [], sparks = [];
const coinGroup = new THREE.Group(); scene.add(coinGroup);
const smokeGeo=new THREE.IcosahedronGeometry(.6,0);
const smokeMat=new THREE.MeshBasicMaterial({color:0xd8e7ef,transparent:true,opacity:.19,depthWrite:false});
const sparkGeo = new THREE.SphereGeometry(.13, 4, 3);
const sparkColors = [0xffcf51,0x58efff,0xff7338,0xf46eff].map(color=>new THREE.MeshBasicMaterial({color}));
const weatherGeo = new THREE.BufferGeometry();
const weatherPositions = new Float32Array(360 * 3);
for (let i = 0; i < weatherPositions.length; i += 3) { weatherPositions[i] = (Math.random() - .5) * 160; weatherPositions[i+1] = Math.random() * 90; weatherPositions[i+2] = (Math.random() - .5) * 160; }
weatherGeo.setAttribute('position', new THREE.BufferAttribute(weatherPositions, 3));
const weatherFX = new THREE.Points(weatherGeo, new THREE.PointsMaterial({ color: 0xe1f4ff, size: .4, transparent: true, opacity: .65 }));
scene.add(weatherFX);
const resultExtra = document.createElement('div'); resultExtra.id = 'resultExtra'; $('resultTable').after(resultExtra);

function clearGenerated(group) {
  const geometries = new Set(), materials = new Set(), textures = new Set();
  group.traverse(o => { if (o.geometry) geometries.add(o.geometry); if (o.material) for (const m of [].concat(o.material)) { materials.add(m); if (m.map) textures.add(m.map); } });
  group.clear(); geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose()); textures.forEach(t => t.dispose());
}
function makePalm(x,z) {
  const g = new THREE.Group(); g.position.set(x,0,z);
  const trunk = new THREE.MeshLambertMaterial({color:0xb48c5e});
  const h = 11 + Math.random()*6;
  g.add(M(new THREE.CylinderGeometry(.34,.82,h,7),trunk,0,h/2,0));
  for (let i=0;i<9;i++) {
    const leaf=new THREE.MeshLambertMaterial({color:[0x15a77b,0x238f73,0x57c276][i%3],side:THREE.DoubleSide});
    const shape=new THREE.BufferGeometry(),high=i%2?2.3:1;
    shape.setAttribute('position',new THREE.Float32BufferAttribute([
      0,0,0, -1.5,high-.3,3, 0,high+.6,3, 1.5,high-.3,3, 0,high-2.2,6.8
    ],3));
    shape.setIndex([0,1,2,0,2,3,1,4,2,2,4,3]);shape.computeVertexNormals();
    const l=M(shape,leaf,0,h,0);l.rotation.y=i/9*TAU;g.add(l);
  }
  g.traverse(o=>{if(o.isMesh)o.castShadow=true;});
  return g;
}
function makeBuilding(x,z) {
  const g = new THREE.Group(); g.position.set(x,0,z);
  const h = 14+Math.random()*55, w=9+Math.random()*12;
  const mat=new THREE.MeshLambertMaterial({color: new THREE.Color().setHSL(.60,.16,.19+Math.random()*.12)});
  g.add(M(new THREE.BoxGeometry(w,h,w),mat,0,h/2,0));
  const lit=new THREE.MeshBasicMaterial({color:Math.random()>.5?0x74d9d2:0xffb991});
  const positions=[];
  for(let y=4;y<h-2;y+=5) for(let x1=-w/2+2;x1<w/2;x1+=4) { positions.push([x1,y,w/2+.1,0], [w/2+.1,y,x1,Math.PI/2]); }
  const windows=new THREE.InstancedMesh(new THREE.BoxGeometry(1.3,2,.1),lit,positions.length), dummy=new THREE.Object3D();
  positions.forEach(([x,y,z,r],i)=>{dummy.position.set(x,y,z);dummy.rotation.y=r;dummy.updateMatrix();windows.setMatrixAt(i,dummy.matrix);}); g.add(windows);
  g.add(M(new THREE.BoxGeometry(w+.5,.25,w+.5),lit,0,h+.2,0)); return g;
}
function addTrackDetails(def) {
  // Frequent edge markers make direction readable at speed.
  const poleMat=new THREE.MeshLambertMaterial({color:0x313c42});
  const lightMat=new THREE.MeshBasicMaterial({color:def.theme==='city'?0x75f7d3:0xffce88});
  for(let i=0;i<N;i+=20) {
    const p=ctx.clVec[i], n=perpAt(i), sign=(i/20)%2?1:-1;
    const f=sampleRoute(ctx.course.main,i/N*ctx.course.length);if(f.up.y<.7)continue;
    const g=new THREE.Group();g.position.copy(roadPoint(f,sign*13));g.quaternion.copy(roadQuaternion(f));
    g.add(M(new THREE.CylinderGeometry(.14,.2,7,5),poleMat,0,3.5,0));
    g.add(M(new THREE.BoxGeometry(1.8,.25,.9),lightMat,0,7,0)); decorGroup.add(g);
  }
  if(def.theme==='coast') {
    for(let i=0;i<38;i++){
      const f=sampleRoute(ctx.course.main,(i+.45)/38*ctx.course.length);
      const p=roadPoint(f,(i%2===0?1:-1)*(16+Math.random()*7));
      const island=M(new THREE.CylinderGeometry(5,8,4,8),new THREE.MeshLambertMaterial({color:0xffdf9b}),p.x,1.9,p.z);
      const palm=makePalm(p.x,p.z);palm.position.y=3.8;palm.scale.setScalar(1.2);
      decorGroup.add(island,palm);
    }
  }
  if(def.theme==='city') for(let i=0;i<16;i++){const a=i/16*TAU;decorGroup.add(makeBuilding(Math.sin(a)*360,Math.cos(a)*290));}
}
function trackSVG(t) {
  const xs=t.verts.map(p=>p[0]),zs=t.verts.map(p=>p[1]), minX=Math.min(...xs),minZ=Math.min(...zs);
  const scale=70/Math.max(Math.max(...xs)-minX,Math.max(...zs)-minZ);
  const points=t.verts.map(p=>`${10+(p[0]-minX)*scale},${10+(p[1]-minZ)*scale}`).join(' ');
  return `<svg viewBox="0 0 90 90" aria-hidden="true"><polygon points="${points}" /></svg>`;
}
function buildLobby() {
  const order=[0,8,1,3,4,11,10,9,2,5,7,6];
  $('trackGrid').innerHTML=order.map(i=>`<button class="trackBtn ${i===GAME.track?'on':''}" data-track="${i}" style="--track:${hex(THEMES[TRACKS[i].theme].curbA)}">${trackSVG(TRACKS[i])}<span><b>${TRACKS[i].name}</b></span></button>`).join('');
  $('garage').innerHTML=CARS.map((c,i)=>`<button class="garage-btn ${i===0?'on':''}" data-car="${i}">${c.label}</button>`).join('');
  shop.init();
  document.querySelectorAll('[data-car]').forEach(b=>b.onclick=()=>{GAME.car=+b.dataset.car;document.querySelectorAll('[data-car]').forEach(x=>x.classList.toggle('on',x===b));$('carInfo').textContent=CARS[GAME.car].detail;refreshRecord();});
  document.querySelectorAll('[data-event]').forEach(b=>b.onclick=()=>{GAME.event=b.dataset.event;document.querySelectorAll('[data-event]').forEach(x=>x.classList.toggle('on',x===b));shop.selectCup();if(GAME.event==='cup')document.querySelector('.setup-tabs [data-page="track"]').click();refreshRecord();});
  $('weatherBtn').onclick=()=>{GAME.weather=(GAME.weather+1)%3;$('weatherBtn').textContent='天气：'+['晴朗','雨幕','飘雪'][GAME.weather]+' ↻';refreshRecord();};
  $('carInfo').textContent=CARS[0].detail;
  let helpSource;
  const openHelp=event=>{helpSource=event.currentTarget;$('menu').inert=true;$('drivingGuide').classList.remove('hidden');$('drivingGuide').querySelector('.driving-instructions').scrollTop=0;$('drivingHelpClose').focus({preventScroll:true});};
  const closeHelp=()=>{$('drivingGuide').classList.add('hidden');$('menu').inert=false;helpSource?.focus();};
  $('menuHelpBtn').onclick=openHelp;$('drivingHelpClose').onclick=closeHelp;
  window.addEventListener('keydown',event=>{if(event.key==='Escape'&&!$('drivingGuide').classList.contains('hidden')){event.preventDefault();closeHelp();}});
  const chooseTrack = step => {
    const index = (order.indexOf(GAME.track) + step + order.length) % order.length;
    document.querySelector(`[data-track="${order[index]}"]`).click();
  };
  $('trackPrev').onclick=()=>chooseTrack(-1); $('trackNext').onclick=()=>chooseTrack(1);
  $('trackPagination').innerHTML=order.map((id,i)=>`<button data-track-jump="${id}" aria-label="赛道 ${i+1}">${String(i+1).padStart(2,'0')}</button>`).join('');
  document.querySelectorAll('[data-track-jump]').forEach(b=>b.onclick=()=>document.querySelector(`[data-track="${b.dataset.trackJump}"]`).click());
  document.querySelectorAll('.setup-tabs button').forEach(b=>b.onclick=()=>{
    $('menu').dataset.page=b.dataset.page;
    document.querySelectorAll('.setup-tabs button').forEach(x=>{x.classList.toggle('on',x===b);x.setAttribute('aria-pressed',String(x===b));});
    document.querySelectorAll('[data-config]').forEach(x=>x.hidden=x.dataset.config!==b.dataset.page);
  });
  refreshTrackInfo();
}
function previewCar() {
  shop.preview();
  for(const k of karts)k.mesh.visible=k.isPlayer || k===karts[0];
  const car=karts[0].mesh;
  const road=sampleRoute(ctx.course.main,ctx.course.index===8 ? 286 : 70);
  car.position.copy(road.pos);
  car.quaternion.copy(roadQuaternion(road));
  car.scale.setScalar(1);
  for(const flame of car.userData.flames)flame.visible=false;
  car.userData.shadow.visible=true;
  coinGroup.visible=false;weatherFX.visible=false;
  for(const p of sparks)scene.remove(p.mesh);
  sparks.length=0;
}
function refreshTrackInfo() {
  const t=TRACKS[GAME.track]; $('previewName').textContent=t.name;
  document.querySelectorAll('[data-track-jump]').forEach(b=>{b.classList.toggle('on',+b.dataset.trackJump===GAME.track);b.setAttribute('aria-pressed',String(+b.dataset.trackJump===GAME.track));});
  const length=ctx.course?.index===GAME.track?ctx.course.length:t.verts.reduce((sum,p,i)=>sum+Math.hypot(p[0]-t.verts[(i+1)%t.verts.length][0],p[1]-t.verts[(i+1)%t.verts.length][1]),0);
  $('trackInfo').textContent=`${(length/1000).toFixed(1)} km · ${t.feature}`;refreshRecord();
}
function recordKey(){
  const key=GAME.event==='time'?`arcade-v4:${GAME.track}:time:${GAME.car}:${GAME.mode}`:
    `arcade-v4:${GAME.track}:${GAME.event}:${GAME.car}:${GAME.weather}:${SETTINGS.diff}:${GAME.event==='cup'?1:SETTINGS.laps}`;
  const variant=profile.model||profile.part||(GAME.event==='time'&&GAME.weather);
  return variant?key+':'+profile.model+':'+profile.part+':'+GAME.weather:key;
}
function refreshBriefing(){
  const duo=GAME.mode==='2p',items=racing();
  const [title,launch,rules,extra]={
    race:['竞速','开始竞速','8 辆车跑 '+SETTINGS.laps+' 圈，率先冲线获胜\n跟车借尾流，拾取道具超车','跟在前车身后 0.7 秒能触发尾流加速。留意慢车和移动路障。'],
    cup:['巡回杯','第 '+(series(profile,GAME.mode).stage+1)+' 站','三站各跑一圈，按名次累计积分\n总分前三解锁专属车漆','第一至第八名依次得 15、12、10、8、6、4、2、1 分，同分看本站名次。重选同一杯赛和人数即可续赛。'],
    time:['单圈计时','单圈计时',duo?'双人各跑一圈\n比一比谁的用时更短':'跑完一圈，挑战个人最佳用时\n重跑可与自己的影子车竞速',duo?'':'影子车跟随赛道、车型、调校、改装件和天气保存。'],
    drift:['技巧挑战','挑战 90 秒','90 秒内拿到 5000 分\n漂移与落地得分，连段最高 4 倍','持续漂移来提高倍率，擦到护栏会打断连段。']
  }[GAME.event];
  const keys=duo?
    'P1　方向键　转向 + 右 Shift 漂移'+(items?'　Enter 道具':'')+'\nP2　WASD　转向 + 左 Shift 漂移'+(items?'　空格 道具':''):
    '↑ 加速　↓ 刹车　← → 转向　转向 + Shift 漂移'+(items?'　空格 道具':'');
  $('ruleTitle').textContent=$('guideTitle').textContent=title+'规则';
  $('ruleSummary').textContent=rules;
  $('guideGoal').textContent=rules.replace('\n','。')+'。'+extra;
  $('guideKeys').textContent=keys+(duo?'\n↑ / W 加速，↓ / S 刹车。':'\n也可用 WASD 驾驶'+(items?'，Enter 使用道具。':'。'));
  $('guideSpeed').textContent=(CFG.driftMinSpeed*3.6).toFixed(1)+' km/h';
  if($('showroom').hidden){
    $('quickKeys').textContent=keys;
    $('launchLabel').textContent=launch;
  }
}
function refreshRecord(){
  refreshBriefing();
  $('recordLabel').textContent=GAME.event==='time'&&GAME.mode==='1p'?'个人最佳 · 影子车':'个人最佳';
  const r=profile.records[recordKey()];$('record').textContent=r?(GAME.event==='drift'?Math.floor(r)+' PTS':fmtTime(r)):'暂无纪录';}
function prepareRaceExtras(){
  cupResult=null;
  coinGroup.visible=true;clearGenerated(coinGroup);raceCoins.length=0;
  for (const p of sparks) scene.remove(p.mesh); sparks.length=0;

  const geo=new THREE.TorusGeometry(.8,.22,6,12),mat=new THREE.MeshStandardMaterial({color:0xffd56b,metalness:.65,roughness:.24,emissive:0x5b3105});
  for(let i=18;i<N;i+=12){const p=ctx.clVec[i],n=perpAt(i),mesh=new THREE.Mesh(geo,mat);const frame=sampleRoute(ctx.course.main,i/N*ctx.course.length);mesh.position.copy(roadPoint(frame,Math.sin(i)*3.7,1.6));mesh.quaternion.copy(roadQuaternion(frame));coinGroup.add(mesh);raceCoins.push({mesh, cooldown:0});}
  weatherFX.visible=false;
}
function updateRaceExtras(dt){
  const humans=karts.filter(isHuman);
  for(const coin of raceCoins){coin.mesh.rotateY(dt*2);coin.cooldown=Math.max(0,coin.cooldown-dt);coin.mesh.visible=coin.cooldown===0;
    if(coin.cooldown>0)continue;
    for(const k of humans){if(k.finished)continue;if(k.motion!=='rescue'&&k.routeId==='main'&&k.pos.distanceTo(coin.mesh.position)<3){k.coins++;coin.cooldown=12;coin.mesh.visible=false;k.boostTimer=Math.max(k.boostTimer,.3);SND.pickup();break;}}
  }
  for(const k of humans){
    const valid=k.drifting&&Math.abs(k.slide)>.055&&k.railTimer<=0&&k.stunTimer<=0&&k.motion==='grounded'&&Math.abs(k.lateral)<ctx.course.routes[k.routeId].width;
    if(valid&&!k.finished){k.chain+=dt;k.combo=Math.min(4,1+Math.floor(k.chain/1.5));k.driftScore+=Math.abs(k.speed)*dt*k.combo;
      if(sparks.length<90&&!ctx.reducedMotion()){
        if((k.smokeDelay=(k.smokeDelay||0)-dt)<=0){
          k.smokeDelay=.055;
          for(const side of [-1,1]){
            const puff=new THREE.Mesh(smokeGeo,smokeMat);
            puff.position.copy(roadPoint(k.frame,k.lateral+side*1.36,.47)).addScaledVector(k.frame.forward,-1.6);
            scene.add(puff);sparks.push({mesh:puff,life:.46,smoke:true});
          }
        }
        const mesh=new THREE.Mesh(sparkGeo,sparkColors[driftTier(k.driftCharge)]);
        mesh.position.copy(roadPoint(k.frame,k.lateral+(Math.random()<.5?1.45:-1.45),.27));
        mesh.position.addScaledVector(k.frame.forward,-1.6);
        scene.add(mesh);sparks.push({mesh,life:.28});
      }
    } else if(k.motion!=='airborne'){k.chain=Math.max(0,k.chain-dt*1.5);k.combo=Math.min(4,1+Math.floor(k.chain/1.5));}
  }
  for(let i=sparks.length-1;i>=0;i--){const p=sparks[i];p.life-=dt;p.mesh.position.y+=dt;p.mesh.scale.setScalar(p.smoke?.35+(.46-p.life)*2.7:Math.max(0,p.life*2));if(p.life<=0){scene.remove(p.mesh);sparks.splice(i,1);}}
  if(GAME.event==='drift'&&ctx.raceTime>=90){for(const h of karts.filter(isHuman)){h.finished=true;h.finishTime=ctx.raceTime;} }
}
function updateAtmosphere(dt){
  weatherFX.visible=GAME.weather!==0&&ctx.state!=='menu'&&ctx.state!=='finished';
  if(!weatherFX.visible)return;weatherFX.position.copy(karts[0].pos);
  weatherFX.material.size=GAME.weather===2?.6:.22;
  const a=weatherGeo.attributes.position;
  for(let i=0;i<a.count;i++){a.array[i*3+1]-=dt*(GAME.weather===2?5:45);if(a.array[i*3+1]<0)a.array[i*3+1]=90;}
  a.needsUpdate=true;
}
function saveRaceProgress(){
  const k=karts[0], key=recordKey(), value=GAME.event==='drift'?k.driftScore:k.finishTime;
  const old=profile.records[key];
  profile.newRecord=!old||(GAME.event==='drift'?value>old:value<old);
  if(profile.newRecord)profile.records[key]=value;
  const humans=karts.filter(isHuman),place=Math.min(...humans.map(k=>k.rank));
  earnings=humans.reduce((sum,k)=>sum+k.coins,0)+(racing()?10+2*(8-place):10);
  profile.coins+=earnings;
  profile.races++;
  if(GAME.event==='cup')cupResult=scoreStage(profile,GAME.mode,karts.map(k=>k.rank));
  save();shop.wallet();shop.swatches();
  refreshRecord();
  return profile.newRecord;
}
function decorateResults(){
  const k=karts[0];
  $('againBtn').textContent='再来一局 (R)';
  $('resultTable').classList.toggle('cupTable',!!cupResult);
  $('podium').style.display=GAME.event==='race'?'':'none';
  if(cupResult){
    const {board,stage,done,bonus,prize,place}=cupResult,cup=CUPS[profile.cup];
    $('resultTitle').textContent=cup.name+' · '+(done?'总排名第 '+place+' 名':'第 '+(stage+1)+' 站');
    $('resultTable').innerHTML='<thead><tr><th>总排名</th><th>车手</th><th>本站</th><th>得分</th><th>总分</th></tr></thead><tbody>'+
      board.map(({id,rank,points,total},i)=>`<tr class="${isHuman(karts[id])?'you':''}"><td>${i+1}</td><td>${isHuman(karts[id])?'P'+(id+1):'CPU '+id}</td><td>${rank}</td><td>+${points}</td><td><b>${total}</b></td></tr>`).join('')+'</tbody>';
    $('againBtn').textContent=done?'再战一杯 (R)':'下一站 (R)';
    resultExtra.innerHTML=`<b>${done?prize?'新车漆 · '+prize:'巡回赛完成':'下一站 · '+TRACKS[cup.tracks[stage+1]].name}</b><small>本站 +${earnings} ${done?'　杯赛奖金 +'+bonus:''}　可用金币 ${profile.coins}</small>`;
    return;
  }
  if(!racing())$('resultTitle').textContent=GAME.event==='time'?'计时挑战 · 完成':k.driftScore>=5000?'技巧挑战 · 挑战成功':'技巧挑战 · 再接再厉';
  resultExtra.innerHTML=`<span>${profile.newRecord?'刷新个人纪录':'比赛完成'}</span><b>◉ ${k.coins} 金币　 /　${Math.floor(k.driftScore)} 技巧积分</b>${GAME.mode==='2p'?`<small>P2：${karts[1].coins} 金币 / ${Math.floor(karts[1].driftScore)} 技巧积分</small>`:''}<small>本场收入 +${earnings}　累计 ${profile.races} 场完赛 · 可用金币 ${profile.coins}</small>`;
}
addEventListener('keydown',e=>{if(e.code==='KeyC'&&!e.repeat&&(ctx.state==='racing'||ctx.state==='countdown')){GAME.camera=1-GAME.camera;showToast(GAME.camera?'远景追逐视角':'近景追逐视角');}});
addEventListener('blur',()=>{for(const key in keys)keys[key]=false;if(ctx.state==='racing'||ctx.state==='countdown')togglePause();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){for(const key in keys)keys[key]=false;if(ctx.state==='racing'||ctx.state==='countdown')togglePause();}});


function prepareGrid() {
  if(!$('showroom').hidden)shop.toggle(false);
  if(GAME.event==='cup')GAME.track=CUPS[profile.cup].tracks[series(profile,GAME.mode).stage];
  shop.prepare();
}
return { prepareGrid,selectCup:shop.selectCup,get stage(){return series(profile,GAME.mode).stage;}, recordKey, get bestTime(){return profile.records[recordKey()];}, previewCar, clearGenerated, makePalm, makeBuilding, addTrackDetails, buildLobby, refreshTrackInfo, refreshRecord, prepareRaceExtras, updateRaceExtras, updateAtmosphere, saveRaceProgress, decorateResults };
}
