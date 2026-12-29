/* Self-contained worker factory. The fallback uses the same chunked engine. */
function lifeEngine(send,core){
let a,b,c=null,generation=0,running=false,speed=12,busy=false,timer=null,queue=[],view=null,pop=0,epoch=0,rendering=false,renderAgain=false;
const later=()=>new Promise(r=>setTimeout(r,0));
function fail(e){send({type:'error',message:e.message||String(e)});}
function status(){send({type:'status',generation,pop,running,speed,config:c,busy});}
async function chunks(fn,rows){const batch=Math.max(1,Math.floor(80000/c.cols));for(let r=0;r<rows;r+=batch){fn(r,Math.min(rows,r+batch));await later();}}
async function render(){if(!c||!view||!a)return;if(rendering){renderAgain=true;return;}rendering=true;const v={...view},token=epoch,src=a,conf=c;const w=v.width,h=v.height,data=new Float32Array(w*h),counts=new Uint32Array(w*h);const startR=Math.max(0,Math.floor(v.r0)),endR=Math.min(c.rows,Math.ceil(v.r0+h/v.scale)),startC=Math.max(0,Math.floor(v.c0)),endC=Math.min(c.cols,Math.ceil(v.c0+w/v.scale));
 // Accumulate every cell for density overview; at high zoom sample pixel centers.
 if(v.scale>=1){for(let y=0;y<h;y++){const r=Math.floor(v.r0+(y+.5)/v.scale);if(r<0||r>=conf.rows)continue;for(let x=0;x<w;x++){const col=Math.floor(v.c0+(x+.5)/v.scale);if(col>=0&&col<conf.cols)data[y*w+x]=src[r*conf.cols+col];}if(y%40===0)await later();}}
 else {for(let r=startR;r<endR;r++){const y=Math.floor((r-v.r0)*v.scale);if(y<0||y>=h)continue;for(let col=startC;col<endC;col++){const x=Math.floor((col-v.c0)*v.scale);if(x>=0&&x<w){const i=y*w+x;data[i]+=src[r*conf.cols+col];counts[i]++;}}if(r%Math.max(1,Math.floor(100000/conf.cols))===0)await later();}for(let i=0;i<data.length;i++)if(counts[i])data[i]/=counts[i];}
 if(token===epoch)send({type:'view',data,width:w,height:h,view:v,generation,pop});rendering=false;if(renderAgain){renderAgain=false;render();}}
async function nextStep(){if(busy||!c)return;busy=true;status();try{let count=0;await chunks((r0,r1)=>{core.rowsStep(a,b,c,r0,r1);for(let i=r0*c.cols;i<r1*c.cols;i++)if(b[i]>.5)count++;},c.rows);[a,b]=[b,a];generation++;pop=count;epoch++;}catch(e){running=false;fail(e);}busy=false;await drain();status();render();schedule();}
function schedule(){clearTimeout(timer);if(running&&!busy)timer=setTimeout(nextStep,1000/speed);}
async function fill(random){busy=true;status();let count=0;await chunks((r0,r1)=>{for(let i=r0*c.cols;i<r1*c.cols;i++){a[i]=random&&Math.random()<.25?1:0;if(a[i]>.5)count++;}},c.rows);pop=count;epoch++;busy=false;status();render();await drain();schedule();}
function edit(cells){for(const [r,col,v]of cells){if(r<0||col<0||r>=c.rows||col>=c.cols)continue;const i=r*c.cols+col;pop+=(v>.5?1:0)-(a[i]>.5?1:0);a[i]=v;}epoch++;render();status();}
async function exportState(id,extra){busy=true;status();try{const runs=[];let value=a[0],count=0;for(let i=0;i<a.length;i++){if(a[i]===value)count++;else{runs.push([value,count]);value=a[i];count=1;}if(i%1000000===0)await later();}runs.push([value,count]);send({type:'export',id,snapshot:{format:'life-lab',version:1,config:c,generation,speed,view:extra,runs}});}catch(e){fail(e);}busy=false;await drain();schedule();status();}
async function init(config,snapshot){const conf=core.validate({...config});let aa,bb;try{aa=conf.mode==='classic'?new Uint8Array(conf.cols*conf.rows):new Float32Array(conf.cols*conf.rows);bb=new aa.constructor(aa.length);}catch{throw Error('此地图所需内存不足，请减小行列数后重试');}let count=0;
 if(snapshot){if(snapshot.format!=='life-lab'||snapshot.version!==1||!Array.isArray(snapshot.runs))throw Error('不支持的实验快照');if(!Number.isSafeInteger(snapshot.generation)||snapshot.generation<0||!Number.isFinite(snapshot.speed)||snapshot.speed<1||snapshot.speed>60)throw Error('快照状态无效');let i=0;for(const pair of snapshot.runs){if(!Array.isArray(pair)||pair.length!==2)throw Error('细胞数据无效');const[v,n]=pair;if(!Number.isFinite(v)||v<0||v>1||conf.mode==='classic'&&v!==0&&v!==1||!Number.isSafeInteger(n)||n<=0||i+n>aa.length)throw Error('细胞数据无效');aa.fill(v,i,i+n);if(v>.5)count+=n;i+=n;}if(i!==aa.length)throw Error('快照细胞数量与地图尺寸不符');}
 clearTimeout(timer);running=false;c=conf;a=aa;b=bb;generation=snapshot?.generation||0;speed=snapshot?.speed||12;pop=count;epoch++;send({type:'ready',config:c,snapshotView:snapshot?.view});status();render();}
async function drain(){while(queue.length&&!busy){const m=queue.shift();await execute(m);}}
function cut(m) {
  const points=[];
  const row=Math.floor(m.row),col=Math.floor(m.col);
  for(let y=-3;y<=3;y++)for(let x=-5;x<=5;x++){
    const r=y+row,k=x+col;
    if(r>=0&&r<c.rows&&k>=0&&k<c.cols&&a[r*c.cols+k]>.5)points.push([y,x]);
  }
  send({type:'cut',points});
}
async function execute(m){try{switch(m.type){case'init':await init(m.config,m.snapshot);break;case'step':await nextStep();break;case'cut':cut(m);break;case'edit':edit(m.cells);break;case'clear':await fill(false);break;case'random':await fill(true);break;case'params':c=core.validate({...c,...m.params});epoch++;status();break;case'export':await exportState(m.id,m.view);break;}}catch(e){fail(e);}}
return function(m){if(m.type==='terminate'){running=false;clearTimeout(timer);queue=[];epoch++;return;}if(m.type==='view'){view=m.view;render();return;}if(m.type==='running'){running=m.value;schedule();status();return;}if(m.type==='speed'){speed=Math.max(1,Math.min(60,m.value));schedule();status();return;}if(busy){queue.push(m);return;}execute(m);};
}
function createLifeEngine(onmessage){const coreCode=`const parseRule=${LifeCore.parseRule.toString()};const core={parseRule,validate:${LifeCore.validate.toString()},rowsStep:${LifeCore.rowsStep.toString()}};`;
try{const blob=new Blob([coreCode,'const handle=(',lifeEngine.toString(),')(m=>postMessage(m),core);onmessage=e=>handle(e.data);'],{type:'application/javascript'}),url=URL.createObjectURL(blob),worker=new Worker(url);URL.revokeObjectURL(url);let fallback=null,pending=[],ready=false,active=true;const emit=m=>{if(active)onmessage(m);};const deliver=e=>{ready=true;pending=[];emit(e.data);};worker.onmessage=deliver;worker.onerror=e=>{e.preventDefault();worker.terminate();if(ready){onmessage({type:'error',message:'计算线程中断，请返回主界面重新开始'});return;}fallback=lifeEngine(emit,LifeCore);for(const m of pending)fallback(m);pending=[];};return{postMessage(m){if(fallback)fallback(m);else{if(!ready)pending.push(m);worker.postMessage(m);}},terminate(){active=false;if(fallback)fallback({type:'terminate'});worker.terminate();}};}catch{let active=true;const handle=lifeEngine(m=>{if(active)onmessage(m);},LifeCore);return{postMessage:handle,terminate(){active=false;handle({type:'terminate'});}};}}
