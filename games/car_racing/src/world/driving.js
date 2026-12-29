import * as THREE from '../../lib/three.module.js';
import { sampleRoute, roadPoint, routeProgress, wrap, hasSurface } from './course.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const approach = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));
export const PHYSICS_STEP = 1 / 120;
export const DRIFT_STAGES = [.38, .85, 1.45];
export function driftTier(charge) {
  return DRIFT_STAGES.filter(t => charge >= t).length;
}

export function resetDriver(k,course,s=0,lateral=0){
  // Fewer turns per kilometre mean fewer scoring opportunities in 90 seconds.
  k.driftScale=clamp(course.length/course.def.verts.length/450,.48,1.1);
  Object.assign(k,{routeId:'main',roadS:s,lateral,yaw:0,motion:'grounded',airTime:0,trick:false,trickAngle:0,driftHeld:false,jumpLock:0,rescueTimer:0,feedback:'',feedbackTimer:0,impactLoss:0,skillPoints:0,travel:0,lastMainProgress:wrap(s,course.length),checkpoint:1,lastSafe:{routeId:'main',s,lateral},landingCount:0,trickCount:0,rescues:0,scoredJumps:new Set(),
    driftCharge:0,driftDistance:0,drifting:false,slide:0,railTimer:0,steer:0,completedLap:false,progress:s/course.length*500});
  k.velocity=new THREE.Vector3();k.frame=sampleRoute(course.main,s);k.pos.copy(roadPoint(k.frame,lateral));
}
export function setFeedback(k,text,points=0){k.feedback=text;k.feedbackTimer=1.2;k.skillPoints=points;}
export function rescueDriver(k){
  if(k.motion==='rescue')return;
  k.motion='rescue';k.rescueTimer=.85;k.speed=0;k.boostTimer=0;k.trick=false;k.drifting=false;k.driftCharge=0;k.driftDistance=0;k.chain=0;k.combo=1;k.rescues++;
  setFeedback(k,'救援中');
}
function updateChain(k,change){
  k.chain=clamp(k.chain+change,0,6);
  k.combo=Math.min(4,1+Math.floor(k.chain/1.5));
}
function awardLanding(k,alignment){
  const scoreEligible=!k.scoredJumps.has(k.activeJump);k.scoredJumps.add(k.activeJump);
  k.landingCount++;
  if(alignment>.8){
    k.speed=Math.max(0,k.speed);k.boostTimer=Math.max(k.boostTimer,k.trick?1.15:.35);
    const points=scoreEligible?(k.trick?180:60)*(k.combo||1):0;
    k.driftScore+=points;
    if(scoreEligible)updateChain(k,.8);
    if(k.trick)k.trickCount++;
    setFeedback(k,k.trick?'特技落地 · 加速':'平稳落地',points);
  }else{k.speed*=.72;k.chain=0;k.combo=1;setFeedback(k,'落地偏斜');}
  k.trick=false;k.trickAngle=0;k.airTime=0;k.motion='grounded';k.jumpLock=.65;
}

