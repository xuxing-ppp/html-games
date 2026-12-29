import * as THREE from 'three';
import { M } from './kart.js';
import { roadQuaternion, roadPoint, sampleRoute, hasSurface } from './course.js';
import { bendAt } from './driving.js';

const TAU=Math.PI*2;
const matte=color=>new THREE.MeshLambertMaterial({color,flatShading:true});
const bright=color=>new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide});

export function skyDome(theme) {
  const night=theme.stars||theme.decor==='city'||theme.lavaGlow;
  const hazy=new THREE.Color(theme.fog), blue=new THREE.Color(theme.sky);
  const high=night?blue.clone().multiplyScalar(.23):new THREE.Color(theme.decor==='palm'?0x006dda:0x307dd9);
  const geo=new THREE.SphereGeometry(1900,32,40);
  const v=geo.attributes.position,colors=[];
  for(let i=0;i<v.count;i++) {
    const h=Math.max(0,v.getY(i)/1900);
    const color=hazy.clone().lerp(blue,Math.min(1,h*3.8)).lerp(high,Math.min(1,h*1.65));
    colors.push(color.r,color.g,color.b);
  }
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  const dome=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide,fog:false,depthWrite:false,toneMapped:false}));
  dome.renderOrder=-2;
  dome.onBeforeRender=(_renderer,_scene,camera)=>{
    dome.position.copy(camera.position);dome.updateMatrixWorld();
  };
  dome.frustumCulled=false;
  return dome;
}

