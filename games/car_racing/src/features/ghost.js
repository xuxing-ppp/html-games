import * as THREE from 'three';
import { roadPoint, sampleRoute } from '../world/course.js';

// One best line per course and tune. Store 10 poses per second, independently
// from the game profile so a full browser cache can't prevent a time save.
const HZ=10, LIMIT=HZ*240;
function pose(p,q,progress) {
  return [p.x,p.y,p.z,q.x,q.y,q.z,q.w,progress].map((v,i)=>Math.round(v*(i>=3&&i<7?1000:100)));
}

// The coast shortcut changed elevation. Reproject only off-surface samples in
// the fork, preserving the recorded lateral line, steering and finish time.
function alignCoastReplay(poses,course){
  const branch=course.routes.shortcut;
  for(let i=0;i<poses.length;i++){
    const p=poses[i], progress=p[7]/100, s=progress*course.length/500;
    if(s<=branch.entry||s>=branch.exit)continue;
    const pos=new THREE.Vector3().fromArray(p).multiplyScalar(.01);
    const main=sampleRoute(course.main,s), offset=pos.clone().sub(main.pos);
    const quaternion=new THREE.Quaternion().fromArray(p,3).normalize();
    const up=new THREE.Vector3(0,1,0).applyQuaternion(quaternion);
    // The roads overlap at the fork. Keep banked main-road poses and jumps
    // directly above the main cross-section, allowing for storage rounding.
    const height=offset.dot(main.up);
    if(Math.abs(height)<.025&&up.distanceTo(main.up)<.004)continue;
    if(height>.025&&Math.abs(offset.x*main.right.z-offset.z*main.right.x)<.04)continue;
    const frame=sampleRoute(branch,branch.length*(s-branch.entry)/(branch.exit-branch.entry));
    const lateral=pos.clone().sub(frame.pos).dot(frame.right);
    const position=roadPoint(frame,lateral);
    if(Math.abs(lateral)>branch.width||position.distanceTo(pos)<.025)continue;
    quaternion.premultiply(new THREE.Quaternion().setFromUnitVectors(up,frame.up));
    poses[i]=pose(position,quaternion,progress);
  }
}

export function createGhost(scene,driver) {
  const car=new THREE.Group();
  car.name='个人最佳圈';
  const material=new THREE.MeshBasicMaterial({color:0x58f7ff,transparent:true,opacity:.38,depthWrite:false});
  scene.add(car);car.visible=false;
  let key=null, best=null, frames=[];
  const a=new THREE.Vector3(), b=new THREE.Vector3(), rot=new THREE.Quaternion();
  const capture=()=>frames.push(pose(driver.mesh.position,driver.mesh.quaternion,driver.progress));

  function start(recordKey,record,course){
    key=recordKey?'ghost:'+recordKey:null;car.visible=false;best=null;frames=[];
    if(!key)return;
    car.clear();
    for(const part of driver.mesh.children){
      if(part.isMesh && part!==driver.mesh.userData.shadow){
        const mesh=new THREE.Mesh(part.geometry,material);
        mesh.position.copy(part.position);mesh.quaternion.copy(part.quaternion);mesh.scale.copy(part.scale);
        car.add(mesh);
      }
    }
    capture();
    if(!record)return;
    try{
      const saved=JSON.parse(localStorage.getItem(key));
      if(saved?.time===record && Array.isArray(saved.poses) && saved.poses.length<=LIMIT &&
          saved.poses.length>=2 && saved.poses.every(p=>Array.isArray(p)&&p.length===8&&p.every(Number.isFinite))){
        best=saved.poses;
        if(saved.version==null&&course.index===8&&course.routes.shortcut)alignCoastReplay(best,course);
      }
    }catch{ /* Storage can be unavailable. */ }
  }
  function step(t){
    if(!key)return;
    const frame=t*HZ;
    if(frame+1e-7>=frames.length && frames.length<LIMIT)capture();
    if(!best)return;
    const index=Math.floor(frame),f=frame-index;
    const p=best[index],q=best[index+1];
    if(!p||!q){car.visible=false;return;}
    car.position.lerpVectors(a.fromArray(p),b.fromArray(q),f).multiplyScalar(.01);
    car.quaternion.fromArray(p,3).normalize().slerp(rot.fromArray(q,3).normalize(),f);
    // A faster line may pass straight through this non-colliding car.
    const relative=a.copy(car.position).sub(driver.pos);
    car.visible=relative.lengthSq()>18 && relative.dot(driver.frame.forward)>0;
  }
  function finish(time,isRecord){
    let available=!!best&&!isRecord;
    if(key && isRecord && time*HZ<LIMIT&&frames.length>=2){
      try{localStorage.setItem(key,JSON.stringify({version:2,time,poses:frames}));available=true;}catch{ /* Optional replay. */ }
    }
    start(null);
    return available;
  }
  function lead(t,length){
    if(!best)return null;
    const index=Math.min(t*HZ,best.length-1),i=Math.floor(index);
    const progress=THREE.MathUtils.lerp(best[i][7],best[Math.min(i+1,best.length-1)][7],index-i)/100;
    return Math.round((driver.progress-progress)*length/500);
  }
  return {start,step,finish,lead};
}
