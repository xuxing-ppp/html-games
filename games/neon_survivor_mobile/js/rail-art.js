// Original vector scenery. The backdrop, rail cars, city floor and signals all
// use local coordinates. Visual detail is seeded without touching combat RNG.
(function(){
  "use strict";
  const SV=window.SV, R=SV.Transit, T=SV.Config.TRANSIT, TAU=Math.PI*2;
  const motion=window.matchMedia?.("(prefers-reduced-motion: reduce)");
  function reduced(){return !!motion?.matches||SV.Effects.isReduced();}
  const rnd=k=>{const n=Math.sin(k*89.114+54.73)*91871.821;return n-Math.floor(n);};
  function rect(g,c,x,y,w,h){g.fillStyle=c;g.fillRect(x,y,w,h);}
  function line(g,c,w,x,y,X,Y){g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.strokeStyle=c;g.lineWidth=w;g.stroke();}
  function poly(g,c,...pts){
    g.beginPath();g.moveTo(pts[0],pts[1]);
    for(let i=2;i<pts.length;i+=2)g.lineTo(pts[i],pts[i+1]);
    g.closePath();g.fillStyle=c;g.fill();
  }
  function ring(g,c,w,x,y,r,start=0,end=TAU){
    g.beginPath();g.arc(x,y,r,start,end);g.strokeStyle=c;g.lineWidth=w;g.stroke();
  }
  function dot(g,c,x,y,r){g.beginPath();g.arc(x,y,r,0,TAU);g.fillStyle=c;g.fill();}
  function glow(g,c,x,y,r){
    const grad=g.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,c);grad.addColorStop(1,c.slice(0,7)+"00");
    rect(g,grad,x-r,y-r,2*r,2*r);
  }
  function band(g,y,h,...colors){
    const grad=g.createLinearGradient(0,y,0,y+h);
    colors.forEach((c,i)=>grad.addColorStop(i/(colors.length-1),c));
    return grad;
  }
  function text(g,c,x,y,str,size=12) {
    g.fillStyle=c;g.font="800 "+size+"px system-ui,sans-serif";g.textAlign="center";g.textBaseline="middle";g.fillText(str,x,y);
  }
  function rail(g,x,len,y){
    rect(g,"#080c21",x,y-9,len,22);
    for(let i=x;i<x+len;i+=18)rect(g,"#3a385b",i,y-7,8,18);
    for(const h of [y-6,y+6]){
      rect(g,"#8584ba",x,h,len,2.5);rect(g,"#30284b",x,h+2.5,len,2);
    }
  }
  // Streamlined electric train. All bogies run on y=0; nose faces left.
  function train(g,passengers,open){
    const shell=band(g,-96,95,"#fff8c9","#ffa347","#ff5158","#b53259");
    const glass=band(g,-78,46,"#52769a","#132348","#081526");
    rect(g,"#0d102a",48,-32,840,26);
    for(let i=60;i<875;i+=96)for(let k=0;k<2;k++){
      dot(g,"#090c1a",i+23*k,-9,11);dot(g,"#60617c",i+23*k,-9,5);
    }
    let seated=0;
    for(let i=0;i<3;i++){
      const x=306*i;
      g.save();g.translate(x,0);
      poly(g,shell,0,-22,0,-39,i?0:43,-73,i?8:85,-93,291,-93,301,-83,301,-16,16,-16);
      if(!i){
        poly(g,glass,17,-49,50,-73,85,-87,133,-87,112,-48);
        poly(g,"#99ebfa",31,-55,55,-72,86,-83,73,-72);
        poly(g,"#ff604a",51,-49,91,-86,98,-86,69,-48);
        poly(g,"#212343",1,-25,5,-36,63,-36,48,-24);
        poly(g,"#fffdc9",5,-31,10,-36,52,-36,40,-31);
        poly(g,"#fff7cd65",5,-33,-202,-12,-202,-46);
        glow(g,"#ffe68399",12,-34,42);
      }
      rect(g,"#131932",i?3:129,-77,i?291:165,32);
      for(let k=i?0:4;k<9;k++){
        const xx=8+32*k;
        rect(g,"#54e8f9",xx,-73,27,21);
        rect(g,"#cffaff",xx,-73,27,6);
        if(k!==6&&seated<passengers){
          seated++;
          dot(g,"#163355",xx+10,-61,3.8);
          rect(g,"#183357",xx+5,-58,11,6);
        }
      }
      rect(g,"#2a2241",65,-34,235,11);rect(g,"#ffde74",66,-31,234,2);
      rect(g,"#a4334a",195,-78,34,61);
      for(const k of [0,16]){
        rect(g,open?"#ffde85":"#ff9665",197+k,-75,14,56);
        rect(g,open?"#fffbd2":"#184461",198+k,-71,12,21);
      }
      rect(g,"#1a2145",148,-98,75,6);
      rect(g,"#8596b4",158,-99,52,2);
      line(g,"#ffca97",2,114,-87,291,-87);
      for(let k=0;k<3;k++)poly(g,"#fff1c4",251+12*k,-38,256+12*k,-38,263+12*k,-22,258+12*k,-22);
      g.restore();
    }
  }

  // Panoramic terminal illustration cached between frames and invalidated on resize.
  let skyline=null,skyStamp=-1;
  function paintSky(g,w,h,trip=null){
    rect(g,band(g,0,h,"#04071f","#352464","#bb4d85","#ff9772","#241935","#080f20"),0,0,w,h);
    for(let i=0;i<172;i++)dot(g,i%5?"#ccc5ff83":"#fffde6",rnd(i)*w,rnd(i+213)*h*.48,rnd(i+31)*1.35);
    const x=w*.73,y=h*.36,r=Math.min(h*.22,w*.135);
    glow(g,"#ff766ecc",x,y,r*2.3);
    g.save();g.beginPath();g.arc(x,y,r,0,TAU);g.clip();
    rect(g,band(g,y-r,2*r,"#fff3ba","#ffc06a","#ff586b"),x-r,y-r,r*2,r*2);
    for(let i=0;i<8;i++)rect(g,"#e06072",x-r,y+r*i/8,2*r,i*.75+1);
    g.restore();
    ring(g,"#ffbe9855",1,x,y,r*1.14);
    for(let i=0;i<30;i++){
      const xx=rnd(i+5)*w,yy=h*(.16+rnd(i+34)*.43);
      poly(g,"#ffbfcd30",xx,yy,xx+60,yy-4,xx+170,yy);
    }
    for(let row=0;row<3;row++){
      const col=["#593477","#32265e","#101b3b"][row];
      let i=row*43;
      for(let a=-65;a<w;a+=25+row*21+rnd(i++)*27){
        const high=h*(.49+row*.089-.20*rnd(i+92)),wd=40+row*35;
        rect(g,col,a,high,wd,h-high);rect(g,col,a+6,high-12,wd*.65,18);
        if(i%2)rect(g,col,a+wd*.35,high-46,3,55);
        rect(g,"#ff9682a0",a,high,wd,2);
        for(let j=0;j<28;j++)if(rnd(i+j)>.32){
          rect(g,j%3?"#ff937644":"#61edff6a",a+6+(j%4)*10,high+7+Math.floor(j/4)*13,6,5);
        }
      }
    }
    // Split spires, transmission masts and suspended walkways.
    for(const [position,top,width] of [[.48,.24,75],[.57,.34,51],[.89,.15,100],[.97,.31,86],[.35,.33,93]]){
      const a=position*w,b=h*top;
      rect(g,"#141636",a,b,width,h-b);
      rect(g,"#27224d",a+width*.7,b,width*.3,h-b);
      rect(g,"#131331",a+width*.2,b-25,width*.61,26);
      rect(g,"#202141",a+width*.69,b-87,3,90);
      rect(g,"#61dbec",a+4,b,3,h*.31);
      rect(g,"#ff547b",a,b,width,5);
      dot(g,"#ffdb88",a+width*.69,b-87,3);
      glow(g,"#ff2a77ab",a+width*.69,b-87,17);
      for(let i=0;i<16;i++){
        rect(g,i%4?"#4867ad":"#54efed",a+11,b+10+i*10,width*.38,2);
        if(i%3)rect(g,"#fd8073",a+width*.79,b+20+i*11,width*.18,3);
      }
    }
    g.save();g.translate(w*.47,h*.69);g.rotate(-.067);
    const scale=Math.min(h/640,w/1120);g.scale(scale,scale);
    rect(g,"#060e26",-1350,4,3300,40);
    for(let i=-2;i<=4;i++){
      const xx=i*194;
      rect(g,"#0a0d22",xx,38,48,520);
      poly(g,"#151b37",xx-64,40,xx+104,40,xx+44,99,xx,99);
      rect(g,"#b56376",xx,46,6,167);
      for(let k=0;k<4;k++)rect(g,"#43e4f9",xx+44*k,22,15,3);
    }
    rail(g,-1110,3000,0);
    reliefTrain(g,trip);
    for(const x of [-130,428,816]){
      rect(g,"#090e23",x,-196,7,201);
      line(g,"#151834",5,x,-155,x+53,-190);
      line(g,"#14132b",5,x-20,-190,x+72,-190);
      line(g,"#161333",2,x,-186,x+560,-186);
      rect(g,"#ffde94",x+14,-186,48,4);
    }
    g.restore();
    if(trip&&!trip.ended)return;
    const fade=g.createLinearGradient(0,0,w,0);
    fade.addColorStop(0,"#040822fe");fade.addColorStop(.32,"#080b26ed");fade.addColorStop(.62,"#080b2600");
    rect(g,fade,0,0,w,h);
    rect(g,band(g,h*.67,h*.33,"#04082000","#05071ce8"),0,h*.67,w,h*.33);
  }
  function reliefTrain(g,trip){
    g.save();
    if(trip&&!trip.ended){
      const t=Math.min(1,(trip.city.departure-.28)/1.22);
      g.translate(460*(1-t)+105*Math.sin(t*Math.PI),0);
    }
    train(g,trip?trip.city.people:14,false);
    g.restore();
  }
  // Resolve to the same viaduct seen at the start, now with the evacuees on board.
  let resultFrame=null;
  function escape(s){
    const el=document.getElementById("game"),g=el.getContext("2d");
    const w=el.clientWidth,h=el.clientHeight;
    if(!w||!h)return;
    if(s.ended&&resultFrame?.trip===s.city&&resultFrame.w===el.width&&resultFrame.h===el.height)return;
    g.setTransform(el.width/w,0,0,el.height/h,0,0);
    paintSky(g,w,h,s);
    resultFrame=s.ended?{trip:s.city,w:el.width,h:el.height}:null;
  }
  function sky(now){
    const el=document.getElementById("railSky"),w=el.clientWidth,h=el.clientHeight;
    const d=Math.min(2,window.devicePixelRatio||1),g=el.getContext("2d");
    if(!w||!h)return;
    const stamp=reduced()?0:Math.floor(now/50);
    if(!skyline||el.width!==Math.round(w*d)||el.height!==Math.round(h*d)){
      el.width=Math.round(w*d);el.height=Math.round(h*d);
      skyline=document.createElement("canvas");skyline.width=el.width;skyline.height=el.height;
      const c=skyline.getContext("2d");c.scale(d,d);paintSky(c,w,h);
    }else if(stamp===skyStamp)return;
    skyStamp=stamp;
    g.setTransform(1,0,0,1,0,0);g.drawImage(skyline,0,0);
    g.scale(d,d);
    for(let i=0;i<85;i++){
      const y=(rnd(i+100)*h+stamp*14)%(h+40)-15;
      const x=(rnd(i)*w+w-(stamp*4)%w)%w;
      line(g,"#b8e6ff24",1,x,y,x-4,y+14);
    }
  }

  // Rooftop tiles are cached by district. The whole surface is walkable.
  const tiles=[];
  function block(id){
    if(tiles[id])return tiles[id];
    const el=document.createElement("canvas");el.width=el.height=320;
    const g=el.getContext("2d"),color=T.points[id].color;
    rect(g,"#101a34",0,0,320,320);
    for(let i=0;i<2;i++){
      for(let j=0;j<8;j++)rect(g,"#b2cefe42",j*40+6,0,17,2);
      for(let j=0;j<6;j++)rect(g,"#8393c14d",55,6+j*5,14,2);
      for(let j=0;j<6;j++)rect(g,"#8393c14d",55,315-j*5,14,2);
      for(const y of [31,288]){
        rect(g,"#314068",0,y,320,1);
        rect(g,color+"86",84,y,44,2);rect(g,color+"86",218,y,17,2);
      }
      g.translate(320,0);g.rotate(Math.PI/2);
    }
    g.resetTransform();
    poly(g,"#070d22",40,67,69,39,253,39,281,67,281,252,252,281,68,281,40,252);
    poly(g,"#1c2a4c",44,67,69,43,251,43,276,68,276,250,251,276,69,276,44,249);
    poly(g,"#0c162e",46,67,69,45,251,45,274,68,274,249,250,274,69,274,46,249);
    for(let i=0;i<5;i++){
      rect(g,"#293252",76,64+i*6,47,3);
      rect(g,color+"55",206+i*7,248,4,8);
    }
    for(let i=0;i<3;i++)for(let j=0;j<3;j++){
      const x=64+i*65,y=94+j*50;
      rect(g,i%2?"#14213c":"#131e37",x,y,62,46);
      rect(g,"#1d3050",x,y,62,1);rect(g,"#334267",x+4,y+4,3,2);
    }
    g.save();g.translate(160,165);g.rotate(id*Math.PI/2);
    for(const x of [-39,40]){
      dot(g,"#0c162a",x,0,33);ring(g,"#233658",4,x,0,31);
      for(let i=0;i<8;i++){
        g.save();g.translate(x,0);g.rotate(TAU*i/8);
        poly(g,"#1c2945",0,-5,4,-26,16,-21,9,-3);g.restore();
      }
      dot(g,"#2d3b59",x,0,8);ring(g,color+"47",1,x,0,24);
    }
    g.restore();
    glow(g,color+"26",58,56,150);
    for(let i=0;i<5;i++)line(g,color+"75",2,248+i*4,56,252+i*4,60);
    rect(g,color+"ac",48,84,2,41);rect(g,color+"ac",270,198,2,41);
    tiles[id]=el;return el;
  }

  function marker(g,q,r,progress,focused,t,label){
    const active=progress>=1,color=active?"#95ffc6":q.color;
    g.save();g.translate(q.x,q.y);
    glow(g,color+"3d",0,0,r*1.5);
    dot(g,"#0a152ba6",0,0,r);
    ring(g,color+"68",2,0,0,r);
    ring(g,color+"40",1,0,0,r-13);
    if(progress)ring(g,color,5,0,0,r,-Math.PI/2,TAU*progress-Math.PI/2);
    for(let i=0;i<8;i++){
      const a=TAU*i/8;
      ring(g,color,3,0,0,r-6,a+.06,a+.32);
      if(focused){
        g.save();g.rotate(a);
        const x=r+12+Math.sin(4*t)*4;
        poly(g,color,x,0,x+9,-5,x+9,5);g.restore();
      }
    }
    g.globalAlpha=.36;
    text(g,color,0,3,active?"✓":q.id,57);
    g.globalAlpha=1;
    rect(g,"#0a1126ec",-76,-r+23,152,22);
    text(g,color,0,-r+34,label,14);
    g.restore();
  }
  function streets(g,s,v){
    const c=s.city, p=s.player, goal=R.target(s),still=reduced(),t=still?0:s.time;
    g.save();
    for(let i=Math.floor(v.l/320);i*320<v.r;i++){
      for(let j=Math.floor(v.t/320);j*320<v.b;j++){
        const n=i<0?(j<0?3:2):(j<0?0:1);
        g.drawImage(block(n),i*320,j*320);
      }
    }
    const outage=c.event?.type==="outage";
    if(v.t<-87&&v.b>-202){
      const railY=-134;
      rect(g,"#060817",v.l,railY-50,v.r-v.l,82);
      rail(g,Math.floor(v.l/18)*18,v.r-v.l+36,railY);
      for(let i=Math.floor(v.l/96);i*96<v.r;i++){
        const x=i*96;
        rect(g,outage?"#352943":"#27799b",x,railY+20,86,2);
        rect(g,"#ffc965",x,railY+14,9,2);
      }
      const arrival=c.readyAt!==null&&s.time>=c.readyAt-2.8;
      if(arrival||(!still&&s.time<6)){
        g.save();
        const entry=arrival?-115+(still?0:Math.max(0,c.readyAt-s.time)**2*148)-c.departure**2*560:230-s.time*420;
        g.translate(entry,railY);g.scale(.61,.61);train(g,c.people,R.ready(s)&&c.status!=="aboard");
        g.restore();
      }
    }
    if(outage){
      const grad=g.createRadialGradient(p.x,p.y,60,p.x,p.y,246);
      grad.addColorStop(0,"#04051930");grad.addColorStop(1,"#02030df9");
      rect(g,grad,v.l,v.t,v.r-v.l,v.b-v.t);
      for(let i=0;i<T.points.length;i++)if(c.progress[i]===1){
        const q=T.points[i];
        glow(g,"#a8f6fc55",q.x,q.y,T.radius*1.6);
      }
      if(c.readyAt!==null)glow(g,"#ffb95566",0,0,T.boardingRadius*1.8);
    }
    for(let i=0;i<T.points.length;i++){
      const q=T.points[i];
      if(q.x<v.l-150||q.x>v.r+150||q.y<v.t-150||q.y>v.b+150)continue;
      marker(g,q,T.radius,c.progress[i],q===goal,t,q.id+" · "+R.name(q));
    }
    if(v.r>=-145&&v.l<=145&&v.t<=145&&v.b>=-145){
      marker(g,T.station,T.boardingRadius,R.ready(s)?1:Math.min(.93,R.count(c)/T.signalCount*.93),goal===T.station,t,R.name(T.station));
      for(let i=0;c.status!=="aboard"&&i<Math.min(c.people,28);i++){
        const x=-44+i%14*7,y=-59+Math.floor(i/14)*10;
        dot(g,"#ffc861",x,y-3,2);rect(g,"#fec065",x-1.6,y,3.2,5);
      }
    }
    for(const u of c.squads){
      const left=Math.max(0,(u.at-s.time)/T.alertTime);
      dot(g,"#fc364934",u.x,u.y,24);
      ring(g,"#ff7381",2,u.x,u.y,24);
      ring(g,"#ffb886",3,u.x,u.y,6+18*left);
      text(g,"#fff1c3",u.x,u.y,"!",15);
    }
    if(c.event?.x!=null){
      const e=c.event;
      marker(g,e,T.eventRadius,0,goal===e,t,R.name(e));
      if(e.type==="rescue")for(let i=0;i<T.rescuePeople;i++){
        const x=e.x+(i-1.5)*13,y=e.y+21+Math.sin(t*4+i)*3;
        dot(g,"#fff3bb",x,y-8,3);rect(g,e.color,x-2,y-4,5,9);
        line(g,e.color,2,x,y,x+6,y-6);
      }
    }
    if(c.status==="running"){
      const x=goal.x-p.x,y=goal.y-p.y,d=Math.hypot(x,y);
      if(d>110){
        g.save();g.translate(p.x,p.y);g.rotate(Math.atan2(y,x));
        for(let i=0;i<4;i++){
          const pos=41+i*13+(t*25)%13;
          g.globalAlpha=1-i*.19;
          poly(g,goal.color,pos,-7,pos+10,0,pos,7,pos+4,0);
        }
        g.restore();
      }
    }
    if(!still){
      for(let i=0;i<50;i++){
        const x=v.l+((rnd(i)*2000+t*185)%2000);
        const y=v.t+((rnd(i+53)*900+t*495)%900);
        line(g,"#80e9ff30",1,x,y,x-6,y-16);
      }
    }
    g.restore();
  }
  function mutation(g,s){
    const c=s.city,f=c.flash;
    if(!f)return;
    const progress=Uclamp((s.time-f.at)/.32),m=T.cores[c.core];
    g.save();g.globalAlpha=(1-progress)*(reduced() ? .6 : 1);
    if(c.core===0){
      for(const end of f.to){
        line(g,"#30e8ff7d",6,f.x,f.y,end.x,end.y);
        line(g,"#dcffff",2,f.x,f.y,end.x,end.y);
      }
    }else if(c.core===1){
      const r=m.range*(1-progress*.76);
      dot(g,"#090319cb",f.x,f.y,r);
      ring(g,m.color,4,f.x,f.y,r);
      for(let i=0;i<4;i++)ring(g,"#ffd6ff",2,f.x,f.y,r*.75+i*3,progress*6+i,progress*6+i+1);
    }else{
      for(let i=0;i<5;i++){
        const a=i*TAU/5+progress*2;
        ring(g,m.color,6,f.x,f.y,m.range*(.73+progress*.27),a,a+.87);
        ring(g,"#fff7cb",2,f.x,f.y,m.range*(.76+progress*.27),a,a+.51);
      }
    }
    g.restore();
  }
  const Uclamp=v=>Math.max(0,Math.min(1,v));
  function guide(g,s,cam,w,h){
    if(s.city.status!=="running")return;
    const q=R.target(s), dx=(q.x-cam.x)*cam.zoom,dy=(q.y-cam.y)*cam.zoom;
    const k=Math.max(Math.abs(dx)/(w/2-42),Math.abs(dy)/Math.max(52,h/2-87));
    if(k<=1)return;
    const x=w/2+dx/k,y=h/2+dy/k;
    g.save();g.translate(x,y);dot(g,"#08152e",0,0,15);ring(g,q.color,2,0,0,15);
    text(g,q.color,0,-1,q.id,16);g.rotate(Math.atan2(dy,dx));
    poly(g,q.color,17,-6,26,0,17,6);g.restore();
  }
  SV.RailArt={sky,escape,streets,mutation,guide,reduced};
})();