// Local heading change per metre, positive for a bend to screen left.
export function bendAt(route, frame, distance = 18) {
  const ahead = sampleRoute(route,frame.s+distance).forward;
  return Math.atan2(ahead.dot(frame.right),ahead.dot(frame.forward))/distance;
}
function slideKart(k, input, dt, CFG, car, turn) {
  const drift = input.drift && k.speed > CFG.driftMinSpeed &&
    (Math.abs(input.steer) > .08 || k.drifting);
  if (drift) {
    if(!k.drifting)k.driftDistance=0;
    k.drifting = true;
    if (k.railTimer <= 0 && (Math.abs(k.steer)>.18 || Math.abs(turn)>.18)) {
      // Only the part of a slide spent charging in a bend earns distance.
      // Holding a full gauge, weaving on a straight and riding a rail earn none.
      if(k.driftCharge<DRIFT_STAGES.at(-1)&&Math.abs(k.slide)>.055&&turn*k.slide<0)
        k.driftDistance+=dt*k.speed*clamp((Math.abs(turn)-.09)*3,0,1);
      k.driftCharge = Math.min(DRIFT_STAGES.at(-1), k.driftCharge + dt * (1 + Math.max(0, -turn*k.steer)));
    }
  } else if(k.drifting) {
    const tier = driftTier(k.driftCharge);
    if (tier) {
      // Releasing after straightening the wheel rewards a clean exit.
      const clean=!input.steer && k.railTimer<=0 && Math.abs(k.slide)>.09;
      const burst=CFG.boostTime[tier]*(car.boost??1)+(clean?.18:0);
      k.boostTimer=Math.max(k.boostTimer,burst);
      // Releasing both keys while still crossing lanes at speed is not a clean line.
      const settled=clean&&Math.abs(Math.sin(k.yaw)*k.speed)<4;
      const points=input.drift?0:Math.round(k.driftDistance*k.driftScale*(settled?3.5:1.8)*k.combo);
      k.driftScore+=points;
      if(points)updateChain(k,k.driftDistance/(settled?32:48));
      setFeedback(k,(clean?'出弯喷射':'漂移喷射')+' · '+tier+' 档',points);
    }
    k.drifting=false;
    k.driftCharge=0;
    k.driftDistance=0;
  }
  // Steering controls slip relative to the road. Releasing the wheel straightens
  // the car, without erasing its lane. Countersteering corrects a slide.
  const lateralSpeed = (drift ? 11 : 15) * car.grip;
  const steering = Math.min(.55, lateralSpeed / Math.max(12,Math.abs(k.speed)));
  const slip = (k.steer + turn * (drift ? .68 : .5)) * steering;
  const inertia=car.slip??1;
  k.yaw = approach(k.yaw,slip,(drift?7:13)/inertia,dt);
  k.slide = approach(k.slide,drift ? .37 * inertia * (k.steer - .45*turn) : 0,9/inertia,dt);
}
function rails(k, route) {
  const edge = route.width - 1.52;
  if(Math.abs(k.lateral)<=edge)return;
  const side = Math.sign(k.lateral);
  k.driftDistance=0;k.chain=0;k.combo=1;
  if (k.railTimer<=0 && k.speed>15 && side*k.yaw<-.045) {
    k.impactLoss=Math.round(k.speed*.18*3.6);
    k.speed*=.82;k.boostTimer=0;k.driftCharge=0;k.slide=0;
    k.railTimer=.55;
    setFeedback(k,'擦碰护栏');
  }
  k.lateral=side*edge;
  if (k.yaw*side*k.speed<0) k.yaw=side*Math.sign(k.speed)*.055;
}
function airborne(k,route,pressed,dt) {
  k.airTime+=dt;
  if(pressed&&!k.trick&&k.airTime>.045){k.trick=true;setFeedback(k,'空中特技');}
  if(k.trick)k.trickAngle=Math.min(Math.PI*2,k.trickAngle+dt*11);
  // Keep the launch deck's route through overpasses. Gravity acts in world Y,
  // with limited lateral air control relative to the receiving road.
  k.velocity.y-=26*dt;
  k.roadS=wrap(k.roadS+k.speed*dt,route.length);
  k.yaw=approach(k.yaw,k.steer*.16,5,dt);
  k.lateral=clamp(k.lateral-Math.sin(k.yaw)*k.speed*dt,-route.width+1,route.width-1);
  const frame=k.frame=sampleRoute(route,k.roadS), floor=roadPoint(frame,k.lateral);
  const y=k.pos.y+k.velocity.y*dt;
  k.pos.copy(floor);k.pos.y=y;
  if(k.airTime>.12 && y<=floor.y+.08 && k.velocity.y<frame.forward.y*k.speed && hasSurface(route,k.roadS)){
    k.pos.copy(floor);
    awardLanding(k,Math.cos(k.yaw+k.slide));
    rails(k,route);
  }else if(k.airTime>4 || y<floor.y-16)rescueDriver(k);
}

