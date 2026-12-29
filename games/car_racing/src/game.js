
import * as THREE from 'three';
import { CFG, DIFF, GAME, SETTINGS, saveSettings, KART_COLORS, racing } from './config.js';
import { THEMES, TRACKS, TAU } from './world/tracks.js';
import { createWorld, N } from './world/world.js';
import { M, makeKartMesh } from './world/kart.js';
import { createTraffic } from './world/traffic.js';
import { SND } from './audio.js';
import { createGhost } from './features/ghost.js';
import { createClub } from './features/club.js';
import { sampleRoute, roadPoint, roadQuaternion, projectRoute, wrap } from './world/course.js';
import { resetDriver, stepDriver, PHYSICS_STEP, bendAt, driftTier, DRIFT_STAGES, setFeedback } from './world/driving.js';


/* ============================================================
   配置 & 全局
============================================================ */
/* ============================================================
   渲染器 / 场景 / 相机 (双相机用于分屏)
============================================================ */
const container = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ antialias: true });
function applyQuality() {
  const q = SETTINGS.qual; renderer.shadowMap.enabled = q !== 'low'; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  if (q === 'low') renderer.setPixelRatio(1);
  else if (q === 'high') renderer.setPixelRatio(Math.min(devicePixelRatio, 2.5));
  else renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setSize(innerWidth, innerHeight);
}
applyQuality();
container.appendChild(renderer.domElement);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8ecae6);
scene.fog = new THREE.Fog(0x8ecae6, 240, 760);

const cam1 = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.5, 2400);
const cam2 = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.5, 2400);
cam1.position.set(0, 30, -60); cam2.position.set(60, 30, 0);

scene.add(new THREE.AmbientLight(0xfff9ed,.78));
const hemi=new THREE.HemisphereLight(0xcfefff, 0x55703a, 1.75);scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffeed0, 2.25); sun.position.set(120, 220, 80); scene.add(sun);
sun.castShadow=true; sun.shadow.mapSize.set(1024,1024); sun.shadow.camera.left=-65; sun.shadow.camera.right=65; sun.shadow.camera.top=65; sun.shadow.camera.bottom=-65; sun.shadow.camera.near=1; sun.shadow.camera.far=230; sun.shadow.bias=-.0005; sun.shadow.normalBias=.12; scene.add(sun.target);
// 太阳本体可视化 (在某些主题里改色)
const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(20, 16, 16),
  new THREE.MeshBasicMaterial({ color: 0xfff2a0, fog: false }));
sunDisc.position.set(700, 380, 500); scene.add(sunDisc);

// 云朵 (实例化组)
const cloudGroup = new THREE.Group(); scene.add(cloudGroup);
function makeClouds(count, color = 0xffffff) {
  club.clearGenerated(cloudGroup);
  const m = new THREE.MeshBasicMaterial({ color, fog:false, toneMapped:false });
  for (let i = 0; i < count; i++) {
    const cg = new THREE.Group();
    const parts = 3 + (Math.random() * 3 | 0);
    for (let p = 0; p < parts; p++) {
      const r = 8 + Math.random() * 12;
      const s = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), m);
      s.position.set((Math.random() - 0.5) * 22, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 22);
      s.scale.set(1.85,.53,1);cg.add(s);
    }
    cg.position.set((Math.random() - 0.5) * 1400, 65 + Math.random() * 85, (Math.random() - 0.5) * 1400);
    cloudGroup.add(cg);
  }
}

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(3600, 3600, 96, 96).rotateX(-Math.PI / 2),
  new THREE.MeshLambertMaterial({ color: 0x57a83f })
);
ground.receiveShadow=true; ground.position.y = -0.08; scene.add(ground);

const trackGroup = new THREE.Group(); scene.add(trackGroup);
// 远景山脉 (装饰)
const decorGroup = new THREE.Group(); scene.add(decorGroup);

/* ============================================================
   音频 (Web Audio 程序化合成) - 三段独立音量
============================================================ */
/* ============================================================
   赛道定义 & 主题
============================================================ */
const world = createWorld({ scene, ground, sunDisc, makeClouds, trackGroup, decorGroup,
  clearGenerated: group => club.clearGenerated(group),
  makePalm: (x,z) => club.makePalm(x,z), makeBuilding: (x,z) => club.makeBuilding(x,z),
  addTrackDetails: track => club.addTrackDetails(track) });
const { CL, clVec, bbMin, bbMax, boostPads, slowPads, tangentAt, perpAt, buildTrack, ensureTrack } = world;

/* ============================================================
   卡丁车模型 (更精致)
============================================================ */
/* ============================================================
   游戏对象
============================================================ */
const karts = [], itemBoxes = [], bananas = [], shells = [];

const CTRL = {
  p1_1p: { accel: ['ArrowUp', 'KeyW'], brake: ['ArrowDown', 'KeyS'], left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], drift: ['ShiftLeft', 'ShiftRight'], item: ['Space', 'Enter'] },
  p1_2p: { accel: ['ArrowUp'], brake: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], drift: ['ShiftRight'], item: ['Enter', 'NumpadEnter'] },
  p2_2p: { accel: ['KeyW'], brake: ['KeyS'], left: ['KeyA'], right: ['KeyD'], drift: ['ShiftLeft'], item: ['Space'] },
};

function createKarts() {
  for (let i = 0; i < CFG.KART_COUNT; i++) {
    const mesh = makeKartMesh(KART_COLORS[i % KART_COLORS.length],i+1,i%4); scene.add(mesh);
    karts.push({
      mesh, color: KART_COLORS[i % KART_COLORS.length],
      isPlayer: false, isPlayer2: false, isAI: true, ctrl: null,
      pos: new THREE.Vector3(), heading: 0, speed: 0,
      steer: 0, steerTarget: 0, throttle: 0, brakeI: 0,
      driftKey: false, driftCharge: 0, drifting: false, boostTimer: 0,
      item: null, _itemDeb: false, stunTimer: 0,
      lap: 0, segIndex: 0, crossedHalf: false, progress: 0, rank: i + 1,
      finished: false, finishTime: 0,
      lapTimes: [], lapStartTime: 0, bestLap: Infinity,
      aiOffset: (Math.sin(i * 12.9) + (Math.random() - 0.5) * 0.8) * 2.2,
      bravery: .965 + ((i*5)%8) * .011,        // 过弯胆量(越高弯道越快越险), 各车不同
      itemAgg: 0.8 + Math.random() * 0.5,         // 道具攻击性, 各车不同
      useItemCooldown: 1.5 + (i % 3) + Math.random() * 1.5,
    });
  }
}

function assignControls() {
  for (const k of karts) { k.isPlayer = false; k.isPlayer2 = false; k.isAI = true; k.ctrl = null; }
  karts[0].isPlayer = true; karts[0].ctrl = GAME.mode === '2p' ? CTRL.p1_2p : CTRL.p1_1p; karts[0].isAI = false;
  if (GAME.mode === '2p') { karts[1].isPlayer2 = true; karts[1].ctrl = CTRL.p2_2p; karts[1].isAI = false; }
}

