// The same paper-cut seedlings appear in a puzzle, the free bed, and wild grass.
(function (root) {
  'use strict';
  const TAU = 2*Math.PI;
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
  function beetle(h,x,y,r,t) {
    h.save(); h.translate(x,y); h.scale(r,r);
    h.rotate(-.13+Math.sin(t*1.8)*.046);
    // Veined translucent wing pairs, a luminous abdomen and a little leaf cap.
    glow(h,.52,.07,.67,'#ffc83cba','#ffc33d00');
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

  function sprout(g,i,selected=false) {
    g.save();
    g.rotate(.15*Math.sin(i*37));
    ellipse(g,0,.245,.317,.10,'#23472f45');
    line(g,.04,.26,-.043,-.12,'#225438',.045);
    leaf(g,.018,.17,.625,-1.09,selected?'#71bc52':'#207c52','#cbf597');
    leaf(g,.022,.18,.57,-2.33,selected?'#b1de55':'#43974c','#d6ef94');
    leaf(g,.01,.25,.447,-.48,selected?'#5c9b3d':'#165c43','#8edc7d');
    ellipse(g,.123,-.189,.037,.046,'#ffffeb');
    g.restore();
  }
  function tile(g,style) {
    g.beginPath();g.roundRect(-.477,-.477,.954,.954,.132);
    g.fillStyle=style;g.fill();
    g.lineWidth=.014;g.strokeStyle='#3252342b';g.stroke();
  }

  // Cache a small set of silhouettes for thousands of visible cells. The main
  // canvas is still clipped to the exact rectangular experiment bounds.
  const sprites = new Map();
  function cell(g,x,y,s,value,grid=true,ghost=false,turned=false) {
    const alive=value>0;
    const key=(alive?1:0)+(grid?2:0)+(ghost?4:0)+(turned?8:0);
    if (!alive && !grid)return;
    if (!sprites.has(key)) {
      const image=document.createElement('canvas');
      image.width=image.height=112;
      const p=image.getContext('2d');
      p.setTransform(112,0,0,112,56,56);
      if(turned)p.transform(0,1,1,0,0,0);
      if(grid) {
        tile(p,ghost?'#f9cc63':alive?'#d7eeb0':'#fffae7');
        if(!alive) ellipse(p,0,0,.039,.039,'#427e5944');
      }
      if(alive) {
        if(!grid) tile(p,ghost?'#f7cb62':'#cde8a5');
        sprout(p,0,ghost);
      }
      sprites.set(key,image);
    }
    if(alive&&value<1) {
      if(grid)cell(g,x,y,s,0);
      g.globalAlpha=value;
    }
    g.drawImage(sprites.get(key),x,y,s,s);
    if(alive&&value<1)g.globalAlpha=1;
  }
  const mascot=document.getElementById('mascot');
  beetle(mascot.getContext('2d'),84,78,61,0);
  root.Pond={beetle,sprout,cell,tile,flower,leaf,glow,ellipse};
})(globalThis);
