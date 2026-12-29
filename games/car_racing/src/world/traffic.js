import * as THREE from 'three';
import { M } from './kart.js';
import { sampleRoute, roadPoint, roadQuaternion, wrap } from './course.js';
import { setFeedback } from './driving.js';

function obstacle(truck,index){
  const g=new THREE.Group();
  const body=new THREE.MeshLambertMaterial({color:truck?[0x2d7ac3,0xf7b13e,0x1aad92][index%3]:0xff4610});
  const rubber=new THREE.MeshLambertMaterial({color:0x131a27});
  const reflect=new THREE.MeshBasicMaterial({color:0xfff7da});
  const stop=new THREE.MeshBasicMaterial({color:0xff1646});
  const box=(mat,w,h,d,x,y,z,a=0)=>{
    const mesh=M(new THREE.BoxGeometry(w,h,d),mat,x,y,z);
    mesh.rotation.z=a;g.add(mesh);
  };
  if(truck){
    box(body,3.45,2.75,5,0,2.06,-.6);
    box(body,3.3,1.45,1.8,0,1.4,2.6);
    box(rubber,3.1,.95,1.53,0,2.56,2.6);
    box(rubber,3.48,.32,6.5,0,.67,0);
    box(reflect,.08,2.24,.1,0,2.23,-3.1);
    for(const x of [-1.3,1.3]){
      for(const z of [-1.98,2.27])box(rubber,.69,1.18,1.13,x,.59,z);
      box(stop,.54,.31,.14,x,1.02,-3.13);
      box(reflect,.56,.27,.14,x,1.5,3.52);
      box(reflect,1.07,.17,.14,x*.61,2.51,-3.16,x*.51);
    }
  }else{
    box(rubber,5.24,.5,1.3,0,.25,0);
    box(body,5.16,1.48,1,0,1.22,0);
    for(let i=-2;i<=2;i++)box(reflect,.49,1.45,1.03,i,1.22,0,-.36);
    for(const x of [-2,2])box(stop,.47,.42,.4,x,2.16,0);
  }
  return g;
}

export function createTraffic(scene,clearGenerated) {
  const group=new THREE.Group();scene.add(group);
  const objects=[];
  function reset(course,enabled){
    clearGenerated(group);objects.length=0;group.visible=enabled;
    if(!enabled)return;
    const truck=[1,9].includes(course.index);
    const locations=truck?[165,475,810,1160]:({3:[535,2050,4225],7:[590,1980,4430],10:[165,505,1160],11:[140,450,895]}[course.index]||[]);
    locations.forEach((start,i)=>{
      const mesh=obstacle(truck,i);group.add(mesh);
      objects.push({mesh,truck,start,s:start,lane:0,hits:new WeakMap()});
    });
    move(course,0);
  }
  function move(course,time){
    for(const [i,obj] of objects.entries()){
      if(obj.truck){
        obj.s=wrap(obj.start+time*(17+i%2*4),course.length);
        obj.lane=(i%2?1:-1)*3.9;
      }else obj.lane=4.75*Math.sin(i*3+time*1.08);
      const f=sampleRoute(course.main,obj.s);
      // Float over the launch gap along the main road, never on the shortcut.
      const jump=obj.truck&&course.main.jumps.find(j=>obj.s>=j.s&&obj.s<j.s+16);
      const h=jump?.s?Math.sin((obj.s-jump.s)*Math.PI/16)*1.8:0;
      obj.mesh.position.copy(roadPoint(f,obj.lane,h));obj.mesh.quaternion.copy(roadQuaternion(f));
    }
  }
  function ahead(k,course,range){
    if(k.routeId!=='main')return;
    for(const obj of objects){
      const distance=wrap(obj.s-k.roadS,course.length);
      if(distance>0&&distance<range)return obj;
    }
  }
  function interact(karts,time,onHit){
    for(const obj of objects)for(const k of karts){
      if(!k.mesh.visible||k.finished||k.routeId!=='main'||k.motion!=='grounded'||time<obj.hits.get(k))continue;
      const separation=k.lateral-obj.lane;
      if(Math.abs(separation)>(obj.truck?3.05:3.86)||Math.abs(k.roadS-obj.s)>(obj.truck?5.2:2.72)||
        k.pos.distanceToSquared(obj.mesh.position)>42)continue;
      obj.hits.set(k,time+1.25);
      const side=Math.sign(separation)||-Math.sign(obj.lane)||1;
      k.lateral=THREE.MathUtils.clamp(k.lateral+side*1.75,-6.95,6.95);
      k.speed*=1-.33/k.spec.mass;
      k.boostTimer=k.driftCharge=0;k.bump=.34;
      setFeedback(k,obj.truck?'碰到慢车':'碰到路障');
      onHit(k);
    }
  }
  return {group,reset,move,ahead,interact};
}