function createItemBoxes() {
  for (const b of itemBoxes) { scene.remove(b.mesh); clearGenerated(b.mesh); } itemBoxes.length = 0;
  const rows = [26, 95, 165, 240, 315, 380];
  for (const idx of rows) for (const off of [-4, 0, 4]) {
    const p = clVec[idx], n = perpAt(idx);
    const c = document.createElement('canvas'); c.width = c.height = 64; const ctx = c.getContext('2d');
    ctx.fillStyle = '#ffcf33'; ctx.fillRect(0, 0, 64, 64);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.strokeRect(6, 6, 52, 52);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 44px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('?', 32, 50);
    const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2),new THREE.MeshBasicMaterial({map:texture}));
    const frame=sampleRoute(world.course.main,idx/N*world.course.length);m.position.copy(roadPoint(frame,off,1.4));m.quaternion.copy(roadQuaternion(frame));scene.add(m);
    itemBoxes.push({ mesh: m, active: true, respawn: 0, basePos: m.position.clone() });
  }
}

/* ============================================================
   道具逻辑
============================================================ */
const ITEM_NAMES = { mushroom: '喷射', banana: '地雷', green: '直线弹', red: '追踪弹' };
function rollItem(rank) {
  let w;
  if (rank <= 2) w = { banana: 0.35, green: 0.30, red: 0.10, mushroom: 0.25 };
  else if (rank <= 5) w = { green: 0.28, red: 0.27, banana: 0.20, mushroom: 0.25 };
  else w = { mushroom: 0.42, red: 0.30, green: 0.16, banana: 0.12 };
  const r = Math.random(), keys = ['mushroom', 'banana', 'green', 'red']; let acc = 0;
  for (const k of keys) { acc += w[k]; if (r <= acc) return k; }
  return 'mushroom';
}
function useItem(k){
  if(!k.item||k.motion!=='grounded')return;
  if(k.item==='mushroom'){k.boostTimer=Math.max(k.boostTimer,1.3);SND.boost();}
  else{
    const banana=k.item==='banana',route=world.course.routes[k.routeId];
    const roadS=k.roadS+(banana?-4:3),frame=sampleRoute(route,roadS);
    const mesh=new THREE.Mesh(new THREE.SphereGeometry(banana?.8:.7,10,8),new THREE.MeshLambertMaterial({color:banana?0xffe14a:k.item==='red'?0xff3b3b:0x33cc55}));
    const pos=roadPoint(frame,k.lateral,.8);mesh.position.copy(pos);scene.add(mesh);
    const data={mesh,pos,routeId:k.routeId,roadS,lateral:k.lateral,life:banana?20:4,born:0,owner:k,type:k.item,motion:'grounded',yaw:k.yaw};
    (banana?bananas:shells).push(data);if(banana)SND.banana();else SND.shell();
  }
  k.item=null;
}
function stunKart(k, t = .62) { if (!k.finished) { k.stunTimer = t; k.boostTimer = 0; k.driftCharge = 0; k.drifting = false; if(isHuman(k)) SND.stun(); } }

