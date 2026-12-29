import * as THREE from 'three';

// One best line per course and tune. Store 10 poses per second, independently
// from the game profile so a full browser cache can't prevent a time save.
const HZ=10, LIMIT=HZ*240;
function pose(k) {
  const p=k.mesh.position,q=k.mesh.quaternion;
  return [p.x,p.y,p.z,q.x,q.y,q.z,q.w,k.progress].map((v,i)=>Math.round(v*(i>=3&&i<7?1000:100)));
}

export function createGhost(scene,driver) {
  const car=new THREE.Group();
  car.name='个人最佳圈';
  const material=new THREE.MeshBasicMaterial({color:0x58f7ff,transparent:true,opacity:.38,depthWrite:false});
  scene.add(car);car.visible=false;
  let key=null, best=null, frames=[];
  const a=new THREE.Vector3(), b=new THREE.Vector3(), rot=new THREE.Quaternion();

  function start(recordKey,record){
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
    frames.push(pose(driver));
    if(!record)return;
    try{
      const saved=JSON.parse(localStorage.getItem(key));
      if(saved?.time===record && Array.isArray(saved.poses) && saved.poses.length<=LIMIT &&
          saved.poses.length>=2 && saved.poses.every(p=>Array.isArray(p)&&p.length===8&&p.every(Number.isFinite)))best=saved.poses;
    }catch{ /* Storage can be unavailable. */ }
  }
  function step(t){
    if(!key)return;
    const frame=t*HZ;
    if(frame+1e-7>=frames.length && frames.length<LIMIT)frames.push(pose(driver));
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
      try{localStorage.setItem(key,JSON.stringify({time,poses:frames}));available=true;}catch{ /* Optional replay. */ }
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
