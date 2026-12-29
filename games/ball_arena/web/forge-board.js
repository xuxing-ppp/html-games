// The workshop board uses a 240 × 240 world. One-stroke walls can also be
// drawn on the original variable-sized arenas in the replay viewer.
(function(root){
'use strict';
const TAU=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const kinds={
 portal:['传送门','按放置顺序两两相连，出口沿用入射方向。',13],
 wheel:['齿轮','拨开触碰者，造成 4 点普通伤害，冷却 1 秒。',13],
 spring:['弹簧','从中心弹开小球，可给撞墙技能蓄能。',10],
 gravity:['黑洞','把附近的小球拉向中心，改变行进方向。',12],
 slide:['移动墙','沿法线来回滑动，点旋转可改变运动方向。',23],
 rail:['挡板','改变弹射角度，点旋转每次转动 45°。',23]
};
const layouts={
 '双子星':[['portal',35,47],['portal',205,193],['wheel',186,57],['wheel',54,183],['spring',120,120]],
 '回旋谷':[['gravity',120,120],['rail',56,56,3],['rail',184,184,3],['rail',184,56,1],['rail',56,184,1],['spring',119,32],['spring',121,208]],
 '机械迷城':[['slide',65,60],['slide',175,180],['portal',47,198],['portal',193,42],['wheel',120,88],['wheel',120,152],['rail',27,123,2],['rail',213,117,2]],
 '空白擂台':[]
};
const preset=name=>layouts[name].map(([kind,x,y,rot=0])=>({kind,x,y,rot}));
function snap(item){
 const edge=kinds[item.kind][2]+4;
 const coord=n=>clamp(Math.round(n/4)*4,edge,240-edge);
 return {kind:item.kind,x:coord(item.x),y:coord(item.y),rot:(item.rot||0)&3};
}
function free(list,p,i=-1){
 return list.every((v,j)=>i===j||Math.hypot(v.x-p.x,v.y-p.y)>=kinds[v.kind][2]+kinds[p.kind][2]+3);
}
function read(list){
 if(!Array.isArray(list))return [];
 const out=[];
 for(const v of list.slice(0,16)){
  if(typeof v?.kind!=='string'||!Object.hasOwn(kinds,v.kind)||!Number.isFinite(v.x)||!Number.isFinite(v.y))continue;
  const item=snap(v);
  // Keep valid placed positions exact across saves.
  const edge=kinds[v.kind][2]+4;
  item.x=clamp(v.x,edge,240-edge);item.y=clamp(v.y,edge,240-edge);
  if(free(out,item))out.push(item);
 }
 return out;
}
function segment(p,time){
 const a=p.rot*Math.PI/4,dx=Math.cos(a),dy=Math.sin(a);
 const offset=p.kind==='slide'?Math.sin(time*2.1)*17:0;
 const x=p.x-dy*offset,y=p.y+dx*offset;
 return {x,y,x1:x-dx*21,y1:y-dy*21,x2:x+dx*21,y2:y+dy*21,a};
}
function lineCollision(ball,l){
 const x=l.x2-l.x1,y=l.y2-l.y1,t=clamp(((ball.x-l.x1)*x+(ball.y-l.y1)*y)/(x*x+y*y||1),0,1);
 const dx=ball.x-(l.x1+x*t),dy=ball.y-(l.y1+y*t),d=Math.hypot(dx,dy);
 if(d>ball.radius+2.4)return null;
 if(d<.0001){
  const k=(x*ball.vy-y*ball.vx>=0?-1:1)/(Math.hypot(x,y)||1);
  return {x:-y*k,y:x*k,push:ball.radius+2.5};
 }
 return {x:dx/d,y:dy/d,push:ball.radius+2.5-d};
}
function velocity(v,x,y){
 v.vx=v.storedVx=x;v.vy=v.storedVy=y;
}
function reposition(engine,v,x,y){
 const p=engine.arena.clampPoint(x,y,v.radius);
 v.x=p.x;v.y=p.y;
}
function reflect(engine,v,n,bounce){
 reposition(engine,v,v.x+n.x*n.push,v.y+n.y*n.push);
 const dot=v.vx*n.x+v.vy*n.y;
 if(dot>=0)return false;
 velocity(v,v.vx-2*dot*n.x,v.vy-2*dot*n.y);
 if(bounce&&!engine.isAbilitySealed(v)){
  engine.invokeHook(v,'onWallBounce',{bouncedX:Math.abs(n.x)>.01,bouncedY:Math.abs(n.y)>.01,
   bouncePhysics:engine.isBounceMode(),wallContacts:[{normalX:n.x,normalY:n.y,x:v.x-v.radius*n.x,y:v.y-v.radius*n.y}]},engine.getOpponent(v));
 }
 return true;
}
function movable(m,b){return !b.positionLocked&&m.engine.getCapabilities(b).canMove!==false;}
class Field{
 constructor(mechanisms,layout=[]){
  this.m=mechanisms;this.engine=mechanisms.engine;this.items=read(layout);
  this.ports=this.items.filter(p=>p.kind==='portal');
  this.time=0;this.cooldowns=new Map();this.stroke=null;this.hits=0;
 }
 step(dt){
  this.time+=dt;
  if(this.stroke&&this.time>this.expires)this.stroke=null;
  for(const b of this.m.participants()){
   if(!movable(this.m,b))continue;
   if(this.stroke){
    const n=lineCollision(b,this.stroke);
    if(n&&reflect(this.engine,b,n,true))this.hits++;
   }
   for(let i=0;i<this.items.length;i++){
    if(b.hp<=0)break;
    const p=this.items[i],k=p.kind;
    const dx=b.x-p.x,dy=b.y-p.y,d=Math.hypot(dx,dy)||.001;
    const key=b.instanceId+'-'+(k==='portal'?'portal':i),ready=(this.cooldowns.get(key)||0)<=this.time;
    const speed=Math.hypot(b.vx,b.vy);
    if(k==='portal'){
     if(!ready||d>b.radius+6)continue;
     const other=this.ports[this.ports.indexOf(p)^1];if(!other)continue;
     reposition(this.engine,b,other.x,other.y);
     this.cooldowns.set(key,this.time+.65);
    }else if(k==='rail'||k==='slide'){
     const n=lineCollision(b,segment(p,this.time));
     if(n&&reflect(this.engine,b,n,ready))this.cooldowns.set(key,this.time+.2);
    }else if(k==='gravity'){
     if(d>72||d<1||speed<1)continue;
     const force=dt*335*(1-d/82),x=b.vx-force*dx/d,y=b.vy-force*dy/d,m=Math.hypot(x,y)||1;
     velocity(b,x*speed/m,y*speed/m);
    }else if(d<b.radius+kinds[k][2]){
     const n={x:dx/d,y:dy/d,push:b.radius+kinds[k][2]-d+.05};
     if(!dx&&!dy)n.x=1;
     reflect(this.engine,b,n,ready&&k==='spring');
     if(!ready)continue;
     this.cooldowns.set(key,this.time+(k==='wheel'?1:.35));
     if(k==='wheel'){
      this.engine.dealDamage(b,4,this.m.source);
      velocity(b,(n.x*.8-n.y*.6)*speed,(n.y*.8+n.x*.6)*speed);
     }else velocity(b,n.x*speed,n.y*speed);
    }
   }
  }
 }
 line(l){this.stroke={...l};this.hits=0;this.expires=this.time+5;}
 draw(c){draw(c,this.items,this.time);if(this.stroke)stroke(c,this.stroke);}
}
function ring(c,r,color,width=1){
 c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.arc(0,0,r,0,TAU);c.stroke();
}
function dot(c,r,col){c.fillStyle=col;c.beginPath();c.arc(0,0,r,0,TAU);c.fill();}
function bar(c,w,h,col){c.fillStyle=col;c.fillRect(-w/2,-h/2,w,h);}
function icon(c,k,t,port=0,linked=true){
 c.save();c.lineCap='round';c.lineJoin='round';
 if(k==='wheel'){
  c.rotate(t*1.6);dot(c,12,'#842e34');
  for(let i=0;i<5;i++){c.rotate(TAU/10);bar(c,27,4.6,'#ff845d');}
  dot(c,10,'#50272e');ring(c,9,'#ffc17d',1.6);dot(c,5,'#ff7c54');dot(c,2,'#522a36');
 }else if(k==='portal'){
  const col=linked?['#49efd2','#c292ff','#fcd26f','#87b9ff'][Math.floor(port/2)%4]:'#a3b3b6';
  dot(c,14,'#101428');ring(c,10,col+'55',5);ring(c,9,col);ring(c,13,col,1.7);
  c.fillStyle=col;c.font='bold 8px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(linked?String(Math.floor(port/2)+1):'?',0,.5);
  c.rotate(t*1.8);c.setLineDash([5,7]);ring(c,15,col,1.2);
 }else if(k==='spring'){
  dot(c,10,'#59401b');ring(c,10,'#ffcd5d',2);ring(c,7,'#e3872a',1.4);dot(c,4,'#ffeea2');
  for(let i=0;i<4;i++){c.rotate(TAU/4);c.fillStyle='#ffe891';c.fillRect(-2,-14,4,2);}
 }else if(k==='gravity'){
  c.rotate(-t*2);dot(c,15,'#9a68f052');
  for(let i=0;i<3;i++){
   c.rotate(TAU/3);c.strokeStyle='#c9a5ff';c.lineWidth=1.7;c.beginPath();c.arc(-3,-1,12,0,2);c.stroke();
  }
  dot(c,9,'#02040b');ring(c,9,'#ab84ff');
 }else{
  bar(c,45,7,'#172337');bar(c,43,4.8,k==='slide'?'#fdaf64':'#76deff');bar(c,31,1.5,'#26354f');
  if(k==='slide'){c.fillStyle='#fff4cf';c.fillRect(-2,-3,4,6);}
 }
 c.restore();
}
function draw(c,list,t,selection=-1){
 const count=list.filter(p=>p.kind==='portal').length;
 let port=0;
 list.forEach((p,i)=>{
  const a=segment(p,t),j=p.kind==='portal'?port++:0;
  c.save();c.translate(a.x,a.y);c.rotate(a.a);
  icon(c,p.kind,t,j,(j^1)<count);
  if(selection===i){c.setLineDash([2,2]);ring(c,kinds[p.kind][2]+5,'#ffffd5',1.5);}
  c.restore();
 });
}
function stroke(c,l){
 c.save();c.lineCap='round';c.beginPath();c.moveTo(l.x1,l.y1);c.lineTo(l.x2,l.y2);
 for(const [width,color] of [[10,'#66f6cb55'],[4.8,'#5cfcd2'],[1.6,'#fffacc']]){c.strokeStyle=color;c.lineWidth=width;c.stroke();}
 c.restore();
}
root.ForgeBoard={Field,kinds,layouts,preset,snap,free,read,draw,icon,stroke};
})(globalThis);