/* ============================================================
   输入
============================================================ */
const keys = {};
const down = (...cs) => cs.some(c => keys[c]);
addEventListener('keydown', e => {
  if(!settingsEl.classList.contains('hidden')){
    if(e.code==='Escape'&&!e.repeat){e.preventDefault();closeSettings();}
    e.stopImmediatePropagation();
    return;
  }
  if ((state==='racing'||state==='countdown') && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (state==='menu' && e.code==='Enter' && e.target===document.body && !menuEl.inert) {
    e.preventDefault();
    $('startBtn').click();
    return;
  }
  keys[e.code] = true;
  if (e.code === 'Escape') {
    togglePause();
    return;
  }
  if (e.code === 'KeyR' && (state === 'racing' || state === 'finished' || state === 'paused')) { restart(); return; }
  if (e.code === 'KeyM') { SND.toggleMute(); syncMuteToggle(); showToast(SETTINGS.muted ? '已静音' : '已开启声音'); return; }
  if (state === 'racing' && racing()) {
    for (const k of karts) {
      if ((k.isPlayer || k.isPlayer2) && k.ctrl.item.includes(e.code) && !k._itemDeb && !k.finished) { useItem(k); k._itemDeb = true; }
    }
  }
});
addEventListener('keyup', e => {
  keys[e.code] = false;
  for (const k of karts) { if ((k.isPlayer || k.isPlayer2) && k.ctrl && k.ctrl.item.includes(e.code)) k._itemDeb = false; }
});

/* ============================================================
   工具
============================================================ */
function nearestSeg(x,z,y=0,hint){ const near=projectRoute(world.course.main,new THREE.Vector3(x,y,z),hint);return {i:Math.floor(near.s/world.course.length*N)%N,d:Math.abs(near.lateral),...near}; }
const damp = (k, dt) => 1 - Math.exp(-k * dt);   // 帧率无关平滑系数

function isHuman(k) { return k.isPlayer || k.isPlayer2; }

/* ============================================================
   物理 / AI
============================================================ */
function readPlayerInput(k) {
  const c = k.ctrl;
  const left = down(...c.left), right = down(...c.right);
  // Steering is screen-relative in the rear chase view (+Z faces away).
  k.steerTarget = (right ? 1 : 0) - (left ? 1 : 0);
  k.throttle = down(...c.accel) ? 1 : 0;
  k.brakeI = down(...c.brake) ? 1 : 0;
  k.driftKey = down(...c.drift);
}

// Distinct racing lines and item timing, with the same vehicle limits.
const drivingStyles=[
  {line:.65,drift:Infinity,shortcut:false,trick:true,saveBoost:true},
  {line:2.6,drift:.32,shortcut:false,trick:false,saveBoost:false},
  {line:1.5,drift:.48,shortcut:true,trick:true,saveBoost:false}
];
function updateAI(k,dt) {
  const D=DIFF[SETTINGS.diff],route=world.course.routes[k.routeId],f=sampleRoute(route,k.roadS);
  const turn=THREE.MathUtils.clamp(bendAt(route,f)*k.speed/CFG.turnRate,-1,1);
  const index=karts.indexOf(k);
  const style=drivingStyles[index%drivingStyles.length];
  const startLane=index%2?3.45:-3.45;
  const blend=Math.min(1,raceTime/4);
  let target=startLane*(1-blend)+(k.aiOffset+turn*style.line)*blend;
  const branch=world.course.routes.shortcut;
  if(branch && k.routeId==='main' && branch.entry-k.roadS>0 && branch.entry-k.roadS<95 &&
     D.shortcut && style.shortcut) target=branch.side*4.6;
  const obstacle=traffic.ahead(k,world.course,66);
  if(obstacle&&Math.abs(target-obstacle.lane)<4)target=obstacle.lane>0?-4.65:4.65;
  k.steerTarget=THREE.MathUtils.clamp((k.lateral-target)*.35 - k.yaw - turn*.57,-1,1);
  k.throttle=1;k.brakeI=0;
  k.driftKey=Math.abs(turn)>Math.max(D.driftMin,style.drift) && k.motion==='grounded';
  if(k.motion==='airborne')k.driftKey=k.airTime>.1&&k.airTime<.2&&style.trick;
  k._maxMul=D.maxMul*k.bravery*(1-Math.abs(turn)*.14);k._accelMul=D.accelMul;
  k.useItemCooldown-=dt;
  const saveBoost=style.saveBoost&&k.item==='mushroom'&&(Math.abs(turn)>.24||k.boostTimer>.2);
  if(k.item&&!saveBoost&&k.useItemCooldown<=0&&k.motion==='grounded'){useItem(k);k.useItemCooldown=3.6/(D.agg*k.itemAgg);}
}
function updateKart(k,dt) {
  if(!k.mesh.visible)return;
  if(state==='racing'&&!k.finished){
    if(isHuman(k))readPlayerInput(k);else updateAI(k,dt);
    k.bump=Math.max(0,k.bump-dt);
    const beforeTricks=k.trickCount, beforeBoost=k.boostTimer, beforeTier=driftTier(k.driftCharge), beforeRail=k.railTimer;
    stepDriver(k,world.course,{steer:k.steerTarget,throttle:k.throttle,brake:k.brakeI,drift:k.driftKey},dt,{CFG,car:k.spec,maxMul:k._maxMul,accelMul:k._accelMul});
    if (isHuman(k)) {
      if (beforeTier<driftTier(k.driftCharge)) SND.tone([550,740,990][beforeTier],.14,{type:'triangle'});
      if (!beforeRail && k.railTimer>0) SND.bump();
      if (k.trickCount>beforeTricks) SND.tone(1180,.18,{type:'triangle'});
    }
    if(k.completedLap){
      k.completedLap=false;const lapTime=raceTime+dt-k.lapStartTime;k.lapTimes.push(lapTime);k.bestLap=Math.min(k.bestLap,lapTime);k.lapStartTime=raceTime+dt;
      if(k.lap>=CFG.LAPS&&GAME.event!=='drift'){k.finished=true;k.finishTime=raceTime+dt;}
    }
    if(k.boostTimer>beforeBoost+.2&&isHuman(k))SND.boost();
  }
  k.mesh.position.copy(k.pos);
  const frame=k.frame||sampleRoute(world.course.main,0);
  k.mesh.quaternion.copy(roadQuaternion(frame,-k.yaw-k.slide));
  if(k.motion==='airborne'&&k.trick&&!reducedMotion())k.mesh.rotateZ(k.trickAngle);
  if(k.stunTimer>0&&!reducedMotion())k.mesh.rotateY(k.stunTimer*10);
  k.mesh.userData.shadow.visible=k.motion==='grounded';
  k.mesh.scale.setScalar(k.motion==='rescue'?.65:1);
  for(const w of k.mesh.userData.wheels)w.rotation.x+=k.speed*dt*1.6;
  for(const fl of k.mesh.userData.flames)fl.visible=k.boostTimer>0;
}
function sameRoad(a,b,radius){
  return a.routeId===b.routeId&&a.pos.distanceToSquared(b.pos)<radius*radius&&a.motion!=='rescue'&&b.motion!=='rescue';
}
function kartKartCollisions(){
  for(let i=0;i<karts.length;i++)for(let j=i+1;j<karts.length;j++){
    const a=karts[i],b=karts[j];if(!a.mesh.visible||!b.mesh.visible||a.finished||b.finished||!sameRoad(a,b,4.5))continue;
    const d=a.lateral-b.lateral;
    if(Math.abs(d)>=3.2)continue;
    const push=(3.2-Math.abs(d))*.72*(Math.sign(d)||(i%2?1:-1));
    const share=a.spec.mass/(a.spec.mass+b.spec.mass);
    a.lateral+=push*(1-share);b.lateral-=push*share;
    const transfer=(b.speed-a.speed)*.16;
    a.speed+=transfer*(1-share);b.speed-=transfer*share;
    if(Math.abs(transfer)>2&&a.bump<=0&&b.bump<=0){
      a.bump=b.bump=.36;
      if(isHuman(a)||isHuman(b))SND.bump();
    }
  }
}
function updateItems(dt){
  for(const [pads,boost] of [[boostPads,true],[slowPads,false]])for(const pad of pads){
    for(const k of karts){
      if(!k.mesh.visible||k.finished||k.motion!=='grounded'||k.routeId!==pad.routeId||k.pos.distanceToSquared(pad.mesh.position)>25)continue;
      if(boost){if(k.boostTimer<.5)k.boostTimer=1.5;}else k.speed*=Math.exp((k.spec?.offroad?-1.75:-3.5)*dt);
    }
  }
  for(const b of itemBoxes){
    if(!b.active){b.respawn-=dt;if(b.respawn<=0){b.active=true;b.mesh.visible=true;}continue;}
    b.mesh.rotateY(dt*2);
    for(const k of karts)if(k.mesh.visible&&!k.finished&&!k.item&&k.motion==='grounded'&&k.routeId==='main'&&k.pos.distanceToSquared(b.basePos)<13){b.active=false;b.mesh.visible=false;b.respawn=4.5;k.item=rollItem(k.rank);if(isHuman(k))SND.pickup();break;}
  }
  for(let i=bananas.length-1;i>=0;i--){const b=bananas[i];b.life-=dt;
    if(b.life<=0||karts.some(k=>k.mesh.visible&&k.stunTimer<=0&&sameRoad(k,b,2.5)&&(stunKart(k),true))){scene.remove(b.mesh);clearGenerated(b.mesh);bananas.splice(i,1);}
  }
  for(let i=shells.length-1;i>=0;i--){
    const s=shells[i];s.life-=dt;s.born+=dt;let route=world.course.routes[s.routeId];
    if(s.type==='red'){
      const targets=karts.filter(k=>k.mesh.visible&&k!==s.owner&&!k.finished&&k.motion==='grounded'&&k.routeId===s.routeId).map(k=>({k,d:route.closed?wrap(k.roadS-s.roadS,route.length):k.roadS-s.roadS})).filter(t=>t.d>0&&t.d<120).sort((a,b)=>a.d-b.d);
      if(targets[0])s.lateral+=(targets[0].k.lateral-s.lateral)*Math.min(1,dt*3);
    }
    if(s.type==='green'){
      const before=sampleRoute(route,s.roadS);const advance=70*Math.cos(s.yaw)*dt;const after=sampleRoute(route,s.roadS+advance);
      s.yaw+=Math.atan2(before.forward.clone().cross(after.forward).dot(before.up),before.forward.dot(after.forward));
      s.roadS+=advance;s.lateral-=Math.sin(s.yaw)*70*dt;
    }else s.roadS+=70*dt;
    if(!route.closed&&s.roadS>route.length){s.roadS=route.exit+s.roadS-route.length;s.routeId='main';route=world.course.main;}
    const f=sampleRoute(route,s.roadS);s.pos.copy(roadPoint(f,s.lateral,.8));s.mesh.position.copy(s.pos);s.mesh.quaternion.copy(roadQuaternion(f));
    let dead=s.life<=0||Math.abs(s.lateral)>route.width;
    for(const k of karts)if(k.mesh.visible&&!(k===s.owner&&s.born<.4)&&!k.finished&&sameRoad(k,s,2.5)){stunKart(k);dead=true;break;}
    if(dead){scene.remove(s.mesh);clearGenerated(s.mesh);shells.splice(i,1);}
  }
}

// Ride a rival's wake, then use the free burst to pass on either side.
function slipstream(dt) {
  for (const k of karts) {
    if (!isHuman(k)||!k.mesh.visible||k.finished) continue;
    k.draftCooldown=Math.max(0,k.draftCooldown-dt);
    const route=world.course.routes[k.routeId];
    const behind=k.draftCooldown===0 && k.speed>22 && k.motion==='grounded' &&
      karts.some(other=>{
        if (other===k||!other.mesh.visible||other.finished||other.routeId!==k.routeId||
            other.motion!=='grounded'||Math.abs(other.lateral-k.lateral)>2.35) return false;
        const delta=other.roadS-k.roadS;
        const gap=route.closed?wrap(delta,route.length):delta;
        return gap>4 && gap<30;
      });
    k.draft=Math.max(0,k.draft+dt*(behind?1:-2.5));
    if(k.draft>=.7) {
      k.boostTimer=Math.max(1.15,k.boostTimer);k.draft=0;k.draftCooldown=3.5;
      setFeedback(k,'尾流超车');SND.boost();
    }
  }
}

function updateRanks() {
  const sorted = karts.filter(k => k.mesh.visible).sort((a, b) => {
    if (GAME.event==='drift') return b.driftScore-a.driftScore;
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1; if (b.finished) return 1;
    return b.progress - a.progress;
  });
  sorted.forEach((k, i) => k.rank = i + 1);
}

/* ============================================================
   相机 (修复抖动: 平滑位置 + 一次性 rotateZ roll)
============================================================ */
const _camPos = new THREE.Vector3(), _camLook = new THREE.Vector3();
const motionPreference=matchMedia('(prefers-reduced-motion: reduce)');
function reducedMotion(){return SETTINGS.reduceMotion||motionPreference.matches;}
function updateCamera(cam,k,dt){
  const frame=k.frame||sampleRoute(world.course.main,0);
  const route=world.course.routes[k.routeId];
  const speed=Math.min(1,Math.abs(k.speed)/80), far=GAME.camera===1;
  const fov=reducedMotion()?61:57+8*speed+(k.boostTimer>0?6:0);
  cam.fov+=(fov-cam.fov)*damp(6,dt);cam.updateProjectionMatrix();
  const dist=(far?17:11.2)*Math.max(1,Math.min(1.8,.66/cam.aspect));
  // Track the racing line, not the drift angle. Anchor translation on the car
  // so a late frame can't push the player out of view at high speed.
  const behind=sampleRoute(route,k.roadS-dist);
  const ahead=sampleRoute(route,k.roadS+(far?23:16));
  const up=frame.up.clone().lerp(behind.up,.28).normalize();
  _camPos.copy(k.pos).addScaledVector(frame.forward,-dist).addScaledVector(up,far?8.6:5.7);
  // Lift each chase view over the splitter before the roads diverge. Blend
  // back to its usual height after the merge, including reverse traversal.
  const fork=world.course.routes.shortcut;
  if(fork){
    const outside=route.closed?Math.max(0,fork.entry-k.roadS,k.roadS-fork.exit):0;
    const lift=1-THREE.MathUtils.smoothstep(outside,0,55);
    _camPos.addScaledVector(up,lift*2.1);
  }
  const lean=reducedMotion()?0:k.slide*3.6+k.bump*1.4*Math.sin(k.bump*34);
  _camPos.addScaledVector(frame.right,k.yaw*2.1+lean);
  if(!route.magnet && k.motion==='grounded')_camPos.y=Math.max(_camPos.y,behind.pos.y+3);
  cam.position.copy(_camPos);
  cam.up.lerp(up,damp(15,dt)).normalize();
  _camLook.copy(k.pos).addScaledVector(frame.forward,far?15:11).addScaledVector(up,far?1.5:1.1);
  _camLook.addScaledVector(frame.right,ahead.forward.dot(frame.right)*3-k.lateral*.22-k.yaw*2);
  cam.lookAt(_camLook);
}

/* ============================================================
   HUD / 小地图
============================================================ */
const $ = id => document.getElementById(id);
const minimap = $('minimap'), mctx = minimap.getContext('2d');
function fmtTime(t,digits=1) {
  const scale=10**digits, ticks=Math.round(t*scale);
  const seconds=((ticks%(60*scale))/scale).toFixed(digits);
  return Math.floor(ticks/(60*scale))+':'+seconds.padStart(3+digits,'0');
}
function ordinal(n) { return ['1st', '2nd', '3rd'][n - 1] || n + 'th'; }
function hex(c) { return '#' + c.toString(16).padStart(6, '0'); }

// Keep an approaching bend visible through turn-in, including across the start line.
function nextTurn(k) {
  if(k.speed<3||k.motion!=='grounded'||k.finished)return null;
  const route=world.course.routes[k.routeId];
  if(!route.closed)return null;
  const lookAhead=Math.max(12,Math.min(108,k.speed*1.65));
  for(let offset=0;offset<=lookAhead;offset+=12){
    const bend=bendAt(route,offset?sampleRoute(route,k.roadS+offset):k.frame,22);
    if(Math.abs(bend)>.011)return {left:bend>0,near:offset<=Math.max(12,k.speed*.42)};
  }
  return null;
}
function navigatorHint(k,turn) {
  if(k.finished)return '已冲线';
  const fork=world.course.routes.shortcut;
  const distance=fork?fork.entry-k.roadS:Infinity;
  const forkHint=fork&&(fork.side>0?'◀ 左侧捷径':'右侧捷径 ▶');
  if(k.motion==='airborne'){
    if(k.trick&&distance>0&&distance<140)return forkHint;
    return k.trick?'翻转！':'空中翻转';
  }
  if(k.motion==='rescue')return '救援中';
  const route=world.course.routes[k.routeId];
  if(!route.closed)return route.length-k.roadS<48?'前方汇入主路':'捷径';
  const upcoming=route.jumps.find(j=>j.s>k.roadS && j.s-k.roadS<Math.max(75,k.speed*1.6));
  if(upcoming)return '跳台　'+Math.ceil(upcoming.s-k.roadS)+' m';
  if(distance>0&&distance<Math.max(100,k.speed*2))return forkHint+' '+Math.ceil(distance)+' m';
  const obj=traffic.ahead(k,world.course,87);
  if(obj)return obj.truck?(obj.lane>0?'左侧慢车　▶':'◀　右侧慢车'):'注意移动路障';
  if(turn)return turn.left?(turn.near?'❮❮　左弯':'❮　前方左弯'):(turn.near?'右弯　❯❯':'前方右弯　❯');
  return '';
}
function driverHint(k,idx,turn,tier,draft){
  const shift=GAME.mode==='1p'?'Shift':idx===1?'右 Shift':'左 Shift';
  const letters=idx===2 || (GAME.mode==='1p'&&down('KeyW','KeyA','KeyS','KeyD'));
  const direction=turn?.near?(turn.left?(letters?'A':'←'):(letters?'D':'→')):'转向';
  if(k.finished)return '等待另一位车手';
  if(k.stunTimer>0)return '被击中';
  if(k.motion==='rescue')return '等待救援';
  if(k.motion==='airborne')return k.trick?'对准赛道落地':k.driftHeld?'松开再按 '+shift:'点按 '+shift;
  if(k.railTimer>0)return (k.lateral>0?(letters?'D':'→'):(letters?'A':'←'))+' 回正 −'+k.impactLoss+' km/h';
  if(k.bump>0)return k.feedbackTimer>0&&k.feedback.startsWith('碰到')?k.feedback:'碰撞 · 稳住方向';
  if(k.drifting){
    const combo=GAME.event==='drift'?' ×'+k.combo:'';
    if(tier&&GAME.event==='drift'&&k.driftDistance>1)return '回正松 Shift'+combo;
    if(tier)return '松 Shift 喷射 · '+tier+' 档'+combo;
    return (k.steerTarget||k.driftCharge?'漂移蓄力':'转向蓄力')+combo;
  }
  if(k.driftKey){
    if(k.speed<=CFG.driftMinSpeed)return '先提速至 '+Math.ceil(CFG.driftMinSpeed*3.6);
    return '同时按 '+(direction==='转向'?(letters?'A 或 D':'← 或 →'):direction);
  }
  if(k.feedbackTimer>0){
    if(GAME.event==='drift'&&k.skillPoints)
      return k.feedback.split(' · ')[0]+' +'+k.skillPoints+' 分';
    return k.feedback;
  }
  if(draft)return '尾流蓄力';
  if(k.boostTimer>0)return '喷射加速';
  if(k.speed<=CFG.driftMinSpeed)return (letters?'W':'↑')+' 加速';
  if(turn?.near)return direction+' + '+shift+' 漂移';
  if(GAME.event==='drift')return '弯中转向 + '+shift;
  return letters?'A / D 转向':'← → 转向';
}
for(const gauge of document.querySelectorAll('.gauge')){
  for(const threshold of DRIFT_STAGES.slice(0,-1)){
    const mark=document.createElement('i');
    mark.style.left=threshold/DRIFT_STAGES.at(-1)*100+'%';
    gauge.append(mark);
  }
}
function updatePlayerHUD(k,idx) {
  const inRace=racing(), skills=GAME.event==='drift';
  $('lap'+idx).textContent=skills?'目标 5000':GAME.event==='cup'?'杯赛 '+(club.stage+1)+' / 3':inRace?'圈数 '+Math.min(k.lap+1,CFG.LAPS)+' / '+CFG.LAPS:'单圈计时';
  $('pos'+idx).textContent=inRace?ordinal(k.rank)+' / 8':skills?Math.floor(k.driftScore)+' 分':fmtTime(k.finished?k.finishTime:raceTime);
  $('time'+idx).textContent=inRace?fmtTime(k.finished?k.finishTime:raceTime):skills?Math.ceil(Math.max(0,90-raceTime))+' s':'';
  const lead=ghost.lead(raceTime,world.course.length);
  $('gold'+idx).textContent=lead===null?'◉ '+k.coins:'影子车　'+(lead>=0?'领先 ':'落后 ')+Math.abs(lead)+' m';
  $('speedP'+idx).textContent=Math.round(Math.abs(k.speed)*3.6);
  $('gear'+idx).textContent=k.speed<0?'R':k.speed<.1?'N':'D'+gear(k.speed);
  const slot=$('item'+idx), key=GAME.mode==='1p'?'空格':idx===1?'Enter':'空格';
  slot.hidden=!inRace;
  slot.textContent=k.item?ITEM_NAMES[k.item]+' · '+key:'?　道具箱';
  slot.classList.toggle('ready',!!k.item);
  const tier=driftTier(k.driftCharge);
  const driver=$('driver'+idx);
  const draft=k.draft>.02 && !k.drifting;
  const value=k.drifting?k.driftCharge/DRIFT_STAGES.at(-1):draft?k.draft/.7:k.boostTimer/1.6;
  const hue=k.railTimer>0||k.stunTimer>0||k.bump>0?'#ff966c':k.drifting?['#ffc640','#52efff','#ff8b42','#ffa1ff'][tier]:draft?'#ffdb4b':'#6ef9ff';
  driver.style.setProperty('--charge',hue);
  driver.style.setProperty('--rev',Math.min(1,Math.abs(k.speed)/82)*265+'deg');
  driver.classList.toggle('nitro',k.boostTimer>0&&!reducedMotion());
  $('boost'+idx).style.width=Math.min(1,value)*100+'%';
  driver.classList.toggle('charging',k.drifting);
  const turn=nextTurn(k);
  $('feedback'+idx).textContent=driverHint(k,idx,turn,tier,draft);
  $('cue'+idx).textContent=state==='racing'?navigatorHint(k,turn):'';
}

function drawMinimap() {
  const W = minimap.width, H = minimap.height, pad = 14;
  const s = Math.min((W - pad * 2) / (bbMax.x - bbMin.x), (H - pad * 2) / (bbMax.z - bbMin.z));
  const ox = (W - (bbMax.x - bbMin.x) * s) / 2, oz = (H - (bbMax.z - bbMin.z) * s) / 2;
  const tx = x => ox + (x - bbMin.x) * s, tz = z => oz + (z - bbMin.z) * s;
  mctx.clearRect(0, 0, W, H);
  mctx.strokeStyle = 'rgba(255,255,255,0.85)'; mctx.lineWidth = 5; mctx.lineJoin = 'round'; mctx.beginPath();
  for (let i = 0; i <= N; i++) { const p = CL[i % N]; const X = tx(p.x), Z = tz(p.z); i ? mctx.lineTo(X, Z) : mctx.moveTo(X, Z); }
  mctx.stroke();
  const branch=world.course.routes.shortcut;if(branch){mctx.strokeStyle='#ffdc57';mctx.lineWidth=2;mctx.beginPath();branch.samples.forEach((f,i)=>i?mctx.lineTo(tx(f.pos.x),tz(f.pos.z)):mctx.moveTo(tx(f.pos.x),tz(f.pos.z)));mctx.stroke();}
  for (const k of karts.filter(k=>k.mesh.visible).sort((a,b)=>Number(isHuman(a))-Number(isHuman(b)))) {
    mctx.beginPath(); mctx.arc(tx(k.pos.x), tz(k.pos.z), isHuman(k) ? 8 : 4, 0, Math.PI * 2);
    mctx.fillStyle = hex(k.color); mctx.fill();
    if (isHuman(k)) { mctx.strokeStyle = '#fff'; mctx.lineWidth = 2; mctx.stroke(); }
  }
}

/* ============================================================
   状态机
============================================================ */
let state = 'menu', raceTime = 0, cdTimer = 0, lastCd = 99, prevRaceState = null;
const cdEl = $('countdown'), cdNum = $('cdNum'), menuEl = $('menu'), resultsEl = $('results'), hudEl = $('hud'), splitterEl = $('splitter');
const pauseEl = $('pause'), pauseBtnEl = $('pauseBtn'), settingsEl = $('settings');
const toastEl = $('toast'); let toastTimer = null;

function showToast(msg) {
  toastEl.textContent = msg; toastEl.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1200);
}

