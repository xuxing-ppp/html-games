// Local battle field. Cache the grid and punched-out obstacles until the geometry changes.
(function(root) {
  'use strict';
  const canvas=document.getElementById('board'), ctx=canvas.getContext('2d');
  const floor=document.createElement('canvas');
  const tau=Math.PI*2;
  let width=0,height=0,scale=1,ox=0,oy=0,landscape,holes;
  function resize() {
    const r=canvas.getBoundingClientRect(),d=devicePixelRatio||1;
    width=r.width;height=r.height;
    canvas.width=Math.round(width*d);canvas.height=Math.round(height*d);
    ctx.setTransform(d,0,0,d,0,0);
    scale=Math.max(.1,Math.min((width-24)/48,(height-20)/30));
    ox=width/2;oy=height/2;landscape=null;
  }
  new ResizeObserver(resize).observe(canvas);
  function to(p) {return {x:ox+p.x*scale,y:oy-p.y*scale};}
  function from(x,y) {return {x:(x-ox)/scale,y:(oy-y)/scale};}
  function path(points,color,lw=1) {
    ctx.beginPath();
    points.forEach((p,i)=>{
      p=to(p);
      if(i) ctx.lineTo(p.x,p.y);else ctx.moveTo(p.x,p.y);
    });
    ctx.strokeStyle=color;ctx.lineWidth=lw;ctx.stroke();
  }
  function circle(x,y,r,fill,stroke,line=1) {
    ctx.beginPath();ctx.arc(x,y,r,0,tau);
    if(fill) {ctx.fillStyle=fill;ctx.fill();}
    if(stroke) {ctx.strokeStyle=stroke;ctx.lineWidth=line;ctx.stroke();}
  }
  function obstacle(o) {
    const p=to(o);
    ctx.save();
    ctx.translate(p.x,p.y);
    ctx.scale(scale,scale);
    const shape=new Path2D();
    if(o.r) shape.arc(0,0,o.r,0,tau);
    else shape.rect(-o.w/2,-o.h/2,o.w,o.h);
    // Sequential inverse clips also leave intersecting impact holes open.
    for(const h of o.holes) {
      ctx.beginPath();ctx.rect(-4,-4,8,8);
      ctx.moveTo(h.x-o.x+h.r,o.y-h.y);
      ctx.arc(h.x-o.x,o.y-h.y,h.r,0,tau);
      ctx.clip('evenodd');
    }
    ctx.fillStyle='#425372';ctx.fill(shape);ctx.clip(shape);
    if(o.r) {
      // The collision surface remains a circle, with a faceted rocky core.
      Space.rock(0,0,o.r);
    } else {
      ctx.fillStyle='#7182a2';ctx.fillRect(-o.w/2,-o.h/2,o.w-.18,o.h-.18);
      ctx.lineWidth=.35;ctx.strokeStyle='#4e5d7a';
      for(let i=-5;i<=6;i++) {
        ctx.beginPath();ctx.moveTo(i-2,4);ctx.lineTo(i+2,-4);ctx.stroke();
      }
    }
    ctx.lineWidth=2/scale;ctx.strokeStyle='#b9cbe0';ctx.stroke(shape);
    ctx.restore();
  }
  function ground(w) {
    const cuts=w.obstacles.reduce((v,o)=>v+o.holes.length,0);
    if(w===landscape&&cuts===holes) {ctx.drawImage(floor,0,0,width,height);return;}
    landscape=w;holes=cuts;
    Space.sky();
    ctx.fillStyle='#061832b8';ctx.fillRect(0,0,width,height);
    ctx.font='12px Menlo,monospace';ctx.textAlign='center';
    for(let axis=0;axis<2;axis++) {
      const end=axis===0?24:15, across=axis===0?15:24;
      for(let i=-end;i<=end;i++) {
        const xy=n=>axis===0?{x:i,y:n}:{x:n,y:i};
        path([xy(-across),xy(across)],i===0?'#819fb6':i%5===0?'#45708b99':'#3a6b873d');
        if(i%(scale<10?10:5)===0&&(axis===0||i)) {
          const p=to(xy(0));ctx.fillStyle='#93b0c7';
          ctx.fillText(i,p.x+(axis?16:0),p.y+(axis?4:15));
        }
      }
    }
    ctx.lineWidth=1;ctx.strokeStyle='#6996b2';
    ctx.strokeRect(ox-24*scale,oy-15*scale,48*scale,30*scale);
    for(const o of w.obstacles) obstacle(o);
    floor.width=canvas.width;floor.height=canvas.height;
    floor.getContext('2d').drawImage(canvas,0,0);
  }
  function pilot(p,coords,active) {
    const s=to(p),r=Math.max(6,.59*scale);
    if(active) {
      circle(s.x,s.y,r+6,p.color+'3a','#fff5cf',2);
      ctx.save();ctx.translate(s.x,s.y);ctx.rotate(Math.PI/4);
      ctx.fillStyle='#fff5cf';ctx.fillRect(r+3,r+3,5,5);ctx.restore();
    }
    circle(s.x,s.y,r,p.color,'#051827',2);
    circle(s.x-r*.19,s.y-r*.04,r*.68,'#0a2637','#f3ffec',1);
    circle(s.x-r*.38,s.y-r*.24,r*.21,'#fff');
    circle(s.x+r*.05,s.y+r*.08,r*.10,'#a5fbfc');
    const nameY=Math.max(14,s.y-r-10);
    ctx.font='bold 13px "PingFang SC",sans-serif';
    ctx.lineWidth=3;ctx.strokeStyle='#05172b';
    ctx.strokeText(p.name,s.x,nameY);
    ctx.fillStyle='#eef3f4';ctx.fillText(p.name,s.x,nameY);
    for(let i=0;i<3;i++) {
      ctx.fillStyle=i<p.hp?p.color:'#33485a';
      ctx.fillRect(s.x-12+i*9,s.y+r+9,6,4);
    }
    if(coords) {
      ctx.font='11px Menlo,monospace';
      const text='('+p.x.toFixed(1)+', '+p.y.toFixed(1)+')';
      const x=Math.max(47,Math.min(width-47,s.x)), y=Math.min(height-4,s.y+r+28);
      ctx.strokeText(text,x,y);ctx.fillStyle='#e4fbff';ctx.fillText(text,x,y);
    }
  }
  function draw(w,curve,bullets,coords,move,fx,target,active,t) {
    if(!width||!height) return;
    ground(w);
    ctx.textAlign='center';
    if(curve) {
      ctx.save();
      ctx.beginPath();ctx.rect(ox-24*scale,oy-15*scale,48*scale,30*scale);ctx.clip();
      let points=[];
      function flush() {
        if(points.length) {
          path(points,'#fa934b33',6);
          ctx.setLineDash([7,6]);path(points,'#ffac61',2);ctx.setLineDash([]);
          points=[];
        }
      }
      for(let x=-24;x<=24;x+=.055) {
        if(curve.block&&(x-curve.block.x)*(target.x-active.x)>0) continue;
        const y=curve.value(x);
        if(y===null||Math.abs(y)>100||points.length&&Math.abs(y-points.at(-1).y)>10) flush();
        else points.push({x,y});
      }
      flush();ctx.restore();
      if(curve.block) {
        const p=to(curve.block);
        circle(p.x,p.y,7,'#ff783e','#fff5cf',1.5);
        ctx.fillStyle='#071932';ctx.font='bold 14px sans-serif';ctx.fillText('×',p.x,p.y+5);
      }
    }
    for(const b of bullets) {
      path(b.trail,'#ff7542',4);path(b.trail,'#ffdc73',1.7);
      if(!b.alive) continue;
      const p=to(b), prev=to(b.trail.at(-2)||b);
      Space.rocket(p.x,p.y,Math.max(9,scale*.78),Math.atan2(p.y-prev.y,p.x-prev.x),t);
    }
    for(const p of w.players) if(p.hp>0) pilot(p,coords,p===active);
    if(target) {
      const p=to(target),r=Math.max(10,scale*.8);
      ctx.setLineDash([4,3]);
      circle(p.x,p.y,r,null,curve?.locked?'#55f1d4':'#ffb13b',2);
      ctx.setLineDash([]);
    }
    if(move) {
      const p=to(move);
      circle(p.x,p.y,Math.max(8,.65*scale),null,move.valid?'#75d9a4':'#ff7771',2);
    }
    Space.blast(fx,to,scale);
  }
  root.MissileView={draw,to,from,resize};
})(globalThis);
