(function (root) {
  'use strict';
  const {W,H,FPS,DAY,clamp,index,climate,coats,named,WATER,TREES,ROCK,radii}=EcoWorld;
  const TAU=Math.PI*2;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function disk(g,x,y,rx,ry,color,angle=0) {
    g.fillStyle=color; g.beginPath();g.ellipse(x,y,rx,ry,angle,0,TAU);g.fill();
  }
  function stroke(g,x,y,xx,yy,color,width) {
    g.strokeStyle=color;g.lineWidth=width;g.beginPath();g.moveTo(x,y);g.lineTo(xx,yy);g.stroke();
  }
  function path(g,color,...p) {
    g.fillStyle=color;g.beginPath();g.moveTo(p[0],p[1]);
    for (let i=2;i<p.length;i+=2) g.lineTo(p[i],p[i+1]);
    g.closePath();g.fill();
  }
  function beam(g,x,y,r,color) {
    const l=g.createRadialGradient(x,y,0,x,y,r);l.addColorStop(0,color);l.addColorStop(1,color.slice(0,7)+'00');
    disk(g,x,y,r,r,l);
  }
  function blossom(g,x,y,r,color) {
    for(let j=0;j<5;j++) disk(g,x+Math.cos(j*TAU/5)*r*.63,y+Math.sin(j*TAU/5)*r*.63,r*.43,r*.43,color);
    disk(g,x,y,r*.32,r*.32,'#ffb037');
  }
  function plantSprite(stage,variation,season) {
    const c=document.createElement('canvas');c.width=c.height=58;
    const g=c.getContext('2d'), k=[.48,.74,.95,1][stage];
    g.translate(29,45);g.scale(46*k,46*k);
    disk(g,0,0,.43,.14,'#244d4122');
    const shade=['#398749','#35864c','#a56b38','#579275'][season];
    const light=['#a9e451','#aada4f','#f7b342','#a7c891'][season];
    const mid=['#61b54a','#57a946','#e1942e','#72a883'][season];
    for(let i=0;i<7;i++) {
      const a=(i%2?-1:1)*(.22+.15*i);
      const h=.27+.05*Math.sin(variation*10+i);
      disk(g,Math.sin(a)*h,-Math.cos(a)*h,h,.09,i<3?shade:mid,a-Math.PI/2);
      disk(g,Math.sin(a)*h*1.34,-Math.cos(a)*h*1.34,h*.53,.036,light,a-Math.PI/2);
    }
    if (stage>=2 && variation%3===0) {
      stroke(g,0,-.08,-.09,-.62,shade,.044);
      const tint=['#fff3c0','#fa7668','#fffefa','#be8ad9'][variation/3];
      blossom(g,-.09,-.62,.178,tint);
      if (stage===3) blossom(g,.22,-.41,.119,tint);
    } else if (stage>=2 && variation===7) {
      for(let j=0;j<3;j++) {
        const x=Math.cos(j*2)*.16, y=-.39+Math.sin(j*2)*.13;
        disk(g,x,y,.105,.107,'#ec5953');disk(g,x-.02,y-.03,.032,.027,'#ffc997');
      }
    }
    return c;
  }

  // The animal is drawn in local coordinates facing right. Joint poses use
  // distance walked, so paw cycles stay in step with the simulation speed.
  function animal(g,a,age,time,face,portrait=false,blend=0) {
    const fox=!!a.kind, fur=coats[a.kind][a.coat][1];
    const skin=fox?'#ffefcb':'#fffaf0', shadow='#63312440', ink='#372a2c';
    const stride=reduced.matches?0:Math.sin((a.stride+Math.hypot(a.vx||0,a.vy||0)*blend/FPS)*5.7);
    const breath=reduced.matches?0:Math.sin(time*2.65+a.id*19);
    const running=a.state==='hunt'||a.state==='flee';
    const eat=a.state==='eat',sleep=a.state==='sleep';
    const effort=portrait||reduced.matches?0:Math.min(1,Math.hypot(a.vx,a.vy)/2);
    const hop=(fox?.085:.22)*effort*Math.max(0,stride);
    const sway=breath*.035;
    g.save();
    const scale=portrait?1:a.size*(.67+.33*clamp(age,0,1))*(fox?1.03:.93);
    g.scale(scale*face,scale);
    if (!portrait) disk(g,0,.07,.85-hop,.24,'#28443550');
    g.translate(0,-hop);
    if (fox) {
      g.save();g.translate(-.54,-.32);g.rotate(sway*3-.09+stride*.13*effort);
      g.beginPath();g.moveTo(.18,-.11);
      g.bezierCurveTo(-.42,.37,-.96,.07,-1.22,-.49);
      g.bezierCurveTo(-.57,-.64,-.41,-.62,.18,-.11);
      g.fillStyle=fur;g.fill();
      g.save();g.clip();path(g,skin,-1.4,-.69,-.79,-.61,-.87,-.4,-.67,-.32,-.76,-.23,-.68,-.01,-1.45,.12);
      disk(g,-.48,.1,.93,.34,shadow,.2);g.restore();g.restore();
    } else disk(g,-.68,-.32-sway,.21,.205,skin);
    for(let j=0;j<4;j++) {
      const side=j%2?1:-1, x=side*.37+(j<2?.12:-.08);
      const phase=stride*(j===0||j===3?1:-1)*effort;
      disk(g,x+.19*phase,-.11+phase*.078,.19,.185,j<2?ink:fox?'#743e2c':skin,.18);
    }
    g.translate(0,sway);
    disk(g,-.08,-.43,.68,.47,fur,-.03);
    disk(g,-.16,-.28,.50,.28,shadow);
    disk(g,.19,-.37,.33,.32,skin);
    disk(g,-.32,-.56,.39,.32,fur);
    if (!fox && a.coat%2) {
      disk(g,-.41,-.64,.105,.08,skin);
      disk(g,-.25,-.54,.06,.057,skin);
    }
    const nod=eat&&!reduced.matches?.23+.08*Math.sin(time*14):sleep?.12:0;
    g.translate(.34+nod*.27,-.77+nod);g.rotate(nod*.9+sway*.65);
    for (let j=0;j<2;j++) {
      const x=j?.31:-.31;
      g.save();g.translate(x,-.28);g.rotate((j?.28:-.31)+sway*1.5-(running?.54:0)+stride*.11*effort);
      if (fox) {
        path(g,fur,-.235,.09,-.09,-.5,.02,-.61,.22,.09);
        path(g,'#693932',-.11,-.447,.02,-.61,.09,-.36);
        path(g,'#f8b48b',-.132,.02,-.025,-.37,.116,.015);
      } else {
        const length=.401+.033*(a.coat%3);
        disk(g,0,-.245,.145,length,fur);
        disk(g,0,-.245,.078,length*.72,'#f79c91');
      }
      g.restore();
    }
    disk(g,0,0,.563,.48,fur);
    if (fox) {
      path(g,fur,-.46,-.15,-.655,.065,-.44,.22,.44,.22,.65,.065,.47,-.15);
      disk(g,-.15,.198,.41,.223,skin,.27);disk(g,.24,.184,.32,.202,skin,-.25);
    } else {
      disk(g,-.012,.177,.471,.23,skin);
      if (a.coat===2||a.coat===3)disk(g,-.02,-.213,.106,.21,skin);
    }
    for(const x of [-.143,.344]) {
      if (sleep || !reduced.matches && (time+a.id*.41)%4.2<.11) {
        stroke(g,x-.062,0,x+.06,0,ink,.041);
      } else {
        disk(g,x,-.023,.071,.098,ink);
        disk(g,x-.016,-.054,.025,.033,'#fff');
      }
      disk(g,x+(x<0?-.108:.065),.089,.095,.048,'#ff93847d');
    }
    const nose=fox?ink:'#b35953';
    disk(g,.114,.102,.064,.045,nose);
    stroke(g,.114,.124,.084,.171,ink,.02);stroke(g,.114,.124,.154,.16,ink,.02);
    if (eat && !fox) {
      stroke(g,.115,.17,.36,.262,'#42744b',.028);
      disk(g,.302,.19,.054,.12,'#71ae3c',-.7);
    }
    g.restore();
  }

  // Join the exposed edges of the water tiles, then soften the contour.
  // A single closed path keeps islands, narrow channels and hand-painted
  // diagonal coastlines continuous at any camera scale.
  function shoreline(lakes,cols) {
    const edges=new Map(), stride=cols+1;
    const water=new Set(lakes.map(([x,y])=>Math.floor(x)+Math.floor(y)*stride));
    function edge(a,b) {
      if(!edges.has(a)) edges.set(a,[]);
      edges.get(a).push(b);
    }
    for(const i of water) {
      if(!water.has(i-stride)) edge(i,i+1);
      if(!water.has(i+1)) edge(i+1,i+1+stride);
      if(!water.has(i+stride)) edge(i+1+stride,i+stride);
      if(!water.has(i-1)) edge(i+stride,i);
    }
    const path=new Path2D();
    while(edges.size) {
      const first=edges.keys().next().value;
      let i=first, points=[];
      do {
        points.push([i%stride,Math.floor(i/stride)]);
        const from=edges.get(i),next=from.pop();
        if(!from.length)edges.delete(i);
        i=next;
      } while(i!==first);
      const n=points.length;
      for(let pass=0;pass<2;pass++) {
        points=points.map((p,k)=>p.map((v,j)=>v*.72+.14*(points[(k+n-1)%n][j]+points[(k+1)%n][j])));
      }
      path.moveTo((points[n-1][0]+points[0][0])/2,(points[n-1][1]+points[0][1])/2);
      points.forEach(([x,y],k)=>{
        const [u,v]=points[(k+1)%n];
        path.quadraticCurveTo(x,y,(x+u)/2,(y+v)/2);
      });
      path.closePath();
    }
    return path;
  }
  function view(canvas) {
    const g=canvas.getContext('2d',{alpha:false}), ground=document.createElement('canvas');
    const tile=40,cam={x:W/2,y:H/2,z:1};
    let ww=0,hh=0,dpr=1,rot=false,cols=W,rows=H,scale=1,left=0,top=0;
    let dirty=true,season=-1,grass=[],lakes=[],trees=[],autoFit=true;
    const point=(x,y)=>rot?[y,x]:[x,y];
    const coord=i=>point(i%W+.5,Math.floor(i/W)+.5);
    const cell=(x,y)=>rot?index(y,x):index(x,y);
    function project() {
      const fit=Math.min(ww/cols,hh/rows);
      scale=fit*cam.z;
      const [x,y]=point(cam.x,cam.y);
      const cx=cols*scale<=ww?cols/2:clamp(x,ww/(2*scale)-2,cols-ww/(2*scale)+2);
      const cy=rows*scale<=hh?rows/2:clamp(y,hh/(2*scale)-3,rows-hh/(2*scale)+3);
      [cam.x,cam.y]=point(cx,cy);
      left=ww/2-cx*scale;top=hh/2-cy*scale;
    }
    function resize() {
      ww=canvas.clientWidth;hh=canvas.clientHeight;
      if (!ww||!hh) return;
      dpr=Math.min(devicePixelRatio,2);
      canvas.width=Math.round(ww*dpr);canvas.height=Math.round(hh*dpr);
      if (rot!==(ww<hh)) dirty=true;
      rot=ww<hh;[cols,rows]=point(W,H);
      if (autoFit) reset();else project();
    }
    function pos(px,py) {return point((px-left)/scale,(py-top)/scale);}
    function pan(dx,dy) {
      autoFit=false;
      const [x,y]=point(dx/scale,dy/scale);cam.x-=x;cam.y-=y;project();
    }
    function zoom(m,px=ww/2,py=hh/2) {
      const [x,y]=pos(px,py), old=cam.z;
      autoFit=false;cam.z=clamp(m,1,4.8);
      cam.x=x+(cam.x-x)*old/cam.z;cam.y=y+(cam.y-y)*old/cam.z;project();
    }
    function reset() {
      autoFit=true;cam.x=W/2;cam.y=H/2;cam.z=Math.min(1.32,Math.max(ww/cols,hh/rows)/Math.min(ww/cols,hh/rows));project();
    }

    function terrain(w) {
      // Paint the meadow into a cache. This stream is intentionally separate
      // from the ecology RNG, so a resize or a redraw can never alter heredity.
      ground.width=cols*tile;ground.height=rows*tile;
      const b=ground.getContext('2d');
      b.scale(tile,tile);
      let seed=1202;
      const random=()=> (seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
      b.fillStyle=['#99c972','#a6ca69','#d3b567','#a7cbbc'][season];b.fillRect(0,0,cols,rows);
      for(let i=0;i<170;i++) {
        beam(b,random()*cols,random()*rows,1.4+random()*5,i%2?'#276b5430':'#ffff9347');
      }
      for(let i=0;i<5600;i++) {
        const x=random()*cols,y=random()*rows;
        disk(b,x,y,.034+random()*.13,.023+random()*.031,i%2?'#45785527':'#fffaba4a',random()-.5);
        if(i%6===0) {
          stroke(b,x-.081,y-.09,x,y,'#36784360',.028);
          stroke(b,x+.073,y-.14,x,y,'#36784350',.023);
        }
        if(i%37===0) blossom(b,x,y,.075,i%2?'#fff9da':'#ffe379');
      }
      lakes=[];trees=[];
      const rocks=[];
      for(let i=0;i<w.terrain.length;i++) {
        const [x,y]=coord(i), kind=w.terrain[i];
        if(kind===WATER) lakes.push([x,y]);
        if(kind===ROCK) rocks.push([x,y]);
        if(kind===TREES) trees.push([x,y]);
      }
      const coast=shoreline(lakes,cols);
      b.lineJoin='round';
      for (const [width,color] of [[.69,'#79a663'],[.52,'#f8d995'],[.24,'#ebf5d4'],[.12,'#96e1d0']]) {
        b.strokeStyle=color;b.lineWidth=width;b.stroke(coast);
      }
      b.fillStyle='#51c4bb';b.fill(coast,'evenodd');
      for (const [x,y] of lakes) {
        const above=cell(x,y-1),below=cell(x,y+1);
        if (w.terrain[above]===WATER && w.terrain[below]===WATER)
          beam(b,x,y,1.15,'#178fae75');
        if (w.terrain[above]!==WATER && random()>.4) {
          for(let k=0;k<3;k++){
            const l=x+random()*.48-.24,h=y-.51-random()*.5;
            stroke(b,l,y-.3,l+.08,h,'#457651',.045);
            disk(b,l+.08,h,.063,.156,'#9b572d',.14);
          }
        } else if (random()<.16) {
          disk(b,x,y,.32,.185,'#317b6675');
          disk(b,x,y-.06,.31,.17,'#72b851');
          if (random()<.5) blossom(b,x+.09,y-.14,.15,'#ffb4ac');
        }
      }
      for (const [x,y] of rocks) {
        disk(b,x+.03,y+.013,.65,.33,'#2e554b4d');
        const r=.4+random()*.2;
        path(b,'#788c8a',x-r,y,x-r*.58,y-.64,x+r*.48,y-.67,x+r,y-.05,x+.25,y+.16,x-.24,y+.17);
        path(b,'#c1c7b1',x-r*.88,y-.23,x-r*.58,y-.64,x+r*.48,y-.67,x+.25,y-.41,x-.08,y-.26);
        path(b,'#576d6b',x+.16,y-.33,x+r*.5,y-.58,x+r,y-.05,x+.25,y+.16);
        disk(b,x-.46,y+.15,.187,.116,'#939e89');
      }
      trees.sort((a,b)=>a[1]-b[1]);
      const palette=[['#286f55','#448d4a','#73b64d','#aed75b'],['#226749','#418346','#66a744','#a6cf56'],
        ['#a75038','#cc6d39','#e89138','#ffd161'],['#326966','#529384','#9cc8b0','#edf5de']][season];
      for(const [x,y] of trees) disk(b,x+.22,y,.96,.43,'#16483d37',.16);
      for(const [x,y] of trees) {
        const h=.76+random()*.6;
        b.save();b.translate(x,y);b.scale(h,h);
        b.fillStyle='#754932';b.fillRect(-.12,-.79,.24,.88);
        b.fillStyle='#bc824b';b.fillRect(-.12,-.73,.083,.78);
        if (random()<.27) {
          for(let j=0;j<3;j++) {
            const r=.79-j*.147,t=-.42-j*.43;
            path(b,palette[j],-r,t,0,t-.96,r,t,.26,t+.11,-.28,t+.1);
            path(b,palette[j+1],-r,t,0,t-.96,-.08,t+.09);
          }
        } else {
          disk(b,0,-.86,.8,.49,palette[0]);
          for(let j=0;j<3;j++) {
            const u=j===0?.38:j===1?-.33:-.02,v=j===2?-1.42:-.98;
            disk(b,u,v,.54,.53,palette[1]);
            disk(b,u-.07,v-.12,.474,.424,palette[2]);
            disk(b,u-.2,v-.31,.255,.123,palette[3],-.54);
          }
          if (season===0 && random()>.6) for(let j=0;j<4;j++)
            blossom(b,random()*1.24-.62,-.8-random()*.88,.088,'#ffcbc4');
        }
        b.restore();
      }
      grass=Array.from({length:48},(_,k)=>plantSprite(Math.floor(k/12),k%12,season));
      dirty=false;
    }

    function render(w,ui,blend=0) {
      if (!ww||!hh) return;
      const c=climate(w), time=reduced.matches?0:(w.tick+blend)/FPS;
      if (dirty || season!==c.season) {season=c.season;terrain(w);}
      const selected=w.animals.find(a=>a.id===ui.selected);
      if (ui.follow && selected) {
        cam.x=selected.x+selected.vx*blend/FPS;cam.y=selected.y+selected.vy*blend/FPS;project();
      }
      g.setTransform(dpr,0,0,dpr,0,0);
      g.fillStyle='#244d43';g.fillRect(0,0,ww,hh);
      g.save();g.translate(left,top);g.scale(scale,scale);
      g.beginPath();g.roundRect(0,0,cols,rows,.65);g.clip();
      g.drawImage(ground,0,0,cols,rows);
      const minX=Math.max(0,Math.floor(-left/scale)-1),maxX=Math.min(cols,Math.ceil((ww-left)/scale)+1);
      const minY=Math.max(0,Math.floor(-top/scale)-1),maxY=Math.min(rows,Math.ceil((hh-top)/scale)+1);
      for(let y=minY;y<maxY;y++)for(let x=minX;x<maxX;x++) {
        const i=cell(x,y), life=w.grass[i];
        if(life<.03 || w.terrain[i]===TREES) continue;
        const stage=life<.26?0:life<.48?1:life<.77?2:3,variant=(i*5591%679)%12;
        const sx=x+.5+.21*Math.sin(i*127),sy=y+.7+.19*Math.cos(i*734);
        const size=1.18+.19*Math.sin(i*5.7);
        g.drawImage(grass[12*stage+variant],sx-.5*size,sy-.77*size,size,size);
      }
      for (let i=0;i<lakes.length;i+=3) {
        const [x,y]=lakes[i];
        const q=.13*Math.sin(i+time*2);
        stroke(g,x-.18+q,y+.1,x+.24,y+.1,'#ebfff7a6',.054);
        stroke(g,x-.32,y+.19,x+.03+q,y+.19,'#a9f8ebc9',.043);
      }
      for (let i=0;i<6;i++) {
        const x=(time*.31+i*17)%(cols+18)-9,y=(i*13)%(rows+4)-2;
        beam(g,x,y,7,'#21573d21');
        beam(g,x+3,y+.4,4,'#255a4421');
      }

      if(w.plot && ui.tool==='look'){
        const sprouts=new Set(w.patch?.cells);
        for(const i of w.plot.tiles) {
          if(!w.grass[i] || sprouts.has(i))continue;
          const [x,y]=coord(i);
          disk(g,x,y,.25,.25,'#fce185bd');
          disk(g,x,y,.12,.12,'#f38136');
        }
      }
      if(w.patch){
        for(const i of w.patch.cells) {
          if(w.grass[i]<=.2)continue;
          const [x,y]=coord(i);
          g.save();g.translate(x,y);g.scale(1.08,1.08);
          disk(g,0,0,.535,.535,'#fff59dda');
          g.strokeStyle='#ffe464';g.lineWidth=.077;g.stroke();
          Pond.sprout(g,i);
          g.restore();
        }
      }

      const active=w.animals.map(a=>{
        const [x,y]=point(a.x+a.vx*blend/FPS,a.y+a.vy*blend/FPS);
        return {a,x,y};
      }).filter(({x,y})=>x>minX-3 && x<maxX+3 && y>minY-1 && y<maxY+4).sort((a,b)=>a.y-b.y);
      for (const {a,x,y} of active) {
        g.save();g.translate(x,y);
        const age=(w.tick-a.born)/DAY;
        const face=rot && Math.abs(a.vy)>.1?Math.sign(a.vy):a.face;
        const related=selected && (selected.parent===a.id || selected.mate===a.id || a.parent===selected.id || a.mate===selected.id);
        const hungry=ui.tool==='plant'&&!a.kind&&a.energy<81;
        if (a===selected || ui.hover===a.id || related || hungry || a.id===w.favorite) {
          disk(g,0,0,1.24,.49,'#ffe47c55');
          g.strokeStyle=a===selected||hungry?'#fff3a6':related?'#a8fafa':a.id===w.favorite?'#ffafca':'#fffdf1';g.lineWidth=.097;
          g.beginPath();g.ellipse(0,0,1.24,.49,0,0,TAU);g.stroke();
        }
        animal(g,a,age,time,face,false,blend);
        if (age<.11 && a.parent) {
          g.fillStyle='#f76c67';g.font='bold .66px sans-serif';g.fillText('♥',-.2,-1.52-age*4);
        } else if (a.state==='sleep') {
          g.fillStyle='#fffcee';g.font='bold .52px serif';g.fillText('z',.1,-1.68);g.fillText('Z',.36,-1.95);
        } else if(a.state==='flee' && !reduced.matches) {
          for(let j=1;j<4;j++) disk(g,-face*j*.44,.02-.04*j,.125/j,.1/j,'#ffe1b1b0');
        }
        g.restore();
      }
      const warmth=clamp((c.temp-26)/16,0,1),chill=clamp((10-c.temp)/18,0,1);
      g.fillStyle='rgba(246,128,38,'+warmth*.25+')';g.fillRect(0,0,cols,rows);
      g.fillStyle='rgba(202,235,255,'+chill*.26+')';g.fillRect(0,0,cols,rows);
      if (c.t>.68 && c.t<.89) {
        g.fillStyle='rgba(255,151,63,'+Math.sin((c.t-.68)*15)*.23+')';g.fillRect(0,0,cols,rows);
      }
      g.fillStyle='rgba(12,29,88,'+(1-c.sun)*.48+')';g.fillRect(0,0,cols,rows);
      if (c.sun<.18) {
        for(let i=0;i<48;i++) {
          const x=(i*35.17)%cols+Math.sin(time+i),y=(i*23.31)%rows+Math.cos(time*.8+i);
          beam(g,x,y,.44,'#fff7658f');disk(g,x,y,.073,.073,'#fffabd');
        }
      } else if (!c.rain) {
        for(let i=0;i<6;i++) {
          const x=cols*(.13*i+.12)+Math.sin(time*.41+i)*1.25;
          path(g,'#fff5b311',x,-2,x+1.2,-2,x+10,rows,x+6,rows);
        }
        for(let i=0;i<16;i++) {
          const x=(i*12.73)%cols+Math.sin(i+time*.8)*1.42,y=(i*17.07)%rows+Math.cos(time*1.31+i);
          const l=.15+.07*Math.sin(time*9+i);
          disk(g,x-.07,y,l,.09,'#fff7b8',.61);disk(g,x+.07,y,l,.09,'#fff7db',-.61);
        }
      }
      if (c.rain) {
        for(let i=0;i<170;i++) {
          const x=(cols*2+i*15.37-time%16*2)%cols,y=(i*6.27+time*12)%rows;
          if (c.temp<4) disk(g,x,y,.08,.08,'#f8ffffb0');
          else stroke(g,x,y,x-.09,y+.42,'#e0f6ff8a',.043);
        }
      }
      for(const e of w.events) {
        const [x,y]=point(e.x,e.y), age=w.tick-e.tick;
        if (e.type==='fire') {
          const r=.9+age*.052*(c.rain?.33:1);
          disk(g,x,y,r,r,'#8a443e63');
          for(let i=0;i<32;i++) {
            const u=x+Math.cos(i*2.4)*r*Math.sqrt(i/32),v=y+Math.sin(i*2.4)*r*Math.sqrt(i/32);
            const q=.25*Math.sin(time*7+i);
            beam(g,u,v,.94,'#ffa237c9');
            disk(g,u,v-.33,.23,.48+q,'#fc573a',.15);
            disk(g,u,v-.15,.17,.29+q*.6,'#ffd45a',-.09);
          }
        } else {
          beam(g,x,y,3+age*.15,'#fff6a6cd');
          if (age<3) disk(g,x,y,1.6,1.6,'#ffe08e');
          for(let i=0;i<26;i++) disk(g,x+Math.sin(i)*age*.21,y+Math.cos(i)*age*.21,.12,.14,'#fff4ca');
        }
      }
      if(ui.pointer && (ui.tool==='plant'||ui.tool==='cut')){
        const [cx,cy]=ui.pointer.map(Math.floor);
        const cutting=ui.tool==='cut';
        if(cutting){
          const [x,y]=point(cx-5,cy-3);
          g.fillStyle='#fff7ce47';g.fillRect(x,y,rot?7:11,rot?11:7);
          g.lineWidth=.085;g.strokeStyle='#fffad1';g.strokeRect(x,y,rot?7:11,rot?11:7);
        }
        for(const [dy,dx] of cutting?EcoWorld.cut(w,cx,cy):ui.pattern){
          const [x,y]=point(cx+dx+.5,cy+dy+.5), i=index(cx+dx,cy+dy);
          const ok=w.terrain[i]!==ROCK&&w.terrain[i]!==WATER;
          disk(g,x,y,.43,.43,ok?'#fff3a0c9':'#f5724dbb');
          if(ok){g.save();g.translate(x,y);Pond.sprout(g,i);g.restore();}
        }
      } else if (ui.pointer && ui.tool!=='look') {
        const [x,y]=point(...ui.pointer);
        g.strokeStyle=['meteor','fire'].includes(ui.tool)?'#ff5c39':'#fff8c7';g.lineWidth=.095;
        g.fillStyle=['meteor','fire'].includes(ui.tool)?'#fc5e3538':'#fffaca33';
        g.beginPath();g.arc(x,y,radii[ui.tool]||.8,0,TAU);g.fill();g.stroke();
      }
      g.restore();
      const marked=selected||w.animals.find(a=>a.id===ui.hover);
      if(marked) {
        const [u,v]=point(marked.x,marked.y);
        const x=left+u*scale, y=top+(v-2.15*marked.size)*scale;
        g.font='bold 14px "PingFang SC",sans-serif';g.textAlign='center';
        g.fillStyle='#1a413bee';g.beginPath();g.roundRect(x-28,y-24,56,24,11);g.fill();
        g.fillStyle='#fff9e1';g.fillText(named(marked),x,y-7);
      }
    }
    return {render,resize,cam,pos,zoom,pan,reset,
      snapshot(){return {autoFit,...cam};},
      restore(c){
        if(c.autoFit){reset();return;}
        autoFit=false;cam.x=c.x;cam.y=c.y;cam.z=c.z;project();
      },
      invalidate(){dirty=true;},get scale(){return scale;},get rotated(){return rot;}};
  }
  function portrait(canvas,a) {
    const g=canvas.getContext('2d');
    g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,canvas.width,canvas.height);
    g.translate(canvas.width*.54,canvas.height*.81);g.scale(canvas.width*.37,canvas.width*.37);
    animal(g,{...a,state:'idle',stride:0},1,0,1,true);
  }
  root.EcoView={view,portrait,animal};
})(globalThis);