function resetKarts(){
  karts.forEach((k,i)=>{
    Object.assign(k,{speed:0,steer:0,steerTarget:0,throttle:0,brakeI:0,driftKey:false,driftCharge:0,drifting:false,boostTimer:0,item:null,stunTimer:0,lap:0,progress:0,finished:false,finishTime:0,_maxMul:1,_accelMul:1,lapTimes:[],lapStartTime:0,bestLap:Infinity,coins:0,driftScore:0,chain:0,combo:1,_itemDeb:false});
    const grid=racing()?((i+6)%8):i;
    resetDriver(k,world.course,-5-Math.floor(grid/2)*8,grid%2?3.45:-3.45);
    k.rank=grid+1;k.draft=0;k.draftCooldown=0;k.bump=0;
    k.mesh.visible=true;
    k.mesh.position.copy(k.pos);k.mesh.quaternion.copy(roadQuaternion(k.frame));
  });
}

function startGame() {
  clearTimeout(toastTimer);toastEl.classList.remove('show');
  cam1.clearViewOffset();
  SND.init();
  CFG.LAPS = GAME.event==='time'||GAME.event==='cup'?1:SETTINGS.laps;
  assignControls();
  club.prepareGrid();ensureTrack(); createItemBoxes(); resetKarts();
  for (const k of karts) { k.mesh.visible = racing() || isHuman(k); if (!k.mesh.visible) k.pos.set(10000,0,10000); }
  if (!racing()) for (const b of itemBoxes) { b.active = false; b.respawn = 1e9; b.mesh.visible = false; }
  prepareRaceExtras();traffic.reset(world.course,racing());
  ghost.start(GAME.event==='time'&&GAME.mode==='1p'?club.recordKey():null,club.bestTime,world.course);
  physicsAccumulator=0;
  cam1.userData.roll = cam2.userData.roll = 0; updateCamera(cam1, karts[0], 1); updateCamera(cam2, karts[1], 1);
  for(const projectile of [...bananas,...shells]){scene.remove(projectile.mesh);clearGenerated(projectile.mesh);}
  bananas.length=shells.length=0;
  hudEl.classList.toggle('mode-2p', GAME.mode === '2p');
  splitterEl.style.display = GAME.mode === '2p' ? 'block' : 'none';
  state = 'countdown'; cdTimer = 3.4; lastCd = 99; raceTime = 0;
  menuEl.classList.add('hidden'); resultsEl.classList.add('hidden');
  pauseEl.classList.add('hidden'); settingsEl.classList.add('hidden');
  hudEl.classList.remove('hidden'); cdEl.classList.remove('hidden');
  pauseBtnEl.classList.remove('hidden');
  (document.activeElement && document.activeElement.blur) && document.activeElement.blur();
}

