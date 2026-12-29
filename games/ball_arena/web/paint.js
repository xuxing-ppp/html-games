(function(){
'use strict';
const $=id=>document.getElementById(id),cv=$('pixel-art'),c=cv.getContext('2d');
let pixels=[],history=[],mirror=false,brush=1,contact=null,keyCursor=null;
const inside=(x,y)=>x>=0&&x<13&&y>=0&&y<13&&Math.hypot(x-6,y-6)<6.5;
function render(){
 c.clearRect(0,0,520,520);
 for(let y=0;y<13;y++)for(let x=0;x<13;x++){
  if(!inside(x,y))continue;
  const v=pixels[y*13+x];
  c.fillStyle=ArenaForge.palette[v-1]||'#0a111c';c.fillRect(x*40+1,y*40+1,38,38);
 }
 if(keyCursor){c.strokeStyle='#ffda75';c.lineWidth=4;c.strokeRect(keyCursor.x*40+2,keyCursor.y*40+2,36,36);}
 $('pixel-undo').disabled=!history.length;
 $('pixel-mirror').setAttribute('aria-pressed',String(mirror));
 $('pixel-erase').setAttribute('aria-pressed',String(!brush));
 document.querySelectorAll('[data-pen]').forEach(el=>el.setAttribute('aria-pressed',String(Number(el.dataset.pen)===brush)));
}
function remember(){history.push(pixels.slice());if(history.length>30)history.shift();}
function stamp(x,y){
 if(!inside(x,y))return;
 pixels[y*13+x]=brush;if(mirror)pixels[y*13+12-x]=brush;
}
function drag(e){
 if(e.pointerId!==contact?.id)return;
 const r=cv.getBoundingClientRect(),x=(e.clientX-r.left)*13/r.width,y=(e.clientY-r.top)*13/r.height;
 const dx=x-(contact.x??x),dy=y-(contact.y??y),n=Math.min(40,Math.max(1,Math.ceil(Math.hypot(dx,dy)*2)));
 for(let i=0;i<n;i++)stamp(Math.floor(x-dx*i/n),Math.floor(y-dy*i/n));
 contact.x=x;contact.y=y;render();
}
cv.onpointerdown=e=>{
 if(contact)return;
 cv.setPointerCapture(e.pointerId);keyCursor=null;remember();contact={id:e.pointerId};drag(e);
};
cv.onpointermove=drag;
cv.onpointerup=cv.onpointercancel=e=>{if(e.pointerId===contact?.id)contact=null;};
cv.onkeydown=e=>{
 if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space'].includes(e.code))return;
 e.preventDefault();if(!keyCursor)keyCursor={x:6,y:6};
 const x=keyCursor.x+(e.code==='ArrowRight')-(e.code==='ArrowLeft'),y=keyCursor.y+(e.code==='ArrowDown')-(e.code==='ArrowUp');
 if(inside(x,y))keyCursor={x,y};
 if(e.code==='Space'){remember();stamp(x,y);}
 render();
};
$('pixel-palette').innerHTML=ArenaForge.palette.map((col,i)=>'<button data-pen="'+(i+1)+'" style="background:'+col+'" aria-label="画笔 '+(i+1)+'"></button>').join('');
$('pixel-palette').onclick=e=>{if(e.target.dataset.pen){brush=Number(e.target.dataset.pen);render();}};
$('pixel-erase').onclick=()=>{brush=0;render();};
$('pixel-mirror').onclick=()=>{mirror=!mirror;render();};
$('pixel-undo').onclick=()=>{if(history.length){pixels=history.pop();render();}};
$('pixel-wipe').onclick=()=>{remember();pixels.fill(0);render();};
$('pixel-open').onclick=()=>{
 const paint=ArenaStudio.project.orb.paint;
 history=[];keyCursor=null;contact=null;
 pixels=paint?Array.from(paint,Number):Array(169).fill(0);
 if(!paint){
  for(let x=2;x<=10;x++)for(let y=2;y<=5;y++)if(y>=Math.min(5,Math.abs(6-x)+2,Math.abs(x-2)+2,Math.abs(x-10)+2))pixels[y*13+x]=2;
  for(const x of [4,8])for(const y of [7,8,9])pixels[13*y+x]=8;
 }
 render();$('pixel-dialog').showModal();
};
$('pixel-apply').onclick=()=>{ArenaStudio.paint(pixels.join(''));$('pixel-dialog').close();};
})();
