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

const ink=0x11192c, dark=0x242d40, white=0xfff6e1, gold=0xffba38;
function coupe(trim,panels,lights) {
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
}

function muscle(t,p,l) {
  t.add(ink,shell([[.23,1.4,-2.6,2.64,.12],[.5,1.54,-2.67,2.67,.19]]));
  p.add(0xffffff,shell([[.43,1.54,-2.64,2.64,.2],[1.29,1.55,-2.57,2.6,.14],[1.44,1.4,-2.45,2.51,.11]]));
  t.add(0x183350,shell([[1.43,1.31,-1.98,1.1,.14],[2.08,1.02,-1.12,.24,.09]]));
  t.add(ink,shell([[2,1.1,-1.3,.39,.16],[2.13,1,-1.13,.21,.1]]));
  t.box(ink,2.93,.51,.14,0,1.01,-2.56);
  t.box(ink,2.98,.55,.14,0,1.04,2.62);
  t.box(0xbac2ca,3.05,.11,.19,0,.64,2.67);
  t.box(ink,3.04,.18,.31,0,1.5,-2.46,.14);
  t.box(dark,.94,.24,.8,0,1.55,1.63);
  t.box(ink,.75,.12,.14,0,1.55,2);
  for(const s of [-1,1]){
    t.box(ink,.22,.9,.29,s*1.12,1.74,-1.38,-.78,0,s*.36);
    t.box(ink,.34,.025,1.39,s*.51,1.45,1.81);
    t.box(ink,.07,.19,4.84,s*1.54,1.17,0);
    t.box(white,.07,.04,4.85,s*1.54,1,0);
    p.box(0xffffff,.37,.16,.22,s*1.55,1.43,.59);
    for(const x of [.76,1.19]) {
      l.add(white,new THREE.CylinderGeometry(.17,.17,.12,14),s*x,1.04,2.7,Math.PI/2);
      t.add(0xb3bec5,new THREE.CylinderGeometry(.135,.135,.3,12),s*x,.42,-2.63,Math.PI/2);
    }
    for(let n=0;n<3;n++)l.box(0xff2824,.16,.35,.1,s*(.73+n*.27),1.04,-2.64,0,0,-s*.14);
  }
}

function rally(t,p,l) {
  t.add(ink,shell([[.39,1.47,-2.44,2.54,.22],[.8,1.56,-2.56,2.51,.2]]));
  p.add(0xffffff,shell([[.78,1.54,-2.51,2.48,.2],[1.51,1.53,-2.49,2.42,.18],[1.61,1.44,-2.4,2.28,.2]]));
  t.add(0x18344a,shell([[1.6,1.38,-2.41,1.46,.22],[2.37,1.19,-2.16,.63,.17]]));
  p.add(0xffffff,shell([[2.35,1.26,-2.23,.78,.17],[2.48,1.17,-2.15,.64,.17]]));
  t.box(dark,2.96,.42,.23,0,1.09,2.51);
  t.box(ink,2.3,.17,2.56,0,2.54,-.82);
  for(let n=-2;n<=2;n++)t.box(0x8a94a0,.08,.06,2.48,n*.44,2.65,-.82);
  for(const s of [-1,1]){
    t.box(ink,.17,.87,.24,s*1.26,1.99,-.65,0,0,s*.23);
    p.box(0xffffff,.4,.18,.29,s*1.47,1.67,1);
    t.box(ink,.21,.22,2.86,s*1.13,2.68,-.83);
    p.box(0xffffff,.15,.6,.18,s*1.03,2.01,-2.31,.31);
    for(const z of [-1.58,1.58])t.box(ink,.23,.28,1.68,s*1.54,1.3,z);
    t.box(white,.045,.17,1.6,s*1.54,1.22,0);
    l.box(0xff3524,.26,.68,.13,s*1.21,1.22,-2.53);
    l.box(white,.26,.15,.15,s*1.21,1.12,-2.54);
    l.box(white,.5,.23,.1,s*1.07,1.12,2.63);
    for(const x of [.24,.72]){
      t.add(ink,new THREE.CylinderGeometry(.23,.23,.27,10),s*x,2.77,.48,Math.PI/2);
      l.add(gold,new THREE.CylinderGeometry(.18,.18,.05,10),s*x,2.77,.64,Math.PI/2);
    }
  }
  for(const [r,c,z] of [[.65,ink,-2.58],[.43,dark,-2.61],[.25,gold,-2.64]])
    t.add(c,new THREE.CylinderGeometry(r,r,.37,16),0,1.51,z,Math.PI/2);
}

