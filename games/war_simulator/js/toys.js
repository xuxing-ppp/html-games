// Painted figurines share one silhouette between the roster, title and battlefield.
// The body pivots to face its target. Only the actual weapon follows the hinge.
(function(){
  const T=W.Config.UNIT_TYPES, ink='#312738', steel='#c8deeb', silver='#effbff', slate='#687995';
  const gold='#ffc451', sun='#fff098', wood='#a35a36';
  const enamel={
    red:['#ef4534','#9e2332','#ff8760'],
    blue:['#2684ee','#203e9c','#6bd3ff']
  };
  const cache={};
  function brushes(c){
    c.lineJoin='round';c.lineCap='round';
    function finish(fill,stroke,width){
      if(fill){c.fillStyle=fill;c.fill();}
      if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}
    }
    function oval(x,y,rx,ry,fill,stroke=ink,w=1.35){
      c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);finish(fill,stroke,w);
    }
    function rect(x,y,width,height,r,fill,stroke=ink,w=1.35){
      c.beginPath();c.roundRect(x,y,width,height,r);finish(fill,stroke,w);
    }
    function path(fill,points,stroke=ink,w=1.35){
      c.beginPath();c.moveTo(points[0],points[1]);
      for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
      if(fill)c.closePath();finish(fill,stroke,w);
    }
    function line(color,w,...points){path(null,points,color,w);}
    return {oval,rect,path,line};
  }
  function horse(c,col){
    const {oval,rect,path,line}=brushes(c);
    path(ink,[-11,4,-16,0,-22,1,-26,8,-19,5,-15,8]);
    for(const i of [-13,6])rect(i,8,5,8,1,'#5c3534');
    rect(-17,1,31,12,5,wood);
    path('#653543',[5,3,10,-8,17,-9,12,6,3,8]);
    path('#c47a43',[9,9,13,-7,13,-12,18,-7,22,-6,26,2,23,6,16,4,13,10]);
    line('#ffb66b',1,16,-5,20,-4,22,-1);
    oval(19,-2,1,1.5,ink,null);
    line(col,2,18,4,23,-2);
    rect(-13,2,19,9,2,col);line(gold,1,-11,9,4,9);
  }
  function figurine(c,id,team){
    const [color,shade,light]=enamel[team],{oval,rect,path,line}=brushes(c);
    const rider=id==='lancer'||id==='mounted_archer';
    const hood=id==='mage'||id==='ember'||id==='frost_mage',robe=hood||id==='priest';
    const wild=['berserker','giant','tribesman','duelist'].includes(id);
    const archer=id==='archer'||id==='mounted_archer';
    const armor=id==='heavy_knight'||id==='dawn'||id==='hammerer'||id==='pikeman';
    const plume=['roman_swordsman','spartan_spearman','lancer','standard'].includes(id);
    const bronze=id==='spartan_spearman'||id==='standard'||id==='hammerer';
    if(id==='ram'){
      rect(-19,-11,35,19,3,wood);rect(-20,-6,38,9,2,color);
      path(slate,[-22,-10,-12,-20,10,-20,18,-10]);line(steel,2,-20,-11,-11,-18,9,-18,16,-11);
      for(const x of [-14,10]){oval(x,7,7,7,'#573831');oval(x,7,5,5,wood);oval(x,7,2,2,gold);}
      for(const x of [-14,-5,4,13])oval(x,-2,1,1,gold,null);
      return;
    }
    if(id==='ballista'){
      rect(-14,-5,29,14,3,wood);rect(-10,-2,21,6,1,color);
      for(const x of [-10,10]){oval(x,7,6,6,'#79402f');oval(x,7,4,4,gold);oval(x,7,1.5,1.5,ink,null);}
      path(wood,[-16,-7,15,-7,17,-3,-14,-3]);line(gold,1,-14,-6,14,-6);
      rect(-10,-17,13,11,4,color);rect(-10,-12,14,3,1,ink);
      line(light,1,-7,-15,-3,-15);rect(-15,-9,4,8,1,shade);
      return;
    }
    if(rider){horse(c,color);c.translate(-3,-5);c.scale(.88,.88);}
    // Cape, pauldrons and belt.
    path(shade,[-8,-8,-14,2,-19,6,-15,6,-18,10,-8,8,-5,2]);
    line(color,2,-10,-4,-14,4);
    path(armor?slate:shade,[-8,-5,7,-5,10,9,-10,9]);
    rect(-8,-5,16,10,3,color);
    if(!robe){rect(-8,3,16,3,1,'#5c3036');rect(2,3,4,3,1,gold,null);}
    else{path(id==='priest'?silver:shade,[-7,-2,7,-2,11,10,-11,10]);line(gold,1.8,3,0,4,9);}
    oval(-9,0,4.3,4.5,armor?steel:light);oval(-9,3.5,3.3,3.4,wood);
    // Oversized head, deep eye slit and a bright enamel rim.
    rect(-13,-19,26,19,7,color,ink,1.9);
    path(shade,[-12,-13,-8,-8,8,-5,9,-1,-8,-1,-12,-4],null);
    rect(-6,-11,19,10,4,wild?'#ffca87':ink,ink,1.5);
    for(const x of [1,9])oval(x,-6,1.45,2.55,wild?ink:sun,null);
    if(armor||bronze||id==='shielder'){
      path(bronze?gold:steel,[-6,-7,2,-5,13,-7,13,-1,5,2,-5,0]);
      line(bronze?sun:silver,1.3,-4,-6,3,-4,11,-6);
      for(const x of [1,5,9])line(slate,1.15,x,-2.6,x,-.6);
    }
    if(wild){
      path('#553335',[-13,-6,-16,-14,-11,-15,-10,-22,-6,-19,0,-24,4,-20,11,-22,15,-13,5,-14,-5,-11,-9,-4]);
      if(id==='giant')path('#754032',[-9,-6,-4,-3,13,-4,12,1,4,5,-5,2]);
      if(id==='duelist'){path(color,[-9,-12,-20,-14,-25,-20,-15,-18]);path(shade,[-11,-10,-22,-7,-18,-13]);}
      rect(-14,-16,28,5,2,color);
      line(light,1.3,-11,-15,4,-15);oval(4,-13.5,2.1,2.1,gold,ink,.8);
      if(id==='giant'||id==='berserker')for(const i of [-1,1])path(sun,[i*10,-17,i*17,-20,i*18,-25,i*20,-16,i*13,-11]);
    }else if(hood){
      path(color,[-13,-13,-9,-22,-14,-27,-3,-27,4,-24,12,-13]);
      path(light,[-8,-24,-4,-25,2,-22,6,-17,-2,-22],null);
      rect(-16,-15,32,4,2,shade);line(gold,1.4,-13,-14,13,-14);
      if(id==='ember'){
        path('#a33456',[-13,-17,-18,-29,-8,-24,-4,-32,4,-24,9,-29,9,-18]);
        line(gold,2,-13,-18,7,-18);
      }
      path(id==='mage'||id==='ember'?'#ff9668':'#7efcfb',[-1,-14,3,-20,7,-14,3,-10]);
    }else if(id==='priest'){
      path(silver,[-10,-13,-9,-21,1,-26,11,-21,12,-13]);
      line(gold,1.9,2,-23,2,-14);line(gold,1.9,-2,-19,6,-19);rect(-12,-15,25,4,1,color);
    }else{
      if(plume){
        path(shade,[-5,-15,-10,-21,-15,-20,-20,-16,-18,-23,-12,-27,-4,-27,2,-24,3,-17]);
        path(light,[-16,-23,-11,-26,-4,-26,0,-23,-7,-24],null);
      }
      if(archer){path('#faffd2',[-7,-16,-15,-19,-19,-26,-11,-24,-5,-18]);line(gold,1,-17,-24,-5,-16);}
      if(id==='dawn'){
        for(const i of [-1,1])path(sun,[i*9,-9,i*17,-12,i*22,-21,i*13,-18]);
        path(gold,[-9,-18,-11,-28,-5,-23,0,-31,5,-23,10,-28,9,-18]);
        oval(0,-24,2,2,color);
      }
      if(id==='heavy_knight')path(gold,[-9,-18,-10,-25,-5,-21,0,-26,5,-21,9,-25,9,-18]);
      rect(-13,-20,25,10,5,color);
      path(shade,[-12,-13,-10,-18,-7,-13,7,-11,-12,-11],null);
      line(light,2,-8,-17,0,-18,6,-17);
      line('#fffde6',1.5,-7,-17,-5,-17);
      if(!archer)rect(-.8,-20,4,9,1,bronze?gold:steel,ink,.9);
      rect(-14,-13,29,3.3,1.5,bronze?gold:archer?color:steel);
      if(id==='bomber')for(const x of [0,9]){oval(x,-7,4,4,gold);oval(x,-7,2.7,2.7,'#64baba');line(silver,1,x-2,-7,x,-9);}
      if(id==='slinger')rect(-9,-4,21,5,2,shade);
    }
    if(id==='shielder'||id==='roman_swordsman'||id==='spartan_spearman'){
      c.save();c.translate(-8,3);
      if(id!=='shielder')c.scale(.72,.72);
      path(gold,[-10,-8,0,-11,10,-8,9,3,5,8,0,11,-5,8,-9,3]);
      path(shade,[-8,-6,0,-9,8,-6,7,3,0,8,-7,3],null);
      path(color,[-7,-6,0,-8,0,7,-6,3],null);
      path(sun,[-4,-2,0,-6,4,-2,0,5],null);c.restore();
    }
  }
  // Weapon artwork extends from the hinge to the collision tip along +X.
  function weapon(c,cfg,team){
    const {oval,rect,path,line}=brushes(c),r=cfg.range,col=enamel[team][0];
    const pole=(n)=>{line(ink,4,-3,0,n,0);line(wood,2,-3,0,n,0);};
    switch(cfg.weapon){
      case 'ram':
        rect(-8,-4,r+5,8,2,wood);rect(r-8,-7,9,14,2,steel);rect(r-7,-6,4,12,1,gold);break;
      case 'sword':case 'greatsword':{
        const w=cfg.weapon==='greatsword'?4:2.7;
        path(steel,[1,-w,r-4,-w,r,0,r-4,w,1,w]);path(silver,[2,-w+1,r-4,-w+1,r-1,0,2,0],null);
        rect(0,-w-2,3,w*2+4,1,gold);break;
      }
      case 'spear':
        pole(r-5);path(steel,[r,0,r-9,3.4,r-7,0,r-9,-3.4]);path(silver,[r-1,0,r-8,-2,r-7,0],null);
        path(col,[r-10,0,r-16,5,r-12,5,r-15,9,r-9,4]);break;
      case 'hammer':
        pole(r-3);rect(r-10,-9,11,18,2,slate);rect(r-8,-8,7,16,1,steel);
        rect(r-10,-3,11,6,1,gold);break;
      case 'flag':
        pole(r);path(col,[r-2,1,r-2,-19,r-8,-15,r-15,-19,r-15,1]);line(sun,2,r-12,-6,r-6,-6);
        oval(r,0,2,2,gold);break;
      case 'axe':
        pole(r);path(steel,[r-7,0,r-11,-8,r-2,-6,r,0,r-2,6,r-11,8]);break;
      case 'bow':case 'ballista':{
        const heavy=cfg.weapon==='ballista',w=heavy?21:12;
        line(ink,1,0,-w,-5,0,0,w);
        line(ink,heavy?6:4,0,-w,5,-w*.6,6,0,5,w*.6,0,w);
        line(heavy?gold:wood,heavy?3:2,0,-w,5,-w*.6,6,0,5,w*.6,0,w);
        line(ink,heavy?4:2,-9,0,13,0);path(steel,[10,-3,17,0,10,3]);break;
      }
      case 'staff':{
        pole(18);oval(16,0,6,6,gold);
        const ball=cfg.projectile.kind==='frost'?'#60eeff':cfg.projectile.kind==='holy'?sun:'#ff6b2a';
        path(ball,[11,0,17,-4,24,0,17,4]);oval(16,-1,1.4,1.4,silver,null);break;
      }
      case 'bomb':oval(5,0,6.5,6.5,'#46415b');line(gold,2,9,-4,13,-6);oval(14,-6,2,2,'#ff7733',null);break;
      case 'sling':line(wood,2,0,0,6,7,12,7);oval(12,7,4,4,steel);break;
      default:pole(r-3);rect(r*.35,-4,r*.65+1,8,3,wood);line('#e7a364',1.4,r*.45,-2,r-2,-2);rect(r-6,-4,3,8,1,slate);
    }
    if(cfg.weapon!=='ballista')oval(-1,0,3,3,'#efad68');
  }
  function sprite(draw,w,h,dx,dy,scale){
    const canvas=document.createElement('canvas');
    canvas.width=w*scale;canvas.height=h*scale;
    const c=canvas.getContext('2d');c.scale(scale,scale);c.translate(dx,dy);draw(c);
    return canvas;
  }
  function set(id,team){
    const key=id+team;
    if(!cache[key]){
      cache[key]={body:sprite(c=>figurine(c,id,team),56,52,28,34,4),
        weapon:sprite(c=>weapon(c,T[id],team),64,48,12,24,4)};
    }
    return cache[key];
  }
  function feet(c,step){
    const {rect}=brushes(c);
    for(const d of [-1,1])rect(d*(6+step)-4,7,9,5,2,'#4d3440');
  }
  function portrait(id,team='red',scale=4){
    const mounted=['lancer','mounted_archer','ballista','ram'].includes(id);
    return sprite(c=>{
      if(!mounted)feet(c,0);
      c.save();figurine(c,id,team);c.restore();
      c.translate(10,2);c.rotate(id==='ballista'||id==='ram'?0:T[id].weapon==='bow'?-.26:-1.14);
      if(id==='pikeman')c.scale(.66,.85);
      weapon(c,T[id],team);
    },id==='ram'?68:60,56,26,36,scale).toDataURL();
  }
  function draw(c,u,time,motion){
    const cfg=T[u.typeId],s=set(u.typeId,u.team),r=u.radius;
    const speed=Math.hypot(u.vel.vx,u.vel.vy),stride=motion&&u.alive?Math.min(1,speed/55):0;
    const step=Math.sin(time*15+u.id)*stride;
    const face=Math.cos(cfg.spin===0?u.angle:u.desiredAngle)>=0?1:-1;
    c.save();c.translate(u.pos.x,u.pos.y);
    c.fillStyle='#1d382f52';c.beginPath();c.ellipse(1,r*.66,r*1.12,r*.58,0,0,Math.PI*2);c.fill();
    if(motion&&u.lift>0){c.translate(0,-u.lift);c.rotate(face*u.lift*.017);}
    c.save();c.scale(face*r/13,r/13);
    if(!u.alive){c.globalAlpha=.58;c.rotate(1.5);c.scale(.73,.73);}
    else{
      if(!['lancer','mounted_archer','ballista','ram'].includes(u.typeId))feet(c,step*3);
      c.translate(0,-Math.abs(step)*2);
      c.rotate(step*.05+(motion&&u.flashTimer>0?-.12:0));
    }
    c.drawImage(s.body,-28,-34,56,52);
    if(u.flashTimer>0&&u.alive){
      c.fillStyle='rgba(255,253,217,'+Math.min(.72,u.flashTimer*6)+')';
      c.beginPath();c.arc(0,-5,13,0,Math.PI*2);c.fill();
    }
    c.restore();
    if(u.alive){
      const melee=cfg.kind==='melee';
      const dir=melee?u.angle:u.desiredAngle;
      c.translate(r*Math.cos(dir),r*Math.sin(dir));
      if(melee)c.rotate(u.wangle);
      else if(cfg.weapon==='staff'){c.scale(face,1);c.rotate(-1.16);}
      else c.rotate(dir);
      c.drawImage(s.weapon,-12,-24,64,48);
    }
    c.restore();
  }
  W.Toys={portrait,draw};
})();