function endRace() {
  state = 'finished'; SND.engine(0,false); updateRanks();
  const previous=club.bestTime;
  const hasGhost=ghost.finish(karts[0].finishTime,saveRaceProgress());
  decorateResults(previous,hasGhost);
  resultsEl.classList.remove('hidden');
  $('againBtn').focus({preventScroll:true}); hudEl.classList.add('hidden'); splitterEl.style.display = 'none';
  pauseBtnEl.classList.add('hidden');
}
function restart() {
  resultsEl.classList.add('hidden');
  pauseEl.classList.add('hidden'); settingsEl.classList.add('hidden');
  startGame();
}

/* ---------- 暂停 ---------- */
function togglePause() {
  if (state === 'racing' || state === 'countdown') {
    prevRaceState = state;
    state = 'paused';
    pauseEl.classList.remove('hidden');
    pauseBtnEl.classList.add('hidden');
    SND.engine(0, false);
    showToast('已暂停');
  } else if (state === 'paused') {
    resumeGame();
  }
}
function resumeGame() {
  pauseEl.classList.add('hidden');
  settingsEl.classList.add('hidden');
  state = prevRaceState || 'racing';
  pauseBtnEl.classList.remove('hidden');
  showToast('继续!');
}
function backToMenu() {
  state = 'menu';
  clearTimeout(toastTimer);toastEl.classList.remove('show');
  ghost.start(null);
  for(const obj of [...itemBoxes,...bananas,...shells])obj.mesh.visible=false;
  traffic.group.visible=false;
  club.selectCup();club.previewCar();
  refreshTrackInfo();
  pauseEl.classList.add('hidden');
  settingsEl.classList.add('hidden');
  resultsEl.classList.add('hidden');
  hudEl.classList.add('hidden');
  pauseBtnEl.classList.add('hidden');
  splitterEl.style.display = 'none';
  menuEl.classList.remove('hidden');
  cdEl.classList.add('hidden');
  SND.engine(0, false);
}