function formula(t,p,l) {
  t.box(ink,1.39,.2,4.72,0,.28,0);
  p.add(0xffffff,shell([[.35,.74,-2.25,2.91,.17],[.68,.52,-2.13,2.89,.15],[1.17,.41,-1.91,1.22,.17]]));
  p.add(0xffffff,shell([[.61,1.26,-1.43,.79,.23],[1,1.12,-.97,.72,.24]]));
  t.box(ink,.87,.19,1.34,0,1.18,.07);
  p.box(0xffffff,.55,.73,.64,0,1.41,-.86);
  t.box(ink,.35,.26,.69,0,1.53,-.81);
  t.add(white,new THREE.SphereGeometry(.36,12,9),0,1.43,.04);
  t.add(0x174773,new THREE.SphereGeometry(.328,12,8),0,1.43,.13);
  t.box(ink,3.14,.15,.57,0,.32,2.64,.16);
  p.box(0xffffff,3.12,.09,.55,0,.49,2.55,.24);
  t.box(ink,2.88,.14,.51,0,1.53,-2.31,.18);
  p.box(0xffffff,2.89,.23,.34,0,1.8,-2.4,.21);
  l.box(0xff3827,.31,.23,.12,0,.94,-2.35);
  for(const s of [-1,1]){
    for(const z of [-1.63,1.74])t.box(dark,2.85,.16,.26,0,.57,z);
    t.box(ink,.14,1.04,.29,s*.43,1.03,-2.13,.36);
    p.box(0xffffff,.1,.76,.77,s*1.44,1.55,-2.32);
    p.box(0xffffff,.12,.51,.72,s*1.51,.48,2.57);
    t.box(white,.09,.14,1.5,s*1.2,.78,-.14);
    t.box(ink,.48,.18,.07,s*.84,.81,.8);
    t.box(ink,.35,.14,.24,s*.67,1.27,.53);
  }
}

export function makeKartMesh(color,number=1,model=0) {
  const g=new THREE.Group(), trim=parts(), panels=parts(), lights=parts();
  const paint=new THREE.MeshStandardMaterial({color,roughness:.37,metalness:.08,vertexColors:true});
  if(model===1)muscle(trim,panels,lights);
  else if(model===2)rally(trim,panels,lights);
  else if(model===3)formula(trim,panels,lights);
  else coupe(trim,panels,lights);
  g.add(panels.finish(paint),trim.finish(),lights.finish(new THREE.MeshBasicMaterial({vertexColors:true})));
  const canvas=document.createElement('canvas');canvas.width=128;canvas.height=48;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#ffcf44';ctx.fillRect(0,0,128,48);ctx.font='italic 900 42px sans-serif';
  ctx.fillStyle='#142036';ctx.textAlign='center';ctx.fillText(String(number).padStart(2,'0'),64,39);
  const plate=M(new THREE.PlaneGeometry(.71,.27),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(canvas)}),0,model===3?.51:.65,[-2.50,-2.69,-2.61,-2.34][model]);
  plate.rotation.y=Math.PI;g.add(plate);

  const wheels=[],flames=[];
  const wheel=parts();
  for(const [r,d,c] of [[.60,.48,ink],[.415,.5,gold],[.36,.51,dark],[.13,.56,white]])
    wheel.add(c,new THREE.CylinderGeometry(r,r,d,18),0,0,0,0,0,Math.PI/2);
  for(let j=0;j<4;j++)wheel.box(white,.54,.077,.71,0,0,0,j*Math.PI/4);
  const rim=wheel.finish();
  for(const side of [-1,1]){
    for(const z of [-1.53,1.53]){
      const mesh=rim.clone();const height=model===2?.74:.61;
      mesh.scale.set(model===3?1.6:1,height/.61,height/.61);
      mesh.position.set(side*(model===3?1.36:1.395),height,z*(model>=2?1.08:1));g.add(mesh);wheels.push(mesh);
    }
    const flame=new THREE.Group();
    for(const [radius,length,col] of [[.23,2.3,0x2ecfff],[.16,1.55,0xfff6b4]]) {
      const jet=M(new THREE.ConeGeometry(radius,length,8),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:.82,depthWrite:false}),0,0,-length/2);
      jet.rotation.x=-Math.PI/2;flame.add(jet);
    }
    flame.visible=false;flame.position.set(side*(model===3?.34:.97),.48,model===3?-2.35:-2.62);g.add(flame);flames.push(flame);
  }
  const shadow=M(new THREE.CircleGeometry(1,28),new THREE.MeshBasicMaterial({color:0x101625,transparent:true,opacity:.51,depthWrite:false}),0,.085,0);
  shadow.scale.set(1.95,3,1);shadow.rotation.x=-Math.PI/2;g.add(shadow);
  g.userData={model,wheels,flames,shadow,paint};
  return g;
}
