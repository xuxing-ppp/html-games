import * as THREE from 'three';

export function M(geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x,y,z);
  return m;
}

// Octagonal sections lofted from the floor up. Each row gives the height,
// half width, rear, nose and corner cut. A short bonnet leaves room for the
// headlights to wrap around under its lip.
function shell(rows) {
  const vertices=[], indices=[];
  for(const [y,w,back,front,cut] of rows) {
    for (const [x,z] of [[w-cut,back],[w,back+cut],[w,front-cut],[w-cut,front],
                         [-w+cut,front],[-w,front-cut],[-w,back+cut],[-w+cut,back]])
      vertices.push(x,y,z);
  }
  for(let i=0;i<rows.length-1;i++)for(let n=0;n<8;n++){
    const a=i*8+n, b=i*8+(n+1)%8;
    indices.push(a,a+8,b,b,a+8,b+8);
  }
  const end=vertices.length/3-8;
  for(let n=1;n<7;n++)indices.push(0,n,n+1,end,end+n+1,end+n);
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geo.setIndex(indices);
  return geo;
}

// One draw call for all fixed trim, another for the repaintable panels.
function parts() {
  const vertices=[], colors=[];
  function add(color,geo,x=0,y=0,z=0,rx=0,ry=0,rz=0) {
    const c=new THREE.Color(color);
    geo.rotateX(rx);geo.rotateY(ry);geo.rotateZ(rz);geo.translate(x,y,z);
    const pos=geo.attributes.position;
    const count=geo.index?.count??pos.count;
    for(let i=0;i<count;i++){
      const j=geo.index?geo.index.getX(i):i;
      vertices.push(pos.getX(j),pos.getY(j),pos.getZ(j));colors.push(c.r,c.g,c.b);
    }
    geo.dispose();
  }
  function box(c,w,h,d,...position){add(c,new THREE.BoxGeometry(w,h,d),...position);}
  function finish(material){
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    geo.computeVertexNormals();
    const mesh=new THREE.Mesh(geo,material??new THREE.MeshLambertMaterial({vertexColors:true}));
    mesh.castShadow=true;mesh.receiveShadow=true;
    return mesh;
  }
  return {add,box,finish};
}