/* ---------- 设置 ---------- */
let settingsSource;
function openSettings(event) {
  settingsSource=event.currentTarget;
  menuEl.inert=pauseEl.inert=true;
  syncSettingsUI();
  settingsEl.classList.remove('hidden');
  $('volMaster').focus();
}
function closeSettings() {
  settingsEl.classList.add('hidden');
  menuEl.inert=pauseEl.inert=false;
  settingsSource?.focus();
}
function syncSettingsUI() {
  $('volMaster').value = Math.round(SETTINGS.master * 100);
  $('volMusic').value = Math.round(SETTINGS.music * 100);
  $('volSfx').value = Math.round(SETTINGS.sfx * 100);
  $('volMasterVal').textContent = $('volMaster').value;
  $('volMusicVal').textContent = $('volMusic').value;
  $('volSfxVal').textContent = $('volSfx').value;
  syncMuteToggle();
  $('motionToggle').checked=SETTINGS.reduceMotion;
  $('lapsGroup').closest('.settingRow').hidden=GAME.event==='drift';
  $('diffGroup').closest('.settingRow').hidden=!racing();
  const oneLap=GAME.event==='cup'||GAME.event==='time';
  const locked=state!=='menu';
  document.querySelectorAll('#lapsGroup .pill').forEach(p=>{
    p.classList.toggle('on',+p.dataset.laps===(oneLap?1:SETTINGS.laps));
    p.disabled=locked||oneLap;
  });
  $('lapsLock').classList.toggle('hidden',!locked&&!oneLap);
  $('lapsLock').textContent=oneLap?'(固定一圈)':'(比赛中锁定)';
  $('diffLock').hidden=!locked;
  document.querySelectorAll('#diffGroup .pill').forEach(p=>{
    p.classList.toggle('on',p.dataset.diff===SETTINGS.diff);
    p.disabled=locked;
  });
  document.querySelectorAll('#qualGroup .pill').forEach(p => p.classList.toggle('on', p.dataset.qual === SETTINGS.qual));
}
function syncMuteToggle() {
  $('muteToggle').classList.toggle('on', SETTINGS.muted);
  $('muteToggle').setAttribute('aria-pressed',String(SETTINGS.muted));
}

