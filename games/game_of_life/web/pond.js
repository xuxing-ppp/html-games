// A paper-cut pond. The distant landscape is painted once per resize. Only
// the beetle and the floating pollen need a second, transparent canvas.
(function (root) {
  'use strict';
  const TAU = 2*Math.PI;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const sky = document.getElementById('landscape');
  const fx = document.getElementById('glow');
  const g = sky.getContext('2d'), h = fx.getContext('2d');
  let W, H, unit, portrait, inGarden, seed, flight, last;
  let motes = [], lilies = 0;
  const rnd = () => (seed = (Math.imul(1664525,seed)+1013904223)>>>0) / 4294967296;

  function ellipse(ctx,x,y,w,r,color,angle=0) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x,y,w,r,angle,0,TAU);
    ctx.fill();
  }
  function glow(ctx,x,y,radius,color,edge) {
    const gradient = ctx.createRadialGradient(x,y,0,x,y,radius);
    gradient.addColorStop(0,color); gradient.addColorStop(1,edge);
    ellipse(ctx,x,y,radius,radius,gradient);
  }
  function line(ctx,a,b,c,d,color,width=1) {
    ctx.beginPath(); ctx.moveTo(a,b); ctx.lineTo(c,d);
    ctx.lineWidth = width; ctx.strokeStyle = color; ctx.stroke();
  }
  function leaf(ctx,x,y,length,angle,color,vein) {
    ctx.save();
    ctx.translate(x,y); ctx.rotate(angle); ctx.scale(length,length);
    ctx.beginPath(); ctx.moveTo(0,0);
    ctx.bezierCurveTo(.12,-.33,.72,-.14,1,0);
    ctx.bezierCurveTo(.55,.19,.24,.32,0,0);
    ctx.fillStyle=color; ctx.fill();
    if (vein) {
      line(ctx,0,0,.83,0,vein,.013);
      for (let i=0;i<4;i++) {
        const t=.14+.12*i;
        line(ctx,t,0,t+.12,-.095,vein,.009);
        line(ctx,t,0,t+.12,.095,vein,.009);
      }
    }
    ctx.restore();
  }
  function flower(ctx,x,y,radius,petal,center,rotation=0) {
    ctx.save(); ctx.translate(x,y); ctx.rotate(rotation);
    for (let i=0;i<5;i++) {
      ctx.rotate(TAU/5);
      ellipse(ctx,0,-radius*.53,radius*.34,radius*.5,petal);
      ellipse(ctx,0,-radius*.34,radius*.099,radius*.24,'#cc563f63');
    }
    ellipse(ctx,0,0,radius*.29,radius*.29,center);
    ctx.restore();
  }
  function stalk(x,y,len,bend,color,vein,dots) {
    g.save(); g.translate(x,y); g.scale(len,len);
    g.beginPath(); g.moveTo(0,0); g.quadraticCurveTo(bend*.25,-.75,bend,-1);
    g.lineWidth=.016; g.strokeStyle=color; g.stroke();
    const n=5+Math.floor(4*rnd());
    for (let i=1;i<n;i++) {
      const t=i/n, lx=bend*t*(.5+t*.5), ly=t*(-1.5+t*.5);
      const side=i%2?-1:1;
      leaf(g,lx,ly,.32*(1-t)+.14,side*.95-1.57+bend*.75+.15*rnd(),color,vein);
      if (dots && i>n-4) {
        ellipse(g,lx,ly,.04,.045,'#ff9a66');
        ellipse(g,lx-.01,ly-.01,.02,.02,'#ffe497');
      }
    }
    leaf(g,bend,-1,.19,-1.5+bend,color,vein);
    g.restore();
  }
  function shore(x,y,side,stage) {
    const palettes=[['#0e5352','#115e54','#155c55','#267767'],
      ['#0a3d42','#093738','#17544a','#247457'],['#061f2b','#062c31','#104039','#0c333c']];
    const colors=palettes[stage];
    g.save();g.translate(x,y);g.scale(side,1);
    const span=W*[.23,.27,.36][stage];
    const height=unit*(portrait?.22:.31);
    for (let i=0;i<24;i++) {
      const t=rnd(),len=height*(.26+rnd()*.95)*(1-t*.73);
      const col=colors[Math.floor(rnd()*colors.length)];
      stalk(t*span,0,len,rnd()*.9-.24,col,stage===1?'#63c39759':null,stage===1&&i%5===0);
    }
    for (let i=0;i<11;i++) {
      const xx=rnd()*span;
      ellipse(g,xx,0,span*.11,height*(.14+.06*rnd()),colors[0]);
    }
    if (stage!==0) {
      for (let i=0;i<8;i++) {
        const t=rnd(),xx=span*t,yy=-(.1+.55*rnd())*height*(1-.7*t);
        line(g,xx,0,xx,yy,'#468066',unit*.003);
        flower(g,xx,yy,(.009+.019*rnd())*unit,i%3?'#ff976a':'#f6c674','#ffe39a',rnd());
      }
    }
    g.restore();
  }

  function landscape() {
    const mx=W*(portrait?.52:.75), my=H*(portrait?.19:.325);
    const moon=unit*(portrait?.19:.176), horizon=H*(portrait?.46:.642);
    const bg = g.createLinearGradient(0,0,0,horizon);
    bg.addColorStop(0,'#061d2c'); bg.addColorStop(.34,'#10606c');
    bg.addColorStop(.79,'#57ae96'); bg.addColorStop(1,'#ffe490');
    g.fillStyle=bg; g.fillRect(0,0,W,horizon+1);
    for(let i=0;i<145;i++){
      ellipse(g,rnd()*W,rnd()*horizon,.5+rnd(),.5+rnd(),'#fcffdaa9');
    }
    glow(g,mx,my,moon*2.55,'#fbffe398','#b3ffce00');
    for (let i=1;i<4;i++){
      g.beginPath(); g.arc(mx,my,moon*(1+.14*i),0,TAU);
      g.strokeStyle='#fcffd834';g.lineWidth=1;g.stroke();
    }
    const moonShade=g.createLinearGradient(0,my-moon,0,my+moon);
    moonShade.addColorStop(0,'#fff7ce');moonShade.addColorStop(1,'#efffb1');
    ellipse(g,mx,my,moon,moon,moonShade);
    for(let i=0;i<32;i++){
      const x=mx+moon*(rnd()-.5)*4.5, y=my+moon*(.4+rnd()*.8);
      ellipse(g,x,y,moon*(rnd()*.51+.1),moon*rnd()*.027,'#f7f6c8ae');
    }
    // The outline of each ridge falls away below the moon.
    for(let layer=0;layer<3;layer++){
      const c=['#377e77','#175664','#0b414c'][layer];
      g.fillStyle=c;
      const points=[];
      for(let i=0;i<=80;i++){
        const x=W*i/80;
        const slope=Math.min(1,Math.abs(x-mx)/(unit*.58));
        const y=horizon-unit*(.016+.014*(2-layer)+slope*(.29-.079*layer+.038*Math.sin(i/2+layer*2)+rnd()*.03));
        points.push([x,y]);
      }
      g.beginPath();g.moveTo(0,horizon);
      for (const [x,y] of points) g.lineTo(x,y);
      g.lineTo(W,horizon);g.fill();
      for(let i=0;i<200;i++){
        const p=rnd()*79,j=Math.floor(p),x=W*p/80;
        const y=points[j][1]+(points[j+1][1]-points[j][1])*(p-j);
        const size=unit*(.005+rnd()*(.022+.006*layer));
        ellipse(g,x,y,size*.54,size,c);
      }
    }

    const water=g.createLinearGradient(0,horizon,0,H);
    water.addColorStop(0,'#329d90');water.addColorStop(.28,'#135661');water.addColorStop(1,'#061f31');
    g.fillStyle=water;g.fillRect(0,horizon,W,H-horizon);
    for(let i=0;i<430;i++){
      const t=rnd(),x=rnd()*W;
      line(g,x,horizon+t*(H-horizon),x+unit*rnd()*.073,horizon+t*(H-horizon),
        i%3?'#032a383b':'#8decd231',rnd()*1.8);
    }
    for(let i=0;i<100;i++) {
      const t=rnd()**1.4, x=mx+unit*(rnd()-.5)*(.42-.25*t);
      const y=horizon+t*unit*.31;
      ellipse(g,x,y,unit*(.008+.065*rnd()),unit*(.0005+.002*rnd()),i%3?'#caffc654':'#fff8a59c');
    }
    for (let i=0;i<18;i++) {
      const x=rnd()*W,t=rnd(),y=horizon+(H-horizon)*(.2+.8*t),r=unit*(.018+t*.056);
      ellipse(g,x,y+r*.08,r,r*.24,'#052b37');
      ellipse(g,x,y,r,r*.22,i%2?'#276759':'#307864');
      if(i%4===0) flower(g,x,y-r*.18,r*.39,'#ffb197','#ffe891',-1);
    }
    const shade=portrait ? g.createLinearGradient(0,H*.29,0,H*.85):g.createLinearGradient(0,0,W*.72,0);
    if(portrait){
      shade.addColorStop(0,'#061e2b00');shade.addColorStop(.36,'#062c34e8');shade.addColorStop(.74,'#082c35de');shade.addColorStop(1,'#092c3a20');
    }else{
      shade.addColorStop(0,'#041e2afa');shade.addColorStop(.58,'#082f3bee');shade.addColorStop(1,'#0f354100');
    }
    g.fillStyle=shade;g.fillRect(0,0,W,H);
    // Each cleared garden adds a distinct water lily to the home pond.
    if (!inGarden) {
      for (let i=0;i<lilies;i++) {
        const x=portrait?W*(.18+(i%4)*.2+.02*Math.cos(i)):W*(.49+.079*(i%5)+.019*Math.sin(i));
        const y=portrait?H*(.84+Math.floor(i/4)*.043+.012*Math.sin(i)):
          H*(.754+Math.floor(i/5)*.087+.028*Math.sin(i));
        const r=unit*(portrait?.031:.025);
        glow(g,x,y,r*2.7,'#ffc55c76','#ffd37400');
        ellipse(g,x,y+r*.42,r*1.32,r*.35,'#325e43');
        ellipse(g,x,y+r*.36,r*1.32,r*.25,'#75b370');
        for (let k=-2;k<=2;k++) {
          const angle=k*.57;
          ellipse(g,x+Math.sin(angle)*r*.54,y-Math.cos(angle)*r*.42,r*.24,r*.66,
            i%3===0?'#ffb197':i%3===1?'#ffe8a6':'#ffc9b7',angle);
        }
        ellipse(g,x,y,r*.32,r*.24,'#fff191');
      }
    }
    for (const side of [-1,1]){
      const x=side===1?0:W;
      shore(x,H*.93,side,0);
      shore(x,H*.99,side,1);
      shore(x,H*1.09,side,2);
      // Vines and leaves overhang the shore.
      g.save(); g.translate(x,0);g.scale(side,-1);
      for(let i=0;i<10;i++){
        const t=rnd();
        stalk(W*t*.23,unit*.06,unit*(.07+.34*(1-t)*rnd()),.25+rnd()*.5,
          i%2?'#062d32':'#082532',null,false);
      }
      for(let i=0;i<26;i++){
        leaf(g,rnd()*W*.27,unit*.014,unit*(.04+.09*rnd()),-1.25+rnd()*.6,'#062b32');
      }
      g.restore();
    }
    if(inGarden){g.fillStyle='#03262eb3';g.fillRect(0,0,W,H);}
  }

  function beetle(x,y,r,t) {
    h.save(); h.translate(x,y); h.scale(r,r);
    h.rotate(-.13+Math.sin(t*1.8)*.046);
    // Veined translucent wing pairs, a luminous abdomen and a little leaf cap.
    glow(h,.6,.12,1.75,'#ffc83cba','#ffc33d00');
    for (let i=0;i<2;i++) {
      h.save();h.translate(.13,-.16);h.rotate(-1.25+i*.63+.11*Math.sin(t*9+i*.4));
      ellipse(h,.52,0,.58,.232,'#efffdedb');
      for(let n=-1;n<=1;n++) line(h,0,0,.96,n*.125,'#5b99965c',.012);
      h.restore();
    }
    for (let i=0;i<2;i++) {
      const a=i*.38-.32;
      line(h,a,.2,a-.1,.55-i*.08,'#153534',.067);
      ellipse(h,a-.1,.55-i*.08,.064,.057,'#153534');
    }
    ellipse(h,.48,.075,.52,.379,'#ffe363',.08);
    ellipse(h,.58,.06,.338,.277,'#fffca1');
    ellipse(h,.18,0,.32,.387,'#215247');
    ellipse(h,.12,-.07,.294,.311,'#3d8565');
    for(let i=0;i<2;i++) {
      const x=-.48+i*.4;
      h.beginPath();h.moveTo(x,-.5);h.quadraticCurveTo(x-.04,-.92,x-.3,-.96);
      h.strokeStyle='#173837';h.lineWidth=.042;h.stroke();
      ellipse(h,x-.3,-.96,.065,.065,'#173837');
    }
    ellipse(h,-.367,-.13,.58,.558,'#153837');
    ellipse(h,-.43,-.115,.516,.467,'#fff4be');
    for(let i=0;i<2;i++) {
      const x=-.78+.455*i;
      ellipse(h,x,-.127,.059,.088,'#133332');
      ellipse(h,x-.02,-.159,.021,.022,'#fff');
      ellipse(h,x-.037+i*.1,.018,.083,.044,'#ff9979');
    }
    h.beginPath();h.arc(-.55,-.036,.066,.22,2.9);h.strokeStyle='#153837';h.lineWidth=.025;h.stroke();
    leaf(h,-.59,-.557,.65,-.19,'#428659','#b9df83');
    leaf(h,-.61,-.557,.35,-2.54,'#71ab65');
    h.restore();
  }
  function motion(now) {
    if (!still.matches) flight=requestAnimationFrame(motion);
    if (now-last<33 && !still.matches) return;
    last=now;
    const t=still.matches?0:now*.001;
    h.clearRect(0,0,W,H);
    for (const m of motes) {
      const x=m.x+Math.sin(t*.8+m.a)*12, y=m.y+Math.cos(t*.91+m.a)*9;
      h.globalAlpha=.64+.31*Math.sin(t*1.5+m.a);
      glow(h,x,y,m.r*5,'#ffe26e7e','#ffc04f00');
      ellipse(h,x,y,m.r,m.r,'#ffed81');
    }
    h.globalAlpha=1;
    if (!inGarden) {
      const x=W*(portrait?.53:.733), y=H*(portrait?.31:.466);
      const r=unit*(portrait?.113:.093);
      h.save();h.translate(x,y);
      h.beginPath();h.moveTo(1,.1*r);
      h.bezierCurveTo(1.1*r,.08*r,2.1*r,1.7*r,2.2*r,1.1*r);
      h.bezierCurveTo(2.34*r,.54*r,1.14*r,1.09*r,1.8*r,1.49*r);
      h.bezierCurveTo(2.22*r,1.7*r,2.6*r,1.53*r,2.9*r,1.36*r);
      h.setLineDash([r*.025,r*.1]);h.lineWidth=r*.023;h.strokeStyle='#fff7a9bd';h.stroke();
      h.restore();
      beetle(x+Math.sin(t*.9)*r*.18,y+Math.sin(t*1.7)*r*.12,r,t);
    }
  }
  function paint() {
    cancelAnimationFrame(flight);
    if (sky.parentElement.hidden) return;
    W=sky.clientWidth; H=sky.clientHeight;
    if (!W||!H) return;
    const dpr=Math.min(devicePixelRatio||1,1.5);
    for (const c of [sky,fx]) {
      c.width=Math.round(W*dpr); c.height=Math.round(H*dpr);
      c.getContext('2d').scale(dpr,dpr);
    }
    unit=Math.min(W,H);portrait=W/H<.8;seed=4972;
    landscape();
    motes=Array.from({length:inGarden?26:54},()=>({x:rnd()*W,y:rnd()*H,r:1+unit*.003*rnd(),a:TAU*rnd()}));
    last=-Infinity; motion(performance.now());
  }
  new ResizeObserver(paint).observe(sky);
  still.addEventListener('change',paint);
  root.Pond={paint(game,progress=lilies){inGarden=game;lilies=progress;paint();},flower,leaf,glow,ellipse};
})(globalThis);
