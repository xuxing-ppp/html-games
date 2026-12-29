import * as THREE from 'three';
import { M } from './kart.js';
import { sampleRoute, roadPoint, roadQuaternion } from './course.js';

const matte=color=>new THREE.MeshLambertMaterial({color});
const lit=color=>new THREE.MeshBasicMaterial({color});
function beam(group,mat,a,b,width,depth=width){
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(width,depth,a.distanceTo(b)+.04),mat);
  mesh.position.copy(a).lerp(b,.5);mesh.lookAt(b);group.add(mesh);
}
function bridge(group,route,start,end){
  const steel=matte(0xe8442d),shade=matte(0x982430),ivory=lit(0xffebbe), cable=matte(0xff9963);
  const point=(s,x,y)=>roadPoint(sampleRoute(route,s),x,y);
  for(const s of [start,end]){
    const frame=sampleRoute(route,s), tower=new THREE.Group();
    tower.position.copy(frame.pos);tower.quaternion.copy(roadQuaternion(frame));
    for(const x of [-10.6,10.6]){
      tower.add(M(new THREE.BoxGeometry(2.8,65,3),steel,x,1,0));
      tower.add(M(new THREE.BoxGeometry(3.35,1.8,3.4),shade,x,27,0));
      tower.add(M(new THREE.BoxGeometry(1.6,.43,1.6),ivory,x,33.6,0));
      for(const y of [10,21,31])tower.add(M(new THREE.BoxGeometry(3.05,.46,3.15),ivory,x,y,0));
    }
    for(const y of [16,26]){
      tower.add(M(new THREE.BoxGeometry(22,2.2,2.56),steel,0,y,0));
      tower.add(M(new THREE.BoxGeometry(19,.34,2.6),shade,0,y-.9,0));
    }
    for(let i=-2;i<2;i++)beam(tower,steel,new THREE.Vector3(i*4.8,18,0),new THREE.Vector3((i+1)*4.8,24,0),.82);
    group.add(tower);
  }
  const step=(end-start)/16;
  for(const x of [-10.1,10.1]){
    let last;
    for(let i=-6;i<=22;i++){
      const s=start+i*step;
      const h=i<0?32+i*4.9:i>16?32-(i-16)*4.9:6+26*((i-8)/8)**2;
      const top=point(s,x,h);
      if(last)beam(group,steel,last,top,.5);
      beam(group,cable,point(s,x,0),top,.14);
      last=top;
    }
    for(let i=-5;i<21;i++)beam(group,steel,point(start+i*step,x,-.7),point(start+(i+1)*step,x,-.7),2.4,1.4);
  }
}
function tunnel(group,route,start,length){
  const concrete=matte(0x263754),arch=matte(0x131b36), cyan=lit(0x61f4ff),red=lit(0xff4593),white=lit(0xfff9d3);
  for(let i=0;i<length;i+=6){
    const f=sampleRoute(route,start+i),g=new THREE.Group();
    g.position.copy(f.pos);g.quaternion.copy(roadQuaternion(f));
    const box=(mat,w,h,d,x,y,z=0,a=0)=>{const b=M(new THREE.BoxGeometry(w,h,d),mat,x,y,z);b.rotation.z=a;g.add(b);};
    box(concrete,23,1,7,0,12.4);
    box(arch,21,.8,1,0,11.5);
    for(const side of [-1,1]){
      box(concrete,1,15,7,side*11,5);
      box(arch,1.36,12,1,side*10.5,5);
      box(arch,1.6,5.5,7,side*9.5,10,0,side*.79);
      box(i%24===0?red:cyan,.26,6.5,.22,side*9.7,4.25);
      box(i%24===0?red:cyan,.26,5,.22,side*8,9.2,0,side*.78);
      box(white,.42,.32,5.36,side*4.8,11);
      box(i%24===0?cyan:red,.15,.28,6.04,side*9.5,2);
    }
    group.add(g);
  }
}
export function landmarks(course,group){
  if(course.index===8)bridge(group,course.main,39,121);
  if(course.index===9)tunnel(group,course.main,78,144);
  if(course.index===1)tunnel(group,course.main,206,240);
}

// Daytime circuits move from daylight into dusk, blue hour and dawn.
// Interpolate the existing dome's vertex colours without replacing its geometry.
export function daylight(dome,theme) {
  const day=new THREE.Color(theme.fog),dusk=new THREE.Color(0xff9c77),night=new THREE.Color(0x334874);
  const warm=new THREE.Color(0xff9564), cool=new THREE.Color(0x91aeff);
  const {position,color}=dome.geometry.attributes;
  const original=color.array.slice(),sunset=[],moonlight=[];
  for(let i=0;i<position.count;i++){
    const t=THREE.MathUtils.clamp(position.getY(i)/380,0,1);
    dusk.clone().lerp(new THREE.Color(0x663974),t).toArray(sunset,i*3);
    night.clone().lerp(new THREE.Color(0x080f32),t).toArray(moonlight,i*3);
  }
  let last=-1;
  return (scene,sun,hemi,seconds)=>{
    const phase=seconds%94;
    const value=phase<12?0:phase<52?(phase-12)/20:phase<64?2:(94-phase)/15;
    if(value===last)return;
    last=value;
    const a=Math.min(value,1),b=Math.max(0,value-1);
    for(let i=0;i<original.length;i++)color.array[i]=original[i]*(1-a)+sunset[i]*(a-b)+moonlight[i]*b;
    color.needsUpdate=true;
    scene.fog.color.copy(day).lerp(dusk,a).lerp(night,b);
    sun.color.setHex(0xffeed0).lerp(warm,a).lerp(cool,b);
    sun.intensity=2.25-b*1.5;
    hemi.intensity=1.75-a*.22-b*.56;
    hemi.color.setHex(theme.hemiSky).lerp(cool,a*.36+b*.58);
  };
}