$('startBtn').addEventListener('click', startGame);
$('againBtn').addEventListener('click', restart);
$('resultsMenuBtn').addEventListener('click', backToMenu);
$('resultsGarageBtn').onclick=()=>{backToMenu();$('garageOpen').click();};
$('pauseBtn').addEventListener('click', togglePause);
$('resumeBtn').addEventListener('click', resumeGame);
const club = createClub({ scene, karts, hudEl, $, decorGroup, N, perpAt, tangentAt, fmtTime, hex, isHuman, nearestSeg, SND, showToast, keys, togglePause, get state(){ return state; }, get raceTime(){ return raceTime; }, get clVec(){ return clVec; }, get course(){return world.course;}, reducedMotion });
const { clearGenerated, makePalm, makeBuilding, addTrackDetails, buildLobby, refreshTrackInfo, refreshRecord, prepareRaceExtras, updateRaceExtras, updateAtmosphere, saveRaceProgress, decorateResults } = club;

const traffic=createTraffic(scene,clearGenerated);
$('restartBtn').addEventListener('click', restart);
$('toMenuBtn').addEventListener('click', backToMenu);
$('pauseSettingsBtn').addEventListener('click',openSettings);
$('menuSettingsBtn').addEventListener('click',openSettings);
$('settingsBackBtn').addEventListener('click',closeSettings);

$('motionToggle').addEventListener('change',e=>{SETTINGS.reduceMotion=e.target.checked;saveSettings();});

// 玩家模式按钮
document.querySelectorAll('.segbtn[data-mode]').forEach(btn => {
  btn.addEventListener('click', () => {
    btn.parentElement.querySelectorAll('.segbtn').forEach(b => b.classList.remove('on'));
    btn.classList.add('on');
    GAME.mode = btn.dataset.mode;club.selectCup();refreshRecord();
  });
});
buildLobby();
// 赛道按钮 (含主题色)
document.querySelectorAll('.trackBtn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.trackBtn').forEach(b => b.classList.remove('on'));
    btn.classList.add('on');
    GAME.track = +btn.dataset.track;
    if (state === 'menu') { ensureTrack(); resetKarts(); }
    club.previewCar();refreshTrackInfo();
  });
});
// 音量滑块
function bindVolume(id, key) {
  $(id).addEventListener('input', e => {
    SETTINGS[key] = e.target.value / 100;
    $(id + 'Val').textContent = e.target.value;
    SND.applyVolumes();
    saveSettings();
  });
}
bindVolume('volMaster', 'master');
bindVolume('volMusic', 'music');
bindVolume('volSfx', 'sfx');
// 静音 toggle
$('muteToggle').addEventListener('click', () => {
  SETTINGS.muted = !SETTINGS.muted;
  SND.muted = SETTINGS.muted;
  SND.applyVolumes();
  syncMuteToggle();
  saveSettings();
  if (SND.eng) SND.eng.g.gain.setTargetAtTime(0, SND.ctx.currentTime, 0.05);
});
// 圈数 (比赛中锁定, 不可更改)
document.querySelectorAll('#lapsGroup .pill').forEach(p => {
  p.addEventListener('click', () => {
    if (state !== 'menu') { showToast('圈数只能在主菜单中修改'); return; }
    document.querySelectorAll('#lapsGroup .pill').forEach(b => b.classList.remove('on'));
    p.classList.add('on');
    SETTINGS.laps = +p.dataset.laps; refreshRecord();
    CFG.LAPS = SETTINGS.laps;
    saveSettings();
  });
});
// 难度
document.querySelectorAll('#diffGroup .pill').forEach(p => {
  p.addEventListener('click', () => {
    if(state!=='menu')return;
    document.querySelectorAll('#diffGroup .pill').forEach(b => b.classList.remove('on'));
    p.classList.add('on');
    SETTINGS.diff = p.dataset.diff; refreshRecord();
    saveSettings();
    showToast('难度: ' + p.textContent);
  });
});
// 画质
document.querySelectorAll('#qualGroup .pill').forEach(p => {
  p.addEventListener('click', () => {
    document.querySelectorAll('#qualGroup .pill').forEach(b => b.classList.remove('on'));
    p.classList.add('on');
    SETTINGS.qual = p.dataset.qual;
    saveSettings();
    applyQuality();
    showToast('画质: ' + p.textContent + ' (已应用)');
  });
});

