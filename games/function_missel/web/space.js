// Original, resolution-independent cut-paper space art.
(function(root) {
  'use strict';
  const canvas = document.getElementById('board'), c = canvas.getContext('2d');
  const ink='#081934', cream='#fff5cf', TAU=Math.PI*2;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const backdrop=document.createElement('canvas');
  let backgroundKey, w, h, unit=1, cy=0;
  function paint(fill,stroke,line) {
    if (fill) {c.fillStyle=fill;c.fill();}
    if (stroke) {c.strokeStyle=stroke;c.lineWidth=line;c.stroke();}
  }
  function path(shape,fill,stroke,line=1) {
    const p=new Path2D(shape);
    if (fill) {c.fillStyle=fill;c.fill(p);}
    if (stroke) {c.strokeStyle=stroke;c.lineWidth=line;c.stroke(p);}
  }
  function circle(x,y,r,fill,stroke,line=1) {
    c.beginPath(); c.arc(x,y,r,0,TAU); paint(fill,stroke,line);
  }
  function at(x,y,size,angle,draw) {
    c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size);draw();c.restore();
  }
  function shine(x,y,r,color=cream) {
    at(x,y,r,0,()=>path('M0 -1 Q.08 -.09 .75 0 Q.08 .09 0 1 Q-.08 .09 -.75 0 Q-.08 -.09 0 -1',color));
  }
  function ringed(x,y,size,tilt,color) {
    const [light,main,shadow,band]=color;
    at(x,y,size/100,tilt,()=>{
      c.beginPath();c.ellipse(0,0,161,24,0,0,TAU);paint(null,band,14);
      circle(0,0,100,main,light,3);
      c.save();c.clip();
      path('M-100 -70 Q10 -44 116 -68 L115 -45 Q-26 -20 -120 -54 Z M-120 -30 Q-48 -9 101 -21 L110 -16 Q2 4 -120 -19 Z M-110 36 Q12 67 110 35 L90 50 Q-21 91 -110 49 Z',band);
      path('M-110 -87 Q0 -65 89 -90 L80 -126 L-78 -128 Z M-35 -33 Q21 -36 62 -40 Q16 -31 -35 -33',light);
      c.globalAlpha=.64;
      path('M-42 -110 C129 -65 36 129 -110 25 L-101 120 L126 116 L130 -111 Z',shadow);
      c.restore();
      c.beginPath();c.ellipse(0,0,161,24,0,0,Math.PI);paint(null,light,14);
      c.beginPath();c.ellipse(0,0,183,34,0,0,Math.PI);paint(null,band,1.5);
    });
  }
  const palettes=[
    ['#fff5b9','#f49860','#ae4265','#ffc076'],
    ['#affff3','#3bbcc4','#2e4892','#8ee4d5'],
    ['#ffd2db','#dc729b','#6e367b','#ff9eaf']
  ];
  function background(sector=0,home=false) {
    const key=[sector,home,canvas.width,canvas.height].join('/');
    if (backgroundKey===key) { c.drawImage(backdrop,0,0,w,h); return; }
    backgroundKey=key;
    const palette=palettes[sector];
    const gradient=c.createLinearGradient(w*.3,0,w*.65,h);
    gradient.addColorStop(0,'#06162f');
    gradient.addColorStop(.58,['#0e3354','#192952','#291e46'][sector]);
    gradient.addColorStop(1,['#225674','#214466','#603050'][sector]);
    c.fillStyle=gradient;c.fillRect(0,0,w,h);
    let seed=91225;
    const rand=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
    const short=Math.min(w,h), portrait=w<=h;
    c.save();
    for(let i=0;i<9;i++) {
      const x=(.45+rand()*.58)*w, y=(.23+rand()*.7)*h;
      const glow=c.createRadialGradient(x,y,0,x,y,short*.46);
      glow.addColorStop(0,i%2?'#199cbd22':'#5467d52a');glow.addColorStop(1,'#359cdd00');
      c.fillStyle=glow;c.fillRect(0,0,w,h);
    }
    for(let i=0;i<w*h/1450;i++) {
      const x=rand()*w, y=rand()*h;
      c.globalAlpha=.28+rand()*.7;
      if (i%24===0) shine(x,y,2+rand()*5,'#cff9ff');
      else circle(x,y,.3+rand(),i%4?'#ffffff':'#79dfff');
    }
    c.globalAlpha=.17;
    for(let i=0;i<4;i++){
      c.beginPath();c.ellipse(w*.71,h*.58,w*(.4+i*.013),h*(.38+i*.013),-.41,0,TAU);
      paint(null,'#5cd9ff',1);
    }
    c.restore();
    if (home) {
      ringed(w*(portrait?.65:.78),h*(portrait?.405:.49),portrait?Math.min(w*.24,h*.13):short*.26,-.29,palette);
    } else {
      c.save();c.globalAlpha=.66;
      ringed(.85*w,.13*h,Math.min(h*.13,w*.075),-.22,palette);
      c.restore();
    }
    // Atmospheric limb with layered coastlines.
    const radius=w*(home?.75:.92);
    at(w*.27,h+radius-(home?.12:.07)*h,radius/100,0,()=>{
      circle(0,0,103,'#41cdf51a');
      circle(0,0,101,'#73e2ef60');
      circle(0,0,100,'#2380a0','#9bffff',.36);
      c.clip();
      path('M-96 -83 L-76 -85 -64 -94 -57 -90 -31 -94 -25 -88 -18 -92 3 -89 30 -99 47 -88 75 -80 100 -75 100 0 -96 0 Z','#154465');
      path('M-100 -65 L-76 -68 -53 -83 -47 -76 -36 -89 -22 -83 -16 -85 -13 -84 -4 -93 0 -95 6 -88 15 -92 29 -87 48 -91 60 -75 80 -79 100 -70 100 0 -100 0 Z','#092340');
      path('M-19 -96 Q-12 -98 3 -97 L-6 -97 -5 -96 Z M23 -95 L32 -94 36 -92 30 -93Z','#65c5d4');
    });
    backdrop.width=canvas.width;backdrop.height=canvas.height;
    backdrop.getContext('2d').drawImage(canvas,0,0);
  }
  function rocket(x,y,size,angle,t) {
    at(x,y,size/100,angle,()=>{
      const flicker=Math.sin(t*.028)*4;
      path('M-74 -17 Q-106 -23 '+(-161+flicker)+' 0 Q-112 24 -74 17Z','#ff6443',ink,4);
      path('M-76 -11 Q-99 -13 -132 0 Q-99 13 -76 11Z','#ffdb5e');
      path('M-76 -6 L-111 0 -76 6Z','#fffbe0');
      path('M-61 -16 L-90 -21 -90 21 -61 16Z','#6c8eaf',ink,5);
      for(const dir of [-1,1]) {
        c.save();c.scale(1,dir);
        path('M-19 15 Q-37 60 -96 56 Q-73 35 -72 15Z','#fe643d',ink,5);
        path('M-43 26 Q-57 46 -83 50 L-66 27Z','#c43543');
        c.restore();
      }
      path('M-69 -23 Q24 -68 102 0 Q24 68 -69 23Z','#fff3d5',ink,5);
      path('M-66 10 Q13 35 94 -2 Q28 61 -66 21Z','#92cfe0');
      path('M46 -29 Q78 -22 102 0 Q78 22 46 29 Q61 0 46 -29Z','#fb553d',ink,4);
      path('M55 -20 L71 -14 83 -6 57 -13Z','#ffac61');
      path('M-58 -27 Q-44 0 -58 27 L-45 32 Q-27 0 -45 -32Z','#ff6743',ink,3);
      circle(8,0,27,'#f6b34a',ink,4);
      circle(8,0,21,'#3ea4c2',ink,3);
      if (size>48) {
        // Pilot in the porthole
        c.save(); c.clip();
        path('M-8 17 L-6 -13 4 -6 12 -6 21 -13 Q23 -2 23 17Z',cream,ink,2.4);
        circle(5,4,2.3,ink);circle(17,4,2.3,ink);
        path('M8 8 Q10 11 12 8 Q14 11 16 8',null,ink,1.3);
        c.restore();
      } else circle(3,-6,7,'#cff6ff');
      path('M-42 -3 Q-59 -13 -93 -3 Q-80 11 -44 5Z','#ff7a4a',ink,3);
    });
  }
  function rock(x,y,size,spin=0) {
    at(x,y,size/100,spin,()=>{
      path('M-96 -19 L-66 -71 -14 -98 48 -80 89 -37 96 25 55 80 -3 99 -68 70 -96 31Z','#647494',ink,6);
      path('M-96 -19 L-66 -71 -14 -98 48 -80 16 -68 -31 -64 -73 -14 -84 43 -96 31Z','#a4acc7');
      path('M-68 70 L-10 59 29 33 65 -14 48 -80 89 -37 96 25 55 80 -3 99Z','#374465');
      path('M-70 4 L-46 -17 -22 -10 -11 17 -38 36 -65 28Z M2 -55 L25 -47 24 -28 3 -23 -14 -37Z M11 16 L31 4 46 13 45 34 24 36Z','#425176');
      path('M-70 4 L-62 23 -38 32 -11 17 -38 39 -68 30Z M2 -55 L25 -47 2 -47 -14 -37Z','#8996b4');
    });
  }
  function enemy(x,y,size,boss,t,shield=true) {
    at(x,y,size/100,0,()=>{
      if (shield) {
        circle(0,0,130,'#ff84c414','#ff97bb',3);
        c.save(); c.rotate(t*.0005);c.setLineDash([42,32]);
        circle(0,0,139,null,'#ff7497',5); c.restore();
      }
      for (let i=0;i<8;i++) {
        at(0,0,1,i*TAU/8+.18*Math.sin(t*.002),()=>{
          path('M64 -19 L108 0 64 19Z',boss?'#ffbd41':'#ff637c',ink,5);
        });
      }
      circle(0,0,77,'#cd3465',ink,6);
      circle(-6,-7,64,'#ff5872');
      path('M-52 -35 Q-34 -64 3 -58',null,'#ff9b9e',8);
      circle(-14,-2,43,'#ffdf90',ink,6);
      circle(-25,0,26,ink);
      circle(-34,-11,8,cream);
      path('M-67 -39 L-28 -23 -2 -48',null,ink,8);
      if (boss) path('M-58 -63 L-73 -105 -36 -93 -17 -126 7 -91 40 -103 30 -65Z','#ffc334',ink,6);
    });
  }

  function gem(x,y,size,lit) {
    at(x,y,size/100,0,()=>{
      circle(0,0,127,lit?'#ffde3855':'#ffdf551a',lit?'#fff079':'#eaba6799',4);
      path('M0 -103 L29 -35 100 -26 49 23 63 97 0 61 -63 97 -49 23 -100 -26 -29 -35Z','#ffbe28',ink,9);
      path('M-80 -20 L-27 -26 0 -82 0 10 -47 77 -38 19Z','#ffeb72');
      path('M0 10 L81 -21 39 20 50 77Z','#e77825');
      circle(-11,-10,8,cream);
    });
  }
  function init() {
    w=canvas.clientWidth;h=canvas.clientHeight;
    c.lineJoin='round';c.lineCap='round';
    const top=Math.max(0,Math.min(38,h-50));
    unit=Math.min(w/49,(h-top)/26);
    cy=(h+top)/2;
  }
  // The passenger ship follows the player through each reopened sector.
  function ark(x,y,size,t) {
    at(x,y,size/100,-.22,()=>{
      path('M-80 -18 Q-134 -12 '+(-153+Math.sin(t*.022)*6)+' 0 Q-126 16 -80 18Z','#5af9e7');
      path('M-84 -10 L-135 0 -84 10Z',cream);
      path('M-75 6 L-89 -46 -60 -43 -25 -15 38 -9 69 8 31 29 -74 26Z','#278799',ink,5);
      path('M-74 -11 L-37 -20 -12 -42 32 -42 64 -19 78 -11Z',cream,ink,5);
      path('M25 -36 L32 -36 55 -19 26 -19Z','#3293a4');
      path('M-85 -20 L63 -20 Q108 -14 108 3 Q98 25 56 29 L-85 21Z','#f6dbaa',ink,6);
      path('M-81 9 L100 4 78 18 50 23 -80 18Z','#ea7852');
      path('M-35 6 L-83 45 -52 44 23 10Z','#46babc',ink,4);
      for(let i=0;i<7;i++) circle(i*22-62,-6,7,cream,'#114169',4);
    });
  }
  function welcome(t) {
    const s=Math.min(w,h), x=w*(w<=h?.55:.78), y=h*(w<=h?.36:.56);
    const glow=c.createRadialGradient(x,y,0,x,y,s*.45);
    glow.addColorStop(0,'#ffd0789c');glow.addColorStop(1,'#ffd07800');
    c.fillStyle=glow;c.fillRect(0,0,w,h);
    for(let i=0;i<24;i++) {
      const angle=i*2.4, d=s*(.21+.036*(i%5));
      shine(x+Math.cos(angle)*d,y+Math.sin(angle)*d,s*(.009+.006*Math.sin(i+t*.003)));
    }
    ark(x,y+Math.sin(t*.002)*s*.009,s*.17,t);
    rocket(x+s*.08,y-s*.16,s*.092,-.35,t);
    rocket(x-s*.17,y+s*.13,s*.065,-.35,t);
  }
  function menu(t,itinerary,ending=false) {
    init();if (!w||!h) return;
    const sector=itinerary.complete?1:Math.floor(itinerary.next/3)%3;
    background(sector,true);
    if(ending||itinerary.complete) {welcome(t);return;}
    const p=w<=h, s=p?Math.min(w,h*.55):Math.min(w*.75,h);
    const x=w*(p?.56:.735), y=h*(p?.346:.35)+Math.sin(t*.002)*s*.006;
    at(x,y,s/700,-.44,()=>{
      for(const [color,dy,lw] of [['#ff5039',12,8],['#ff9642',4,13],['#ffd884',-8,5]]) {
        path('M-110 '+dy+' Q-340 '+(dy+1)+' -520 '+(dy+214),null,color,lw);
      }
    });
    rocket(x,y,s*.185,-.44,t);
    rock(x+s*.24,y-s*.15,s*.036,.52);
    ark(x-s*.175,y+s*.298,s*.098,t);
    const foeX=x+s*.19,foeY=y+s*.26;
    if(itinerary.next>=9) RiftView.flagship(foeX,foeY,s*.012,t);
    else enemy(foeX,foeY,s*.073,itinerary.next%3===2,t,false);
    shine(x-s*.23,y-s*.074,s*.027);
    shine(x+s*.296,y+s*.06,s*.019);
    shine(x+s*.135,y+s*.173,s*.016);
  }

  function screen(p) { return {x:w/2+p.x*unit,y:cy-p.y*unit}; }
  function from(x,y) { return {x:(x-w/2)/unit,y:(cy-y)/unit}; }
  function strokePoints(points,end,color,lw,dash=[]) {
    c.setLineDash(dash); c.beginPath();
    for (let i=0;i<=end;i++) {
      const p=screen(points[i]); if (i===0)c.moveTo(p.x,p.y);else c.lineTo(p.x,p.y);
    }
    paint(null,color,lw); c.setLineDash([]);
  }
  function blast(fx,project,size) {
    for (const f of fx) {
      const p=project(f), a=f.age/650;
      const star=f.type==='star', color=star?'#ffda61':f.type==='shield'?'#73ebff':f.type==='target'?'#ffe46f':'#ff7042';
      const r=(star?1.6:f.fatal?4.8:2.2)*size;
      c.save(); c.globalAlpha=Math.max(0,1-a);
      if (!reduce.matches) {
        circle(p.x,p.y,r*Math.sqrt(a),null,color,Math.max(1,4*(1-a)));
        for (let i=0;i<18;i++) {
          const u=i*2.4, d=r*(1+(i%4)*.26)*Math.sqrt(a);
          const x=p.x+d*Math.cos(u),y=p.y+d*Math.sin(u)+r*a*a*.48;
          if (i%3===0) shine(x,y,Math.max(2,r*(1-a)*.28),cream);
          else circle(x,y,Math.max(.5,r*(1-a)*.09),i%2?'#ffc13f':color);
        }
      }
      if (star) {
        c.font='bold 18px "Avenir Next", sans-serif';c.textAlign='center';
        c.fillStyle=cream;c.fillText('+1',p.x,p.y-(reduce.matches?14:a*32));
      }
      c.restore();
    }
  }
  // The two opening stages use the same dashed landing ring and drag cue.
  function guide(p,r,y,t) {
    const gap=Math.abs(y-p.y), dir=Math.sign(y-p.y);
    c.save();
    c.setLineDash([4,5]);
    circle(p.x,y,r,'#2fc9bc26','#89ffeb',2);
    c.setLineDash([]);
    if(gap>2*r+9) {
      const offset=Math.sin(t*.004)*Math.min(5,(gap-2*r-8)*.4);
      at(p.x,(p.y+y)*.5+offset,Math.min(r*.35,6),dir<0?0:Math.PI,
        ()=>path('M-1 .45 L0 -.45 1 .45',null,'#89ffeb',.55));
    }
    c.restore();
  }
  function callout(text,x,y,tint) {
    c.save();
    c.font='bold '+Math.min(17,Math.max(13,unit*.74))+'px "PingFang SC", sans-serif';
    c.textAlign='center';c.textBaseline='middle';
    const width=c.measureText(text).width+18;
    x=Math.max(width/2+5,Math.min(w-width/2-5,x));
    c.beginPath();c.roundRect(x-width/2,y-13,width,26,10);
    paint('#031a35f2',tint,1.3);
    c.fillStyle=tint;c.fillText(text,x,y+1);
    c.restore();
  }
  function passage(game,t) {
    const pct=reduce.matches?1:Math.min(1,game.crossing||0);
    let point;
    if(game.rift) point={x:-20+38*pct,y:7-11*Math.sin(pct*Math.PI)};
    else {
      const path=game.plan.points;
      point=path[Math.round((path.length-1)*pct)];
    }
    const p=screen(point);
    for(let i=0;i<6;i++) {
      const d=i*unit*.9;
      shine(p.x-d,p.y+Math.sin(i+t*.002)*unit,unit*(.45-.04*i),'#6effea');
    }
    ark(p.x,p.y,unit*2.4,t);
  }
  // The two lights under the ark charge on this flight only. On interception
  // the ark spends that energy and the next missile has a clear crossing.
  function escort(game,t,fx,hit) {
    const p=game.patrol;
    const dock=screen({x:-20,y:game.level.start>0?-6:6});
    ark(dock.x,dock.y,unit*1.65,t);
    for(let i=0;i<2;i++) {
      circle(dock.x+(i-.5)*unit,dock.y+unit*1.34,unit*.34,
        game.shot?.stars>i?'#ffe15f':ink,'#ffe79d',1.5);
    }
    if(p.down) {
      const burst=fx.find(f=>f.type==='repel');
      if(burst) {
        const end=screen(burst);
        c.save();c.globalAlpha=1-burst.age/650;
        c.beginPath();c.moveTo(dock.x+unit,dock.y);c.lineTo(end.x,end.y);
        paint(null,'#00e3fd77',unit*.72);paint(null,'#c4ffff',unit*.19);
        shine(end.x,end.y,unit*1.8,'#ccfbff');c.restore();
      }
      return;
    }
    const a=screen({x:p.x,y:p.center-p.span}), b=screen({x:p.x,y:p.center+p.span});
    c.setLineDash([3,6]);
    c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);paint(null,'#d791f7',2);
    c.setLineDash([]);
    for(const pt of [a,b])circle(pt.x,pt.y,3,'#e6abff');
    const now=Orbit.position(p), drone=screen(now);
    const r=p.radius*unit;
    at(drone.x,drone.y,r,0,()=>{
      circle(0,0,1,'#af4adc4d','#ebadff',.07);
      path('M-.26 -.4 L-.93 -.68 -.8 .34 -.34 .58 H.34 L.8 .34 .93 -.68 .26 -.4Z','#ba6cf4',ink,.08);
      path('M-.33 -.48 L0 -.85 .33 -.48 .33 .41 0 .68 -.33 .41Z','#7240b9',ink,.08);
      circle(0,0,.39,ink);circle(0,0,.24,'#ff91ca');circle(-.07,-.08,.09,cream);
      if(!reduce.matches)at(0,-1.32*now.direction,1,now.direction>0?0:Math.PI,
        ()=>path('M-.27 .1 L0 -.13 .27 .1',null,'#fbdbff',.11));
    });
    const crossing=game.plan.crossing;
    if(!game.shot&&game.guide&&crossing.length) {
      const arrival=hit||crossing[Math.floor(crossing.length/2)];
      const ghost=screen(Orbit.position(p,arrival.distance));
      c.setLineDash([4,4]);
      circle(ghost.x,ghost.y,r,hit?'#ff727050':'#47ffe861',hit?'#ffaba0':'#92ffec',2);
      c.setLineDash([]);
    }
  }
  function draw(game,t,fx) {
    init();if (!w||!h) return;
    const {level,plan,shot}=game;
    background(Math.floor(game.index/3));
    const s=unit;
    c.save();
    const edge=screen({x:-23,y:12});
    c.setLineDash([2,7]);
    for(const y of [edge.y,2*cy-edge.y]) {
      c.beginPath();c.moveTo(edge.x,y);c.lineTo(w-edge.x,y);paint(null,'#a9f4ff77',1);
    }
    c.setLineDash([]);
    for(const [i,rockData] of game.rocks.entries()) {
      const p=screen(rockData);
      if (!rockData.broken) rock(p.x,p.y,rockData.r*s,i*7);
    }
    const {points}=plan;
    const end=screen(points.at(-1)), start=screen(points[0]), target=screen({x:20,y:level.end});
    strokePoints(points,points.length-1,'#ff78392e',s*.47);
    strokePoints(points,points.length-1,'#ff9753',Math.max(2,s*.135),[s*.33,s*.36]);
    if (plan.blocked) {
      circle(end.x,end.y,Math.max(4,s*.4),'#ff603c',cream,1.5);
      at(end.x,end.y,Math.max(2,s*.16),0,()=>path('M-1 -1 L1 1 M1 -1 L-1 1',null,ink,1.1));
    }
    if (shot) {
      strokePoints(points,shot.index,'#ff6039',s*.44);
      strokePoints(points,shot.index,'#ffdd7a',s*.21);
    }
    for(const star of game.stars) {
      if (shot && plan.pickups.slice(0,shot.stars).some(p=>p.star===star)) continue;
      if (game.result==='win' && plan.collected.has(star)) continue;
      const p=screen(star);
      const lit=(game.guide?plan.collected:plan.forecast).has(star);
      gem(p.x,p.y,Math.max(9,s*(lit?1.08:1)),lit);
      if (lit) shine(p.x+s*.79,p.y-s*.96,s*.32,cream);
    }
    if (game.result!=='win') {
      const hit=!shot && game.guide && Orbit.intercept(game);
      if(game.patrol) escort(game,t,fx,hit);
      const need=level.required-(shot?shot.stars:plan.collected.size);
      const shield=need>0||!!plan.blocked||(!shot&&!!plan.crossing.length);
      enemy(target.x,target.y,s*(level.boss?2.6:2),level.boss,t,shield);
      if(!shot&&game.guide&&plan.crossing.length) {
        callout(hit?'稍等':'可穿过',target.x,target.y+(level.end>=0?1:-1)*(3.7*s+19),hit?'#ffadc0':'#84ffe0');
      } else if(!shot&&!plan.blocked&&!plan.crossing.length) {
        const below=level.end>=0, dir=below?1:-1;
        callout(shield?'差 '+need+' 星':'能破盾',target.x,target.y+dir*((level.boss?3.7:2.9)*s+19),shield?'#ffadc0':'#84ffe0');
      }
    }
    const angle=(i)=>Math.atan2(points[i].y-points[i+1].y,points[i+1].x-points[i].x);
    if (shot) {
      const p=screen(points[shot.index]);
      rocket(p.x,p.y,s*1.55,angle(Math.min(shot.index, points.length-2)),t);
    } else if (game.result!=='win') rocket(start.x,start.y,s*2.15,angle(0),t);
    if (!shot && game.result!=='win') {
      plan.anchors.forEach((handle,i)=>{
        const p=screen(handle);
        const active=i===game.selected;
        const r=Math.max(11,s*.88);
        c.setLineDash([3,5]);
        c.beginPath();c.moveTo(p.x,cy-10*s);c.lineTo(p.x,cy+10*s);paint(null,'#89ffff69',1);
        c.setLineDash([]);
        if((game.guide||game.index===0&&!plan.collected.size)&&Math.abs(handle.y-level.solution[i])>.25) {
          const goal=cy-s*level.solution[i];
          guide(p,r,goal,t);
          if(game.index===0&&goal-p.y<0&&goal-r>68)
            callout('拖到这里',p.x,goal-r-17,'#84ffef');
        }
        circle(p.x,p.y,r*1.35,'#5dfaff29');
        circle(p.x,p.y,r,active?'#39f0d9':'#2eb7c4',cream,2);
        at(p.x,p.y,r/10,0,()=>path('M-4 -2 L0 -6 4 -2 M-4 2 L0 6 4 2',null,ink,2.2));
        if (game.handles.length>1) {
          c.fillStyle=cream;c.font='bold 13px Menlo,monospace';c.textAlign='center';
          const labelX=p.x+r+10;
          const occupied=game.stars.some(star=>{
            const q=screen(star);
            return Math.hypot(q.x-labelX,q.y-p.y)<Math.max(9,s*1.08)+9;
          });
          c.fillText(i+1,occupied?p.x-r-10:labelX,p.y+4);
        }
      });
    }
    if(game.result==='win') passage(game,t);
    blast(fx,screen,s);c.restore();
  }
  function sky() { init(); background(1); }
  function field(sector) {
    init();
    if(!w||!h||unit<=0) return null;
    background(sector);
    return {c,w,h,unit,screen};
  }
  root.Space={draw,menu,from,blast,rocket,rock,passage,sky,field,at,path,circle,shine,ringed,guide};

})(globalThis);