export function stepDriver(k,course,input,dt,settings){
  const {CFG,car={speed:1,accel:1,grip:1},maxMul=1,accelMul=1}=settings;
  k.feedbackTimer=Math.max(0,k.feedbackTimer-dt);k.jumpLock=Math.max(0,k.jumpLock-dt);k.boostTimer=Math.max(0,k.boostTimer-dt);
  k.railTimer=Math.max(0,k.railTimer-dt);
  const pressed=input.drift&&!k.driftHeld;k.driftHeld=!!input.drift;
  if(k.motion==='rescue'){
    k.rescueTimer-=dt;
    if(k.rescueTimer<=0){const safe=k.lastSafe;k.routeId=safe.routeId;k.roadS=safe.s;k.lateral=clamp(safe.lateral,-3,3);k.yaw=k.slide=0;k.speed=18;k.motion='grounded';k.jumpLock=.2;k.airTime=0;setFeedback(k,'回到赛道');}
    else return;
  }
  let route=course.routes[k.routeId],frame=sampleRoute(route,k.roadS);
  if(k.stunTimer>0){
    k.stunTimer=Math.max(0,k.stunTimer-dt);k.speed*=Math.exp(-1.35*dt);
    input={throttle:0,brake:0,steer:0,drift:false};
  }
  // Release or countersteer promptly without making initial turn-in twitchy.
  const correcting=!input.steer||input.steer*k.steer<0;
  k.steer=approach(k.steer,input.steer,CFG.steerLerp*(correcting?1.45:1),dt);
  if(k.motion==='airborne'){
    airborne(k,route,pressed,dt);
  }else{
    const boost=k.boostTimer>0;
    const top=(boost?CFG.boostMaxSpeed:CFG.maxSpeed)*car.speed*maxMul;
    if(input.throttle&&!input.brake&&k.speed<top)k.speed=Math.min(top,k.speed+CFG.accel*car.accel*accelMul*dt*(boost?2.2:1));
    if(input.brake)k.speed-=CFG.brake*dt;
    if(!input.throttle&&!input.brake)k.speed*=Math.exp(-CFG.drag*dt);
    if(k.speed>top)k.speed=Math.max(top,k.speed-22*dt);
    const magnetic=route.magnet&&k.roadS>=route.magnet.start&&k.roadS<=route.magnet.end;
    k.speed-=frame.forward.y*CFG.gravitySlope*dt*(magnetic?.35:1);
    k.speed=clamp(k.speed,-CFG.reverseMax,CFG.boostMaxSpeed*car.speed+12);
    const turn=clamp(bendAt(route,frame)*k.speed/CFG.turnRate,-1,1);
    // Preserve a streak on long straights. Missing corners costs momentum.
    updateChain(k,-Math.abs(turn)*dt*.52);
    slideKart(k,input,dt,CFG,car,turn);
    // An inside line saves distance. Both effects are capped near hairpins.
    const line=1+clamp(turn*k.lateral*.022,-.11,.11);
    const oldS=k.roadS, previousRoute=route;
    k.roadS+=k.speed*Math.cos(k.yaw)*line*dt;
    k.lateral-=Math.sin(k.yaw)*k.speed*dt;
    const branch=course.routes.shortcut;
    if(k.routeId==='main'&&branch&&oldS<=branch.entry+6&&k.roadS>=branch.entry&&k.lateral*branch.side>2.15){
      k.routeId='shortcut';k.roadS=Math.max(0,k.roadS-branch.entry);route=branch;
      k.lateral=clamp(k.lateral,-branch.width+1.52,branch.width-1.52);
      setFeedback(k,'切入捷径');
    }
    if(!route.closed&&k.roadS>=route.length){
      k.roadS=route.exit+(k.roadS-route.length);k.routeId='main';route=course.main;
    }
    if(route.closed)k.roadS=wrap(k.roadS,route.length);
    else if(k.roadS<0){k.roadS=route.entry+k.roadS;k.routeId='main';route=course.main;}
    frame=sampleRoute(route,k.roadS);k.frame=frame;
    rails(k,route);
    k.pos.copy(roadPoint(frame,k.lateral));
    const jump=route===previousRoute&&route.jumps.find(j=>oldS<j.s&&k.roadS>=j.s);
    if(jump&&k.jumpLock<=0&&k.speed>8){
      k.activeJump=String(k.lap)+':'+route.id+':'+route.jumps.indexOf(jump);
      k.motion='airborne';k.airTime=0;k.trick=false;k.drifting=false;k.driftCharge=0;k.driftDistance=0;
      k.velocity.y=frame.forward.y*k.speed+jump.power+k.speed*.045;
      k.pos.addScaledVector(frame.up,.2);setFeedback(k,'腾空 · 点按 Shift 翻转');
    }else if(!hasSurface(route,k.roadS)&&k.motion==='grounded'){rescueDriver(k);}
    if(k.motion==='grounded'&&hasSurface(route,k.roadS)&&!route.jumps.some(j=>Math.abs(j.s-k.roadS)<35))k.lastSafe={routeId:k.routeId,s:k.roadS,lateral:k.lateral};
  }
  const mainProgress=routeProgress(course,k.routeId,k.roadS);
  let delta=mainProgress-k.lastMainProgress;
  if(delta<-course.length/2)delta+=course.length;if(delta>course.length/2)delta-=course.length;
  if(k.motion!=='rescue'&&delta>0&&delta<100){
    const previous=k.lastMainProgress;
    if(k.checkpoint<=3&&previous<k.checkpoint*course.length/4&&mainProgress>=k.checkpoint*course.length/4)k.checkpoint++;
    if(k.checkpoint===4&&previous>course.length*.9&&mainProgress<course.length*.1){k.lap++;k.checkpoint=1;k.completedLap=true;}
  }
  k.travel+=delta;k.lastMainProgress=mainProgress;
  k.segIndex=Math.floor(mainProgress/course.length*500)%500;
  const beforeStart=k.checkpoint===1 && mainProgress>course.length*.75;
  k.progress=(k.lap+mainProgress/course.length-(beforeStart?1:0))*500;
}