/* ============================================================
   渲染 (含分屏)
============================================================ */
function renderDriver(cam,player) {
  // Cars passing between a chase camera and its own driver must not block it.
  const hidden=[];
  for (const k of karts) {
    if(k===player||!k.mesh.visible)continue;
    const rel=k.pos.clone().sub(player.pos);
    if(rel.dot(player.frame.forward)<-1 && rel.lengthSq()<26*26){
      hidden.push(k); k.mesh.visible=false;
    }
  }
  renderer.render(scene,cam);
  for (const k of hidden) k.mesh.visible=true;
}
const preview=$('garagePreview');
let draggedAngle=null,grab=null;
function rotatePreview(angle){
  draggedAngle=wrap(angle,TAU);
  preview.setAttribute('aria-valuenow',String(Math.round(draggedAngle*180/Math.PI)));
}
function previewAngle(){
  const sweep=reducedMotion()?0:Math.sin(performance.now()*.00053)*.17;
  return draggedAngle??($('showroom').hidden?.9+sweep:1.06+sweep*2);
}
preview.addEventListener('pointerdown',e=>{
  if(e.button||grab)return;
  preview.setPointerCapture(e.pointerId);
  grab={x:e.clientX,angle:previewAngle(),id:e.pointerId};
});
preview.addEventListener('pointermove',e=>{
  if(grab?.id===e.pointerId)rotatePreview(grab.angle+(e.clientX-grab.x)*TAU/preview.clientWidth);
});
preview.addEventListener('lostpointercapture',()=>{grab=null;});
preview.addEventListener('keydown',e=>{
  if(e.key==='Home')draggedAngle=null;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault();rotatePreview(previewAngle()+(e.key==='ArrowLeft'?-1:1)*TAU/16);
  }
});
function renderScene(dt) {
  world.updateLight(sun,hemi,state==='menu'||reducedMotion()?0:raceTime);
  if(state==='racing'||state==='countdown'||state==='paused'){
    updatePlayerHUD(karts[0],1);
    if(GAME.mode==='2p')updatePlayerHUD(karts[1],2);
    drawMinimap();
  }
  if (state !== 'menu' && state !== 'finished') { const p=karts[0].pos;sun.position.set(p.x+45,p.y+85,p.z+35);sun.target.position.copy(p);sun.target.updateMatrixWorld(); }
  if (state === 'menu') {
    const anchor=$('garagePreview').getBoundingClientRect();
    const x=anchor.left+anchor.width/2, y=anchor.top+anchor.height/2;
    const car=karts[0].mesh, angle=previewAngle();
    const scale=Math.min(anchor.width/7.1,anchor.height/(car.userData.model===2?4.25:3.7));
    const distance=innerHeight/(2*scale*Math.tan(Math.PI*19/180));
    const target=new THREE.Vector3(0,car.userData.model===2?1.38:1.05,0).applyQuaternion(car.quaternion).add(car.position);
    const offset=new THREE.Vector3(-Math.sin(angle),.22,Math.cos(angle)).normalize().multiplyScalar(distance);
    sun.position.copy(target).add(new THREE.Vector3(-55,65,-30));sun.target.position.copy(target);sun.target.updateMatrixWorld();
    cam1.position.copy(offset.applyQuaternion(car.quaternion)).add(target);
    cam1.up.set(0,1,0).applyQuaternion(car.quaternion);
    cam1.fov=38;
    cam1.setViewOffset(innerWidth,innerHeight,innerWidth/2-x,innerHeight/2-y,innerWidth,innerHeight);
    cam1.lookAt(target);
    renderer.setScissorTest(false);renderer.setViewport(0,0,innerWidth,innerHeight);
    renderer.render(scene,cam1);return;
  }
  // 'racing' / 'countdown' / 'paused' - 暂停时不再更新相机,保持原视角
  const upd = state !== 'paused' && state !== 'finished';
  if (GAME.mode === '2p') {
    const w = innerWidth, h = innerHeight, half = Math.floor(w / 2);
    renderer.setScissorTest(true);
    renderer.setViewport(0, 0, half, h); renderer.setScissor(0, 0, half, h);
    cam1.aspect = half / h; cam1.updateProjectionMatrix(); if (upd) updateCamera(cam1, karts[0], dt);
    renderDriver(cam1,karts[0]);
    renderer.setViewport(half, 0, w - half, h); renderer.setScissor(half, 0, w - half, h);
    cam2.aspect = (w - half) / h; cam2.updateProjectionMatrix(); if (upd) updateCamera(cam2, karts[1], dt);
    renderDriver(cam2,karts[1]);
  } else {
    renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
    cam1.aspect = innerWidth / innerHeight; cam1.updateProjectionMatrix();
    if (upd) updateCamera(cam1, karts[0], dt); renderDriver(cam1,karts[0]);
  }
}

/* ============================================================
   主循环
============================================================ */
const clock = new THREE.Clock();
function gear(speed){return Math.min(6,1+Math.floor(Math.abs(speed)/13));}
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  const k=karts[0];
  const photo=state==='racing'&&GAME.mode==='1p'&&racing()&&!reducedMotion()&&
    k.lap===CFG.LAPS-1&&k.checkpoint===4&&k.speed>30&&k.roadS>world.course.length-16;
  updateSimulation(dt*(photo?.44:1));
  if(state==='racing'||state==='countdown'){
    const p=karts[0];
    const revs=(Math.abs(p.speed)-(gear(p.speed)-1)*13)/13;
    SND.engine(Math.min(1,.55*Math.abs(p.speed)/CFG.maxSpeed+.46*revs),state==='racing' && p.stunTimer<=0);
    updateAtmosphere(dt);
  }
  renderScene(dt);
}

let physicsAccumulator=0;
function updateSimulation(dt){
  if(state==='paused')return;
  if(state==='menu'||state==='finished')return;
  physicsAccumulator+=Math.min(dt,.25);
  while(physicsAccumulator+1e-9>=PHYSICS_STEP){simulateStep(PHYSICS_STEP);physicsAccumulator-=PHYSICS_STEP;}
}
function simulateStep(dt) {
  if (state === 'paused') return;

  if (state === 'countdown') {
    cdTimer -= dt;
    const n = Math.ceil(cdTimer - 0.4);
    if (n !== lastCd) { lastCd = n; if (n > 0) SND.beep(false); else SND.go(); }
    cdNum.textContent = n > 0 ? n : 'GO!';
    cdNum.style.color = n > 0 ? '#ffd23f' : '#5ce06b';
    if (cdTimer <= 0) { state = 'racing'; cdEl.classList.add('hidden'); }
  }

  if (state === 'racing' || state === 'countdown') {
    for (const k of karts) updateKart(k, dt);
    if (state === 'racing') {
      kartKartCollisions(); updateItems(dt);
      if(racing()){
        traffic.move(world.course,raceTime);
        traffic.interact(karts,raceTime,k=>{if(isHuman(k))SND.bump();});
        slipstream(dt);
      }
      updateRanks(); raceTime += dt; updateRaceExtras(dt); ghost.step(raceTime);
    }
    if (state === 'racing') {
      const humans = karts.filter(isHuman);
      if (humans.every(h => h.finished)) endRace();
    }
  } else {
    SND.engine(0, false);
  }


}

/* ============================================================
   初始化
============================================================ */
createKarts();
const ghost=createGhost(scene,karts[0]);
buildTrack(GAME.track);
resetKarts();club.previewCar();refreshTrackInfo();
CFG.LAPS = SETTINGS.laps;
syncSettingsUI();
SND.muted = SETTINGS.muted;
$('loading').classList.add('hidden');

addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  cam1.aspect = innerWidth / innerHeight; cam1.updateProjectionMatrix();
  cam2.aspect = innerWidth / innerHeight; cam2.updateProjectionMatrix();
});

animate();

export { GAME, CFG, SETTINGS, karts, state, raceTime, startGame, backToMenu, updateKart, updateRanks, world, scene, renderer, clVec, club, updateSimulation, keys, itemBoxes, bananas, shells, updateItems, kartKartCollisions, renderScene, updateCamera, cam1 };
