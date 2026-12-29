// Emblems, parts and the assembly cradle share the same silhouettes as combat.
(function(root){
'use strict';
const TAU=Math.PI*2,ink='#0a111c',white='#fff8de',cyan='#56e3e3';
function disk(c,r,col,x=0,y=0){c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();}
function arc(c,r,col,w=1,start=0,end=TAU){
 c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.arc(0,0,r,start,end);c.stroke();
}
function poly(c,col,...ps){
 c.beginPath();c.moveTo(ps[0],ps[1]);for(let i=2;i<ps.length;i+=2)c.lineTo(ps[i],ps[i+1]);
 c.closePath();c.fillStyle=col;c.fill();
}
function beam(c,x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h);}
function weapon(c,key,color){
 const shade='#374461';
 c.save();c.lineJoin='round';c.lineCap='round';
 if(key==='blade'){
  for(let i=0;i<2;i++){
   c.rotate(Math.PI);
   arc(c,27,color+'42',4.5,-1.6,.1);arc(c,27,color,1,-1.05,.05);
   poly(c,ink,21,-8,31,-14,29,-6,35,1,26,12,20,9,25,2);
   poly(c,color,23,-7,30,-12,28,-5,33,1,26,10,22,9,27,2);
   poly(c,white,28,-5,33,1,26,10,29,1);
   disk(c,4.5,ink,24,0);disk(c,3.2,color,24,0);disk(c,1.45,white,24,0);
  }
 }else if(key==='rail'){
  beam(c,7,-6,16,12,ink);beam(c,11,-4,11,8,shade);
  for(const y of [-5,2]){beam(c,18,y,15,3,color);beam(c,19,y,13,1.3,white);}
  beam(c,27,-6,3,12,ink);beam(c,28,-5,1,10,shade);
  poly(c,color,6,-1,13,-8,19,-7,16,-1,19,7,13,8);
  disk(c,4,ink,14);disk(c,2.6,white,14);
 }else if(key==='coil'){
  for(let i=0;i<6;i++){
   c.rotate(TAU/6);
   poly(c,ink,10,-6,19,-3,21,0,19,3,10,6);
   poly(c,color,13,-4,19,0,13,4);
   disk(c,1.35,white,18);
   c.beginPath();c.moveTo(18,0);c.lineTo(23,1);c.lineTo(21,4);c.lineTo(24,7);
   c.strokeStyle=color;c.lineWidth=1.25;c.stroke();
  }
 }else{
  for(let i=0;i<3;i++){
   c.rotate(TAU/3);c.save();c.translate(22,0);c.rotate(-.35);
   poly(c,ink,0,-9,7,0,0,9,-7,0);poly(c,color,0,-7,5,0,0,7,-5,0);poly(c,white,0,-6,4,0,0,1);
   disk(c,1.65,ink);c.restore();
  }
 }
 c.restore();
}
function shell(c,key,col){
 const steel='#334258';
 disk(c,15.3,ink);disk(c,14.1,col);disk(c,12,steel);
 poly(c,'#ffffff48',-13,1,-9,-9,-1,-13,8,-9,-5,-4);
 disk(c,10.7,'#121827',0,1);
 if(key==='knight'){
  poly(c,col,-13,-2,-7,-11,0,-15,7,-11,13,-2,3,-4,0,3,-3,-4);
  poly(c,white,-7,-10,0,-14,0,-5,-3,-6);
  for(let i=-1;i<=1;i++)beam(c,i*3-1,4,2,7-Math.abs(i),col);
 }else if(key==='comet'){
  poly(c,ink,-6,11,-21,8,-17,5,-25,-2,-14,-4,-19,-10,-5,-9);
  poly(c,col,-8,9,-18,7,-14,4,-22,-1,-10,-3,-16,-9,-4,-8);
  disk(c,10,ink,2,0);poly(c,white,4,-8,0,-1,4,0,-2,8,0,1,-4,-1);
  return;
 }else if(key==='ghost'){
  disk(c,12,col,0,-1);poly(c,col,-12,-1,-11,11,-7,7,-3,11,1,7,6,11,9,7,11,11,12,0);
  disk(c,2.3,ink,-4,-2);disk(c,2.3,ink,4,-2);disk(c,1.6,ink,0,3);return;
 }else{
  for(const side of [-1,1]){
   c.save();c.scale(side,1);
   if(key==='cat'){
    poly(c,ink,2,-9,10,-17,14,-4,8,0);poly(c,col,4,-9,10,-15,13,-5);poly(c,'#ffb596',8,-9,10,-12,11,-7);
    for(const y of [2,5])poly(c,col,7,y,16,y-1,8,y+2);
   }else if(key==='fox'){
    poly(c,ink,1,-9,15,-17,13,-3,17,1,4,10,0,7);
    poly(c,col,1,-8,14,-15,11,-3,15,0,1,9,4,0);
    poly(c,'#b44340',6,-7,12,-12,10,-4);poly(c,white,1,5,13,1,8,7,0,11);
    poly(c,ink,1,-2,10,-4,7,2,3,4);poly(c,white,2,0,8,-2,6,1);
   }else{
    poly(c,col,0,-6,14,-12,11,-4,4,-2);disk(c,5.7,white,5,0);disk(c,4.3,ink,5,0);disk(c,2,col,5,0);
   }
   c.restore();
  }
  if(key==='fox'){poly(c,ink,-2,6,2,6,0,8);return;}
  if(key==='owl'){poly(c,'#ffb948',-2,4,2,4,0,8);return;}
 }
 for(const side of [-1,1]){
  c.save();c.scale(side,1);poly(c,col,2,1,9,-2,7,2,3,3);disk(c,.95,white,6,1);c.restore();
 }
}
function draw(c,d,x,y,r,angle,info={}){
 c.save();c.translate(x,y);c.scale(r/15,r/15);
 if(info.ward){disk(c,20,'#97faff2d');arc(c,20,'#affff3',1.45);}
 if(d.weapon!=='blade'){c.save();c.rotate(angle);weapon(c,d.weapon,d.color);c.restore();}
 if(d.paint){
  disk(c,15.2,ink);disk(c,14.4,d.color);disk(c,13,ink);
  c.save();c.beginPath();c.arc(0,0,13,0,TAU);c.clip();
  for(let i=0;i<169;i++)if(d.paint[i]!=='0')beam(c,i%13*2-13,Math.floor(i/13)*2-13,2.04,2.04,root.ArenaForge.palette[Number(d.paint[i])-1]);
  c.restore();
 }else shell(c,d.shell,d.color);
 if(d.weapon==='blade'){c.save();c.rotate(angle);weapon(c,d.weapon,d.color);c.restore();}
 if(info.skill>0)arc(c,17.4,white,1,-Math.PI/2,-Math.PI/2+info.skill*TAU);
 for(let i=0;i<(info.charge||0);i++)disk(c,1.8,'#ffde89',-2.3+4.6*i,16);
 c.restore();
}
function emblem(c,id,col){
 c.save();c.lineCap='round';c.lineJoin='round';
 if(root.ArenaForge.parts.weapon[id]){
  c.scale(.56,.56);
  if(id==='rail')c.translate(-18,0);
  else if(id==='blade')c.rotate(-.62);
  weapon(c,id,col);
 }else if(root.ArenaForge.shells[id])shell(c,id,col);
 else if(id==='plate'||id==='aegis'){
  poly(c,col,-14,-9,0,-14,14,-9,11,5,0,14,-11,5);
  poly(c,ink,-10,-7,0,-10,10,-7,8,3,0,10,-8,3);
  if(id==='plate')poly(c,col,-7,-5,0,-8,0,7,-6,2);
  else{beam(c,-1,-6,2,12,white);beam(c,-6,-1,12,2,white);}
 }else if(id==='dynamo'){
  poly(c,col,1,-15,11,-15,3,-3,11,-3,-6,16,-2,3,-10,3);
 }else if(id==='rage'){
  poly(c,col,-15,-4,-6,0,-3,-12,2,-6,11,-15,8,1,14,-1,8,10,0,14,-9,10);
  poly(c,white,0,14,-5,6,-2,7,2,0,5,9);
 }else if(id==='drain'){
  poly(c,col,-10,0,0,-15,10,0);disk(c,10,col,0,3);beam(c,-1.6,-3,3.2,12,ink);beam(c,-6,1,12,3.2,ink);
 }else if(id==='frost'){
  for(let i=0;i<6;i++){c.rotate(TAU/6);poly(c,col,-1.4,0,-1.4,-7,-6,-11,-1,-10,0,-16,1,-10,6,-11,1.4,-7,1.4,0);}
 }else if(id==='storm'){
  for(let i=-1;i<=1;i++){c.save();c.translate(i*9,Math.abs(i)*4);poly(c,col,-4,0,8,-16,4,4);disk(c,4,col,0,3);disk(c,2,white,0,4);c.restore();}
 }else{
  for(let i=0;i<6;i++){c.rotate(TAU/6);poly(c,col,-3,-6,0,-16,3,-6);}
  disk(c,5,white);
 }
 c.restore();
}
function field(c,a){
 const {left,top,width,height}=a;
 c.save();c.translate(left,top);
 const g=c.createRadialGradient(width/2,height/2,0,width/2,height/2,Math.max(width,height)*.74);
 g.addColorStop(0,'#232b34');g.addColorStop(1,'#11141b');
 beam(c,0,0,width,height,g);
 const r=Math.min(width,height);
 c.beginPath();
 for(let x=width/2%20;x<width;x+=20){c.moveTo(x,0);c.lineTo(x,height);}
 for(let y=height/2%20;y<height;y+=20){c.moveTo(0,y);c.lineTo(width,y);}
 c.lineWidth=.44;c.strokeStyle='#d7e6ed16';c.stroke();
 c.translate(width/2,height/2);
 arc(c,r*.22,'#edce912a',.7);
 for(let i=0;i<4;i++){c.rotate(Math.PI/2);beam(c,-1,-r*.22-2,2,4,'#efd7b166');}
 c.setLineDash([3,5]);arc(c,r*.39,'#ecd19b38',.55);
 c.restore();
}
function cradle(c,d,time){
 c.save();c.scale(c.canvas.width/240,c.canvas.height/240);
 field(c,{left:0,top:0,width:240,height:240});
 c.translate(120,120);
 const glow=c.createRadialGradient(0,0,14,0,0,112);glow.addColorStop(0,d.color+'5c');glow.addColorStop(1,d.color+'00');
 disk(c,112,glow);arc(c,80,d.color+'34',12);arc(c,74,d.color+'aa',.6);
 for(let i=0;i<60;i++){
  c.rotate(TAU/60);beam(c,-.35,-95,.7,i%5?2:6,i%5?'#8bb6d455':d.color+'a4');
 }
 c.save();c.rotate(time*.15);
 for(let i=0;i<4;i++){
  c.rotate(TAU/4);arc(c,85,d.color,1.5,0,.55);arc(c,63,'#d0f8ff55',.65,.35,.75);
  poly(c,d.color,84,-3,89,-1,84,2);
 }
 c.restore();
 const angle=d.weapon==='blade'?-.46+time*.8:d.weapon==='rail'?-.6+Math.sin(time)*.35:time*.32;
 draw(c,d,0,0,39,angle);
 c.restore();
}
function viewer(sim,canvas,showTeams=true){
 const renderer=new root.BallBattle.CanvasRenderer(canvas,sim.engine,{enableGpu:false,fitArenaAspect:true,targetPixelSize:800,
  teamColors:showTeams?root.ArenaApp.teamColors:null});
 renderer.readArenaShakeOffset=()=>({x:0,y:0});
 const {left:x,top:y,width,height}=sim.engine.arena,view={x,y,width,height};
 return ()=>{
  renderer.draw(view,(c,a)=>{field(c,a);sim.mechanisms.workshop?.draw(c);});
  const c=canvas.getContext('2d'),{scale,x,y}=renderer.viewportTransform(view);
  c.save();c.setTransform(scale,0,0,scale,x,y);sim.mechanisms.draw(c);c.restore();
 };
}
root.ForgeArt={draw,shell,field,emblem,cradle,viewer};
})(globalThis);