export function makeKartMesh(color,number=1) {
  const g=new THREE.Group(), trim=parts(), panels=parts(), lights=parts();
  const ink=0x11192c, dark=0x242d40, white=0xfff6e1, gold=0xffba38;
  const paint=new THREE.MeshStandardMaterial({color,roughness:.37,metalness:.08,vertexColors:true});
  trim.add(ink,shell([[.23,1.46,-2.46,2.46,.23],[.39,1.53,-2.53,2.55,.29]]));
  panels.add(0xffffff,shell([[.36,1.43,-2.39,2.41,.22],[.87,1.53,-2.44,2.47,.29],
    [1.2,1.47,-2.39,2.39,.25],[1.31,1.29,-2.22,2.18,.24]]));
  trim.add(0x16304b,shell([[1.30,1.27,-1.89,1.4,.25],[1.80,1.07,-1.20,.65,.18],[1.90,1.01,-1.07,.51,.16]]));
  trim.add(0x365876,shell([[1.7,1.12,-1.37,.82,.18],[1.85,1.06,-1.17,.61,.17]]));
  panels.add(0xffffff,shell([[1.84,1.09,-1.2,.59,.17],[1.98,.98,-1.10,.50,.15]]));
  // Split livery, air intake and recessed rear diffuser.
  for(const x of [-.22,.22]){
    trim.box(white,.32,.016,1.08,x,1.315,1.64);
    trim.box(white,.32,.016,1.57,x,1.985,-.3);
    trim.box(white,.32,.018,.33,x,1.315,-2.05);
  }
  for(const side of [-1,1]){
    panels.box(0xffffff,.15,.68,.15,side*1.11,1.57,-.69,.08,0,side*.32);
    panels.box(0xffffff,.34,.16,.28,side*1.52,1.4,.83);
    trim.box(ink,.14,.18,2.09,side*1.47,.45,0);
    trim.box(white,.055,.12,2.06,side*1.51,.81,0);
    trim.box(dark,.13,.51,.18,side*1.05,1.5,-2.14,.25);
    trim.box(ink,.11,.36,.55,side*1.42,1.77,-2.18);
    trim.box(ink,.88,.34,.14,side*.92,.99,2.38);
    lights.box(0xfffadc,.73,.13,.1,side*.90,1.02,2.46);
    lights.box(0xffb52a,.14,.15,.11,side*1.24,.96,2.45);
    lights.box(0xff263d,.91,.13,.09,side*.9,1.095,-2.46);
    lights.box(0xff4628,.55,.052,.09,side*1.04,.96,-2.46);
    trim.add(dark,new THREE.CylinderGeometry(.19,.19,.32,12),side*.97,.48,-2.48,Math.PI/2);
    trim.add(ink,new THREE.CylinderGeometry(.14,.14,.33,12),side*.97,.48,-2.5,Math.PI/2);
  }
  trim.box(ink,2.78,.32,.14,0,1.02,-2.38);
  trim.box(ink,2.67,.32,.16,0,.59,-2.41);
  trim.box(ink,1.67,.31,.11,0,.62,2.5);
  trim.box(dark,2.86,.115,.46,0,1.76,-2.15,.15);
  panels.box(0xffffff,2.85,.07,.1,0,1.84,-2.34);
  for(let i=-2;i<=2;i++)trim.box(ink,.052,.16,.45,i*.27,.31,-2.38);
  g.add(panels.finish(paint),trim.finish(),lights.finish(new THREE.MeshBasicMaterial({vertexColors:true})));
  const canvas=document.createElement('canvas');canvas.width=128;canvas.height=48;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#ffcf44';ctx.fillRect(0,0,128,48);ctx.font='italic 900 42px sans-serif';
  ctx.fillStyle='#142036';ctx.textAlign='center';ctx.fillText(String(number).padStart(2,'0'),64,39);
  const plate=M(new THREE.PlaneGeometry(.71,.27),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(canvas)}),0,.65,-2.50);
  plate.rotation.y=Math.PI;g.add(plate);

  const wheels=[],flames=[];
  const wheel=parts();
  for(const [r,d,c] of [[.60,.48,ink],[.415,.5,gold],[.36,.51,dark],[.13,.56,white]])
    wheel.add(c,new THREE.CylinderGeometry(r,r,d,18),0,0,0,0,0,Math.PI/2);
  for(let j=0;j<4;j++)wheel.box(white,.54,.077,.71,0,0,0,j*Math.PI/4);
  const rim=wheel.finish();
  for(const side of [-1,1]){
    for(const z of [-1.53,1.53]){
      const mesh=rim.clone();mesh.position.set(side*1.395,.61,z);g.add(mesh);wheels.push(mesh);
    }
    const flame=new THREE.Group();
    for(const [radius,length,col] of [[.23,2.3,0x2ecfff],[.16,1.55,0xfff6b4]]) {
      const jet=M(new THREE.ConeGeometry(radius,length,8),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:.82,depthWrite:false}),0,0,-length/2);
      jet.rotation.x=-Math.PI/2;flame.add(jet);
    }
    flame.visible=false;flame.position.set(side*.97,.48,-2.58);g.add(flame);flames.push(flame);
  }
  const shadow=M(new THREE.CircleGeometry(1,28),new THREE.MeshBasicMaterial({color:0x101625,transparent:true,opacity:.51,depthWrite:false}),0,.085,0);
  shadow.scale.set(1.95,3,1);shadow.rotation.x=-Math.PI/2;g.add(shadow);
  g.userData={wheels,flames,shadow,paint};
  return g;
}
