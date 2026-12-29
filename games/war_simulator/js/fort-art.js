// Cut stone, stained timber and enamel roofs, drawn at tabletop scale.
(function(){
  const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const rect=(c,col,...box)=>{c.fillStyle=col;c.fillRect(...box);};
  function oval(c,col,x,y,w,h){
    c.fillStyle=col;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill();
  }
  function shape(c,col,...p){
    c.beginPath();c.moveTo(p[0],p[1]);
    for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
    c.closePath();c.fillStyle=col;c.fill();
  }
  function ground(c,river,groves,tree,rand){
    // Painted into the existing landscape cache, never sampled by battle physics.
    for(const bank of [-1,1]){
      for(let i=0;i<38;i++){
        const x=-390+i*30;
        oval(c,'#b9ab6464',x,bank*(43+5*rand()),40,26);
        oval(c,'#e0c479',x,bank*25,42,32);
      }
    }
    for(let i=0;i<250;i++)oval(c,i%3?'#ae774433':'#ffe8a978',-397+1095*rand(),rand()*106-53,rand()*9+1,1+rand()*2.5);
    for(const f of groves){
      rect(c,'#59773861',f.x,f.y,f.w,f.h);
      for(let y=f.y+25;y<f.y+f.h+7;y+=30)for(let x=f.x+13;x<f.x+f.w;x+=31)
        tree(x+rand()*9,y+rand()*9,.78+rand()*.55);
    }
    const {x,y,w,h}=river;
    rect(c,'#607443',x-10,y,w+20,h);
    rect(c,'#e2c183',x-6,y,w+12,h);
    rect(c,'#70dac9',x,y,w,h);
    rect(c,'#37a9be',x+6,y,w-12,h);
    for(let i=0;i<70;i++)oval(c,'#2581ab44',x+24+rand()*54,y+rand()*h,10+rand()*12,24+rand()*50);
    for(let i=0;i<108;i++){
      const px=x+(i%2?w:0)+rand()*10-5,py=y+rand()*h;
      oval(c,'#50545299',px+1,py+2,7,5);
      oval(c,i%3?'#dfca97':'#f4e2b6',px,py,7,4);
      if(i%5===0)shape(c,'#488050',px-5,py,px-9,py-16,px,py-5,px+2,py-13,px+4,py);
    }
  }
  function health(c,x,y,w,fraction){
    rect(c,'#3e3042',x-2,y-2,w+4,9);
    rect(c,fraction<.32?'#ff8251':'#8ee9fd',x,y,w*fraction,5);
  }
  function crossing(c,b,hp){
    c.save();c.translate(b.x,b.y);
    const {w,h}=b;
    if(hp)rect(c,'#3a363892',4,10,w,h);
    for(let n=0;n<10;n++){
      const x=n*w/10;
      if(!hp&&n>0&&n<9)continue;
      rect(c,'#734532',x,0,w/10+1,h);
      rect(c,n%3?'#c17a40':'#d78d4a',x+1,1,w/10-2,h-4);
      rect(c,'#edba67',x+2,1,2,h-5);
      rect(c,'#a95f31',x+7,25+n%3*31,1.8,29);
      if(hp<b.max/2&&n%2)shape(c,'#633a30',x+6,77,x+3,98,x+8,92,x+4,114,x+10,86,x+6,93);
    }
    for(const y of [2,h-7]){
      if(hp){rect(c,'#613531',-4,y,w+8,9);rect(c,'#ffe291',-3,y,w+6,4);}
      for(const x of [0,w/2,w]){
        if(!hp&&x===w/2)continue;
        rect(c,'#623c33',x-6,y-8,12,22);rect(c,'#bd783e',x-4,y-7,6,19);
        oval(c,'#673a30',x,y-9,7,5);oval(c,'#f9ce77',x,y-10,6,3.5);
      }
    }
    if(hp&&hp<b.max)health(c,20,-24,w-40,hp/b.max);
    c.restore();
  }
  function banner(c,x,y){
    rect(c,'#59393c',x-2,y-45,4,47);
    shape(c,'#15468e',x+2,y-44,x+44,y-39,x+32,y-28,x+40,y-18,x+2,y-22);
    shape(c,'#3786dd',x+2,y-44,x+43,y-39,x+32,y-30,x+2,y-34);
    shape(c,'#ffed9e',x+10,y-33,x+18,y-40,x+26,y-32,x+18,y-25);
    oval(c,'#ffdf73',x,y-46,4,4);
  }
  function turret(c,x,y,s){
    c.save();c.translate(x,y);c.scale(s,s);
    oval(c,'#3d3946',0,4,31,13);
    rect(c,'#575974',-30,-52,60,56);
    oval(c,'#898b9d',0,0,29,11);
    rect(c,'#b9b8ab',-29,-53,58,54);
    rect(c,'#e6d9b1',-25,-48,24,52);
    rect(c,'#84869a',14,-51,15,54);
    for(let i=0;i<3;i++)rect(c,'#756b734d',-29,-40+i*14,58,2);
    rect(c,'#483949',-8,-31,9,20);rect(c,'#483949',15,-32,7,17);
    oval(c,'#343652',0,-49,36,14);
    shape(c,'#2f5193',-36,-51,0,-105,36,-51,17,-40,-21,-42);
    shape(c,'#267bd0',-33,-52,0,-105,4,-44,-18,-44);
    shape(c,'#65bdf4',-32,-52,0,-105,-13,-49);
    shape(c,'#25396e',3,-100,35,-52,19,-44);
    oval(c,'#ffcf67',0,-104,4,4);
    c.restore();
  }
  function masonry(c,b){
    const {w,h}=b;
    rect(c,'#30323d49',7,6,w+6,h+8);
    rect(c,'#433f50',-2,-1,w+4,h+2);
    rect(c,'#888799',1,0,w-2,h);
    rect(c,'#b1adac',4,0,w-13,h);
    for(let y=1;y<h;y+=15){
      const mid=y%2?22:34;
      rect(c,'#d3c9b6',4,y,mid,Math.min(h-y,13));
      rect(c,'#bebcb4',mid+2,y,w-mid-6,Math.min(h-y,13));
      rect(c,'#f6e1b8',4,y,mid-2,2);
    }
    for(const x of [0,w-13])for(let y=2;y<h-6;y+=24){
      rect(c,'#584f60',x-1,y,15,18);
      rect(c,'#f9eac7',x,y-4,13,14);
      rect(c,'#c3b39f',x+1,y-1,11,10);
    }
  }
  function building(c,b,hp,replay){
    const {w,h,kind}=b;
    c.save();c.translate(b.x,b.y);
    if(!hp){
      oval(c,'#49383554',w/2,h/2,w*.72,h*.54);
      for(let i=0;i<16;i++){
        const x=(i*41)%w,y=(i*59)%h;
        shape(c,'#524650',x-8,y,x+4,y-8,x+12,y+3,x-2,y+8);
        shape(c,i%2?'#b0a397':'#818191',x-8,y-3,x+4,y-9,x+10,y,x+2,y+4);
      }
      c.restore();return;
    }
    if(kind==='wall')masonry(c,b);
    if(kind==='gate'){
      rect(c,'#432c35',0,-1,w,h+2);
      for(let i=0;i<10;i++){
        rect(c,'#99502e',4,2+i*16,w-8,13);rect(c,'#e69345',4,2+i*16,w-12,4);
      }
      for(const x of [9,w-18]){
        rect(c,'#4e4659',x,0,9,h);rect(c,'#977f69',x,0,2,h);
        for(let i=0;i<8;i++)oval(c,'#ffca65',x+5,i*20+8,2.6,2.6);
      }
      shape(c,'#503547',0,79,33,51,66,79,33,110);
      shape(c,'#f2bc5b',4,79,33,55,62,79,33,105);
      shape(c,'#2e66ac',11,79,33,61,55,79,33,99);
      shape(c,'#fff3b1',20,73,29,78,33,69,37,78,46,73,42,88,24,88);
    }
    if(kind==='tower'){
      oval(c,'#30283d55',w/2+4,h-6,55,19);
      turret(c,w/2,h-8,1.04);banner(c,w/2,h-119);
    }
    if(kind==='keep'){
      masonry(c,b);
      rect(c,'#58546c',5,3,w-10,h-9);
      rect(c,'#cac1b3',12,8,w-24,h-24);
      turret(c,26,50,.86);turret(c,w-26,50,.86);
      turret(c,w/2,91,1.36);banner(c,w/2,-54);
      rect(c,'#594252',45,105,w-90,57);oval(c,'#594252',w/2,107,24,16);
      rect(c,'#8a4632',49,110,w-98,51);
      for(let x=51;x<90;x+=7)rect(c,'#c07840',x,108,4,50);
      rect(c,'#503546',48,125,w-96,7);
      turret(c,19,149,.84);turret(c,w-19,149,.84);
    }
    if(hp<b.max*.5){
      shape(c,'#382d42bd',w*.35,0,w*.6,h*.33,w*.42,h*.32,w*.64,h*.72,w*.28,h*.24,w*.5,h*.27);
    }
    if(!replay&&b.flash>0)rect(c,'#fff6c983',0,0,w,h);
    if(hp<b.max||kind==='keep')health(c,3,h+8,w-6,hp/b.max);
    c.restore();
  }
  function fire(c,f,age){
    rect(c,'#4f342c99',f.x,f.y,f.w,f.h);
    if(age>7)return;
    for(let i=0;i<25;i++){
      const x=f.x+(i*67)%f.w,y=f.y+12+(i*37)%(f.h-9);
      const h=22+10*Math.sin((reduced?.matches?0:age*9)+i*1.8);
      shape(c,'#ed5529d9',x-11,y,x-10,y-18,x-4,y-14,x+2,y-h-9,x+11,y-5,x+4,y+3);
      shape(c,'#ffcc43',x-7,y,x-3,y-h*.56,x+1,y-5,x+6,y-h*.5,x+6,y,x,y+3);
      oval(c,'#fff2ad',x+2,y-h-14,1.6,2.7);
    }
  }
  function draw(c,walls,river,b,stones,time,view){
    const t=reduced?.matches?0:time;
    for(let i=0;i<47;i++){
      const x=river.x+9+(i*37)%74,y=river.y+(i*43+t*31)%river.h;
      oval(c,'#d5fbe5ad',x,y,4+i%5,1.45);
    }
    crossing(c,b,view?.bridge??b.hp);
    for(const towers of [false,true])walls.forEach((wall,i)=>{
      if((wall.kind==='tower')===towers)building(c,wall,view?.hp[i]??wall.hp,!!view);
    });
    for(const s of stones){
      c.save();c.translate(s.x,s.y);
      if(s.age<1){
        rect(c,'#e43a304f',-475,-26,475,52);
        for(let i=-425;i<0;i+=55)shape(c,'#fff0aa',i,0,i+10,-8,i+10,8);
      }
      oval(c,'#30334370',1,14,27,12);
      c.rotate(reduced?.matches?0:-Math.max(0,s.age-1)*10);
      oval(c,'#3a3242',0,0,22,22);oval(c,'#66667a',0,-2,20,18);
      shape(c,'#b8b4a8',-18,-7,-7,-19,10,-16,4,-7,-5,-5,-12,3);
      shape(c,'#898995',-15,9,0,0,12,-4,16,5,3,12);
      c.restore();
    }
  }
  W.FortArt={ground,draw,fire};
})();
