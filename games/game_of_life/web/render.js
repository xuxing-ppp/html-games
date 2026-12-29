(function(root){const canvas=document.getElementById('grid'),ctx=canvas.getContext('2d');let W=1,H=1,last=null,conf=null,cam={m:1,centerC:30,centerR:20},grid=true,stamp=null,pointer=null,onresize=()=>{};const image=document.createElement('canvas');
const leafSize=8;
function size(){W=Math.max(1,canvas.clientWidth);H=Math.max(1,canvas.clientHeight);const d=devicePixelRatio||1;canvas.width=Math.round(W*d);canvas.height=Math.round(H*d);ctx.setTransform(d,0,0,d,0,0);draw();onresize();}new ResizeObserver(size).observe(canvas);
function geom(){const scale=conf?Math.min(W/conf.cols,H/conf.rows)*cam.m:1;return{scale,c0:cam.centerC-W/2/scale,r0:cam.centerR-H/2/scale};}
function clamp(){if(!conf)return;const {scale}=geom();const hw=W/scale/2,hh=H/scale/2;cam.centerC=hw*2>=conf.cols?conf.cols/2:Math.max(hw,Math.min(conf.cols-hw,cam.centerC));cam.centerR=hh*2>=conf.rows?conf.rows/2:Math.max(hh,Math.min(conf.rows-hh,cam.centerR));}
function request(){
  clamp();
  const g=geom();
  if(g.scale>=leafSize){
    // One exact value per cell suffices for the botanical renderer. Include
    // a one-cell border so the live neighborhood can be inspected.
    return {tiles:true,scale:1,c0:Math.floor(g.c0)-1,r0:Math.floor(g.r0)-1,
      width:Math.ceil(W/g.scale)+3,height:Math.ceil(H/g.scale)+3};
  }
  const factor=Math.min(1,900/W,600/H);return{width:Math.max(1,Math.ceil(W*factor)),height:Math.max(1,Math.ceil(H*factor)),scale:g.scale*factor,c0:g.c0,r0:g.r0};}
function cell(x,y){const g=geom();return[Math.floor(g.r0+y/g.scale),Math.floor(g.c0+x/g.scale)];}
function read(r,c) {
  if (!last?.view.tiles) return null;
  if (conf.pbc) {
    r=(r+conf.rows)%conf.rows;c=(c+conf.cols)%conf.cols;
  }
  if (r<0||r>=conf.rows||c<0||c>=conf.cols)return 0;
  r-=last.view.r0;c-=last.view.c0;
  if(r<0||c<0||r>=last.height||c>=last.width)return null;
  return last.data[r*last.width+c];
}
function inspect(r,c) {
  if(!conf || r<0 || c<0 || r>=conf.rows || c>=conf.cols)return null;
  const active=read(r,c);
  if(active===null)return null;
  let count=0;
  for(let y=r-1;y<=r+1;y++)for(let x=c-1;x<=c+1;x++){
    if(y===r&&x===c)continue;
    const v=read(y,x);if(v===null)return null;
    count+=v;
  }
  if(conf.mode==='logistic')return '叶量 '+active.toFixed(2)+' · 邻域总量 '+count.toFixed(2);
  const next=(active?conf.survive:conf.birth).includes(count);
  return '周围 '+count+' 片叶子，下一代'+(next?(active?'留下':'发芽'):(active?'凋落':'仍是空格'));
}
function draw(){
  ctx.clearRect(0,0,W,H);
  if(!conf)return;
  const g=geom(), s=g.scale, turned=getComputedStyle(canvas).transform!=='none';
  const tiled=grid&&s>=22;
  if(grid&&s>=leafSize){
    ctx.beginPath();
    ctx.roundRect(-g.c0*s,-g.r0*s,conf.cols*s,conf.rows*s,6);
    ctx.strokeStyle='#fbf4d8';ctx.lineWidth=9;ctx.stroke();
  }
  ctx.save();ctx.beginPath();ctx.rect(-g.c0*s,-g.r0*s,conf.cols*s,conf.rows*s);
  ctx.clip();ctx.fillStyle=tiled?'#b5c894':'#fffbe8';ctx.fillRect(0,0,W,H);
  if(last?.view.tiles){
    const v=last.view;
    for(let y=0;y<last.height;y++)for(let x=0;x<last.width;x++){
      const r=y+v.r0,c=x+v.c0;
      if(r<0||r>=conf.rows||c<0||c>=conf.cols)continue;
      const life=last.data[y*last.width+x];
      if(tiled||life) Pond.cell(ctx,(c-g.c0)*s,(r-g.r0)*s,s,life,tiled,false,turned);
    }
  }else if(last){
    const v=last.view;ctx.imageSmoothingEnabled=false;
    ctx.drawImage(image,(v.c0-g.c0)*s,(v.r0-g.r0)*s,last.width/v.scale*s,last.height/v.scale*s);
  }
  if(grid&&!tiled&&s>=3){
    // At this scale the gaps between tile sprites are subpixel. A single
    // pixel-aligned grid keeps fractional zoom levels from producing bands.
    ctx.strokeStyle='#50854b50';ctx.lineWidth=1;ctx.beginPath();
    for(let c=Math.max(0,Math.ceil(g.c0));c<=Math.min(conf.cols,g.c0+W/s);c++){
      const x=Math.floor((c-g.c0)*s)+.5;ctx.moveTo(x,0);ctx.lineTo(x,H);
    }
    for(let r=Math.max(0,Math.ceil(g.r0));r<=Math.min(conf.rows,g.r0+H/s);r++){
      const y=Math.floor((r-g.r0)*s)+.5;ctx.moveTo(0,y);ctx.lineTo(W,y);
    }
    ctx.stroke();
  }
  if(pointer && stamp){
    for(const [r,c] of LifeCore.place(stamp,...pointer)) {
      const x=(c-g.c0)*s,y=(r-g.r0)*s;
      if(s>=leafSize)Pond.cell(ctx,x,y,s,1,true,true,turned);
      else {ctx.fillStyle='#c78526';ctx.fillRect(x,y,Math.max(1,s),Math.max(1,s));}
    }
  }else if(pointer && s>=leafSize){
    const [r,c]=pointer;
    ctx.fillStyle='#fadb5138';ctx.fillRect((c-g.c0-1)*s,(r-g.r0-1)*s,s*3,s*3);
    ctx.lineWidth=Math.max(1,s*.045);ctx.strokeStyle='#90601d';
    ctx.strokeRect((c-g.c0+.04)*s,(r-g.r0+.04)*s,.92*s,.92*s);
  }
  ctx.restore();
}
function accept(m){last=m;if(m.view.tiles){draw();return;}image.width=m.width;image.height=m.height;const g=image.getContext('2d'),im=g.createImageData(m.width,m.height);for(let i=0;i<m.data.length;i++){const v=Math.max(0,Math.min(1,m.data[i]));im.data[i*4]=Math.round(248-v*218);im.data[i*4+1]=Math.round(247-v*165);im.data[i*4+2]=Math.round(237-v*181);im.data[i*4+3]=255;}g.putImageData(im,0,0);draw();}
function configure(c,snapshotCam){canvas.parentElement.classList.toggle('wide-grid',c.cols>c.rows);conf=c;last=null;cam=snapshotCam&&Number.isFinite(snapshotCam.m)&&snapshotCam.m>=1&&Number.isFinite(snapshotCam.centerC)&&Number.isFinite(snapshotCam.centerR)?{...snapshotCam}:{m:1,centerC:c.cols/2,centerR:c.rows/2};clamp();draw();}
function zoom(f,x=W/2,y=H/2){if(!conf)return;const g=geom(),col=g.c0+x/g.scale,row=g.r0+y/g.scale;cam.m=Math.max(1,Math.min(60/Math.min(W/conf.cols,H/conf.rows),cam.m*f));const s=geom().scale;cam.centerC=col+(W/2-x)/s;cam.centerR=row+(H/2-y)/s;clamp();draw();}
root.LifeView={inspect,rules(c){conf=c;},get transposed(){return getComputedStyle(canvas).transform!=='none';},configure,accept,request,cell,geom,zoom,draw,get camera(){return{...cam}},set camera(v){cam=v;clamp();draw()},set grid(v){grid=v;draw()},set stamp(v){stamp=v;draw()},set pointer(v){pointer=v;draw()},get size(){return{width:W,height:H}},fit(){if(conf){cam={m:1,centerC:conf.cols/2,centerR:conf.rows/2};draw();}},pan(dx,dy){const g=geom();cam.centerC-=dx/g.scale;cam.centerR-=dy/g.scale;clamp();draw();},set onresize(fn){onresize=fn;}};
// A real specimen in the proposed rule, reset on edits. This preview never
// touches the user's running grid and only the preview has a round rim.
const dish=document.getElementById('dish'), dc=dish.getContext('2d');
dish.width=dish.height=440;
let preview, sample, turns=0;
function resetSpecimen() {
  turns=0;
  sample=new Uint8Array(121);
  for(const i of [48,49,50,60,71]) sample[i]=1;
}
function specimen(){
  if(!preview || document.body.dataset.scene!=='setup')return;
  if(turns>=14 || !sample.some(Boolean))resetSpecimen();
  dc.fillStyle='#c4d6a5';dc.fillRect(0,0,440,440);
  sample.forEach((v,i)=>Pond.cell(dc,(i%11)*40,Math.floor(i/11)*40,40,v));
  document.getElementById('preview-text').textContent='规则预览 · 第 '+turns+' 代';
  sample=LifeCore.step(sample,preview);turns++;
}
root.LifeView.preview=(c)=>{
  if(!c){preview=null;return;}
  preview={...c,cols:11,rows:11};resetSpecimen();specimen();
};
setInterval(()=>{if(!matchMedia('(prefers-reduced-motion: reduce)').matches)specimen();},600);
})(globalThis);