// One coloured strip per edge, including the vertical face of the barrier.
export function borders(route,group,theme) {
  const panels=[],colors=[];
  function quad(a,b,c,d,color) {
    const col=new THREE.Color(color);
    for (const v of [a,b,c,b,d,c]) {
      panels.push(v.x,v.y,v.z);colors.push(col.r,col.g,col.b);
    }
  }
  const width=route.width, count=Math.ceil(route.length/2);
  let prev=sampleRoute(route,0);
  for(let i=1;i<=count;i++){
    const f=sampleRoute(route,route.length*i/count);
    if(hasSurface(route,(f.s+prev.s)*.5))for (const side of [-1,1]) {
      const segment=(x,y,u,v,col)=>quad(roadPoint(prev,side*x,y),roadPoint(f,side*x,y),roadPoint(prev,side*u,v),roadPoint(f,side*u,v),col);
      const primary=route.closed?theme.curbA:0xffc42d;
      segment(width-1,.052,width-.81,.052,0xfff9ed);
      segment(width-.78,.065,width+.24,.085,i%4<2?primary:theme.curbB);
      segment(width+.24,.07,width+1,.07,0x303b52);
      // Gaps through the barriers at a fork allow either line.
      if(route.closed && !route.forkZones?.some(([a,b])=>f.s>=a&&f.s<=b)) {
        segment(width+.44,-.8,width+.44,.72,0x1f314c);
        segment(width+.44,.72,width+.74,.72,0xeef0dc);
        segment(width+.43,.23,width+.43,.53,i%12<9?0x748eac:primary);
      }
    }
    prev=f;
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(panels,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
  mesh.receiveShadow=true;group.add(mesh);
}

export function cornerSigns(route,group) {
  const dark=bright(0x101d36),gold=bright(0xffba1c);
  for(let s=25;s<route.length-25;s+=14){
    const f=sampleRoute(route,s);
    const bend=bendAt(route,f,13);
    if(Math.abs(bend)<.009||f.up.y<.8||route.forkZones?.some(([a,b])=>s>a&&s<b))continue;
    const side=-Math.sign(bend);
    const sign=new THREE.Group();
    sign.position.copy(roadPoint(f,side*10.1,1.96));
    sign.quaternion.copy(roadQuaternion(f));sign.rotateY(side*.66);
    sign.add(M(new THREE.BoxGeometry(3.7,2.25,.15),dark,0,0,0));
    sign.add(M(new THREE.BoxGeometry(.18,1.4,.18),dark,0,-1.6,0));
    for(const x of [-.8,.8])for(const y of [-1,1]){
      const bar=M(new THREE.BoxGeometry(1.27,.43,.1),gold,x,y*.4,-.1);
      bar.rotation.z=side*y*.8;sign.add(bar);
    }
    group.add(sign);
  }
}

// A little archipelago under the causeway, with layered reefs and whitecaps.
export function coast(group,makePalm) {
  let state=2409;
  const random=()=>((state=state*16807%2147483647)/2147483647);
  const shore=matte(0xfed18d),reef=bright(0x42dfda),foam=bright(0xc5fff4),green=matte(0x76bc63);
  for(let i=0;i<19;i++){
    const angle=TAU*i/19, r=i<8?300+random()*70:310+random()*120;
    const x=r*Math.cos(angle),z=r*Math.sin(angle),size=22+random()*40;
    const island=new THREE.Group();island.position.set(x,0,z);
    for(const [k,h,m] of [[1.27,.12,reef],[1.08,.24,foam],[1,2.1,shore],[.74,3.3,green]]){
      island.add(M(new THREE.CylinderGeometry(size*k*.93,size*k,h,12),m,0,h/2,0));
    }
    const height=18+random()*50;
    const bluff=matte([0x418686,0x397b84,0x629b87][i%3]);
    island.add(M(new THREE.CylinderGeometry(size*.17,size*.56,height,7),bluff,0,height/2,0));
    island.add(M(new THREE.CylinderGeometry(size*.14,size*.19,3,7),green,0,height+1,0));
    for(let j=0;j<6;j++){
      const tree=makePalm(Math.cos(j)*size*.7,Math.sin(j)*size*.7);tree.position.y=1.4;island.add(tree);
    }
    group.add(island);
  }
  for(let i=0;i<580;i++){
    const wave=M(new THREE.BoxGeometry(2+random()*11,.09,.45),foam,random()*750-375,.04,random()*750-375);
    group.add(wave);
  }
  for(let i=0;i<13;i++) {
    const a=i*TAU/13, boat=new THREE.Group();
    boat.position.set(Math.cos(a)*260,0,Math.sin(a)*224);
    boat.rotation.y=a*.75;
    boat.add(M(new THREE.CylinderGeometry(3.3,2,1.7,6),matte(0xf8f0da),0,.68,0));
    boat.add(M(new THREE.CylinderGeometry(.1,.16,14,6),matte(0x30486e),0,7,0));
    for(const side of [-1,1]){
      const shape=new THREE.Shape();shape.moveTo(.25*side,2.3);shape.lineTo(.25*side,side>0?14:10);
      shape.lineTo(side*5,2.3);shape.closePath();
      boat.add(new THREE.Mesh(new THREE.ShapeGeometry(shape),bright(side>0?0xff6746:0xfff9e0)));
    }
    group.add(boat);
  }
  // Coastal lighthouse.
  const tower=new THREE.Group();tower.position.set(-84,0,-238);
  tower.add(M(new THREE.CylinderGeometry(17,26,7,10),shore,0,3,0));
  for(let i=0;i<6;i++)tower.add(M(new THREE.CylinderGeometry(7-i*.5,7.5-i*.5,8,12),matte(i%2?0xff5138:0xfff3d6),0,10+i*8,0));
  tower.add(M(new THREE.CylinderGeometry(7,7,1.7,12),matte(0x16385b),0,54,0));
  tower.add(M(new THREE.CylinderGeometry(4,4,6,12),bright(0xffe97a),0,57,0));
  tower.add(M(new THREE.ConeGeometry(6,5,12),matte(0xe33838),0,62,0));
  group.add(tower);
}

// Keep the skyline close enough to read from the cockpit on long circuits.
// Only use sites outside the road's footprint, including bridges and shortcuts.
export function roadside(course,group,theme,makeDecor) {
  const route=course.main;
  const sites=Object.values(course.routes).flatMap(r=>r.samples.filter((_,i)=>i%3===0));
  const green=matte(0x317858),stone=matte(0xc86843),sand=matte(0xfda766),snow=matte(0xfafdfd);
  const grass=matte(0x67af4e),bark=matte(0x9b6539),basalt=matte(0x502933),magma=bright(0xff5213);
  const caps=[matte(0xf93e41),matte(0xff8122)];
  for(let i=0;i<Math.floor(route.length/32);i++){
    const f=sampleRoute(route,14+i*32);
    const p=roadPoint(f,(i%2?-1:1)*(38+(i*13%35)));
    if(sites.some(s=>(s.pos.x-p.x)**2+(s.pos.z-p.z)**2<32**2))continue;
    const h=f.pos.y+12+i*43%38;
    const g=new THREE.Group();g.position.set(p.x,0,p.z);
    if(theme.decor==='pine'){
      g.add(M(new THREE.ConeGeometry(22,h,6),matte(0x6590b0),0,h/2,0));
      g.add(M(new THREE.ConeGeometry(10,h*.42,6),snow,0,h*.79,0));
      g.add(makeDecor(theme,15,0));
    } else if(theme.decor==='rock' || theme.decor==='cactus'){
      const lava=theme.decor==='rock';
      g.add(M(new THREE.CylinderGeometry(11,21,h,7),lava?basalt:stone,0,h/2,0));
      for(const band of [.47,.74,.95]){
        const radius=21-10*band;
        g.add(M(new THREE.CylinderGeometry(radius+.1,radius+1.4,3,7),lava?magma:sand,0,band*h,0));
      }
      if(lava){
        const fire=M(new THREE.OctahedronGeometry(4),magma,0,h+7,0);
        fire.scale.y=2;g.add(fire);
      }
    } else if(theme.decor==='crystal'){
      const prism=M(new THREE.OctahedronGeometry(6),bright(i%3?0x4f7bff:0xfa6dbe),0,h,0);
      prism.scale.y=2;g.add(prism);
      const orbit=M(new THREE.TorusGeometry(13,.38,5,26),bright(0x9be7ff),0,h,0);
      orbit.rotation.x=1+i%3*.26;g.add(orbit);
    } else if(course.index===1) {
      g.add(M(new THREE.CylinderGeometry(3,4,h*.69,8),matte(0xfde0a4),0,h*.34,0));
      g.add(M(new THREE.SphereGeometry(12,10,6,0,TAU,0,Math.PI/2),caps[i%2],0,h*.66,0));
      for(let j=0;j<5;j++)g.add(M(new THREE.SphereGeometry(2.4,7,5),snow,Math.sin(j*TAU/5)*9,h*.66+6,Math.cos(j*TAU/5)*9));
    } else {
      g.add(M(new THREE.DodecahedronGeometry(24,0),grass,0,2,0));
      for(let j=0;j<3;j++){
        const x=(j-1)*9,y=24+j*4;
        g.add(M(new THREE.CylinderGeometry(1,1.6,16,6),bark,x,23,0));
        g.add(M(new THREE.DodecahedronGeometry(10,0),j===1?grass:green,x,y+4,0));
      }
    }
    group.add(g);
  }
}
