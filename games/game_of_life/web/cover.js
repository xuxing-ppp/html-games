// Draw the river from a rabbit's eye level. Only the rabbit, firefly and
// drifting pollen use the second canvas. The landscape is painted once per size.
(function (root) {
  'use strict';
  const {ellipse,glow,flower,leaf,beetle}=Pond;
  const cover=document.getElementById('home');
  const valley=document.getElementById('valley'), foreground=document.getElementById('wildlife');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const tau=2*Math.PI;
  let active=false,started=0,frame,last=0,cleared=0;
  let w,h,portrait,u,bx,by,horizon,seed;
  function rand(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;}
  function gradient(g,y1,y2,...colors){
    const paint=g.createLinearGradient(0,y1,0,y2);
    colors.forEach((c,i)=>paint.addColorStop(i/(colors.length-1),c));
    return paint;
  }
  function shape(g,d,color){
    const form=new Path2D(d);g.fillStyle=color;g.fill(form);return form;
  }
  function line(g,d,color,weight){
    g.lineWidth=weight;g.strokeStyle=color;g.lineCap='round';g.stroke(new Path2D(d));
  }
  function sparkle(g,x,y,s,color){
    g.save();g.translate(x,y);g.scale(s,s);
    shape(g,'M0 -1Q.04 -.08 .75 0Q.05 .04 0 1Q-.05 .04 -.75 0Q-.05 -.08 0 -1',color);
    g.restore();
  }
  function tuft(g,x,y,size,dark){
    const palette=dark?['#155447','#1f6f4b','#357e43','#4d974a']:['#448c45','#65ac47','#83bf48','#b5d94d'];
    for(let j=0;j<5;j++){
      const a=-2.96+j*.43+rand()*.28;
      leaf(g,x,y,size*(.64+.37*rand()),a,palette[j%4]);
    }
  }
  function daisy(g,x,y,len,color,tilt=0){
    g.save();g.translate(x,y);g.rotate(tilt);g.scale(len,len);
    line(g,'M0 0Q-.13 -.56 0 -1','#488947',.046);
    leaf(g,-.049,-.18,.49,-2.42,'#64a546','#b9de73');
    leaf(g,-.049,-.35,.55,-.65,'#8ec13f','#d3e796');
    flower(g,0,-1,.32,color,'#e48823',x);
    ellipse(g,-.015,-1.04,.059,.043,'#ffd151');
    g.restore();
  }
  function pine(g,x,y,size,color){
    g.save();g.translate(x,y);g.scale(size,size);
    shape(g,'M0 -1Q.04 -.75 .153 -.57L.086 -.577L.22 -.30L.15 -.31L.293 0L-.27 0L-.14 -.31L-.21 -.31L-.081 -.58L-.15 -.55Q-.05 -.79 0 -1',color);
    g.restore();
  }
  function sky(g,sunX,sunY){
    g.fillStyle=gradient(g,0,horizon,'#64cdc6','#bce9cd','#fff5bb','#ffe59f');
    g.fillRect(0,0,w,h);
    glow(g,sunX,sunY,.97*u,'#fff8c3','#fff9c500');
    ellipse(g,sunX,sunY,.176*u,.176*u,'#fffce1');
    for(let j=0;j<9;j++){
      const x=w*rand(),y=horizon*(.17+rand()*.52),r=(.16+.39*rand())*u;
      g.save();g.translate(x,y);g.scale(r,r);g.globalAlpha=.32;
      shape(g,'M-1.3 0Q-1.15 -.08 -.61 -.075Q-.51 -.28 -.3 -.18Q-.04 -.58 .28 -.25Q.53 -.33 .64 -.09Q1.13 -.09 1.32 .01Q0 .11 -1.3 0','#fff9d8');
      g.restore();
    }
    for(let k=0;k<3;k++){
      const t=k===0?'#a0d8b2':k===1?'#71bc9f':'#49a18b';
      const height=x=>horizon-u*(.31-.106*k+.102*Math.sin(x/u*4.5+1.2*k)+.057*Math.cos(x/u*7.1+k*.56)+.012*Math.sin(19*x/u));
      g.fillStyle=t;g.beginPath();g.moveTo(-5,horizon+10);
      for(let x=-5;x<w+8;x+=4)g.lineTo(x,height(x));
      g.lineTo(w+8,horizon+10);g.fill();
      if(k===0)continue;
      for(let x=0;x<w;x+=3+rand()*6){
        const a=(.038+rand()*.149)*u;
        pine(g,x,height(x)+.023*u,a,t);
      }
    }
    // A low mist between the two banks.
    g.fillStyle=gradient(g,horizon-u*.24,horizon,'#ffefa100','#fff2b874');
    g.fillRect(0,horizon-u*.24,w,u*.24);
    for(let j=0;j<125;j++){
      const x=w*rand(),y=horizon-u*(.028+.07*rand()),r=(.017+rand()*.054)*u;
      ellipse(g,x,y,r,r*.76,'#409a75');
      ellipse(g,x-r*.18,y-r*.2,r*.77,r*.49,'#70b776');
    }
    g.fillStyle='#377c61';g.fillRect(0,horizon-u*.046,w,u*.056);
    for(let x=0;x<w;){
      const r=u*(.05+rand()*.11);ellipse(g,x,horizon-r*.2,r,r*.17,'#bfd575');x+=r;
    }
    g.fillStyle=gradient(g,horizon,h,'#7acaba','#4faeab','#10797b','#296f63');
    g.fillRect(0,horizon,w,h-horizon);
    glow(g,sunX,horizon,u*.68,'#fff4a5b2','#fff6be00');
    for(let i=0;i<320;i++){
      const x=rand()*w,y=horizon+(h-horizon)*rand();
      const bright=Math.abs(x-sunX)<u*.18*rand();
      ellipse(g,x,y,u*(.011+rand()*.085),(.002+rand()*.003)*u,bright?'#fffec4':rand()<.53?'#e9ffd54d':'#08757930');
    }
    // An island with a fox among the reeds.
    const x=bx-u*1.08,y=horizon+.024*u;
    ellipse(g,x,y,.36*u,u*.029,'#277d6d88');
    ellipse(g,x,y-.01*u,.32*u,u*.035,'#628942');
    ellipse(g,x,y-.026*u,.30*u,u*.031,'#acd151');
    for(let i=0;i<10;i++)tuft(g,x+u*(rand()-.46)*.51,y-u*.02,u*(.035+rand()*.08));
    g.save();g.translate(x,y-.024*u);g.scale(.096*u,.096*u);
    EcoView.animal(g,{kind:1,coat:0,id:8,size:1,stride:0,state:'idle',vx:0,vy:0},1,0,1);
    g.restore();
  }
  function tree(g){
    g.save();g.translate(w,horizon+.091*u);g.scale(u,u);
    const bark=gradient(g,-1.7,0,'#215949','#66503b','#815936');
    shape(g,'M.29 -2.1Q-.18 -1.1 -.86 -1.43Q-.70 -1.18 -.28 -1.14Q-.02 -1.00 -.21 -.66Q-.4 -.29 -.26 -.12L-.52 .014Q-.01 -.04 .45 .09L.58 -2Z',bark);
    line(g,'M-.135 -.04C-.52 -.54 .27 -.87 -.14 -1.15','#a87743',.04);
    line(g,'M-.027 -.05C-.23 -.53 .12 -.58 .055 -1.25','#574937',.018);
    for(let j=0;j<3;j++) {
      for(let k=0;k<9;k++){
        const x=-.76+k*.107,y=-1.434+.07*Math.sin(k*.75)-j*.1+rand()*.035;
        ellipse(g,x,y,.154,.133,['#448044','#70a443','#9cc455'][j]);
        if(k%2)leaf(g,x,y,.166,2.49,'#92bb4b');
      }
    }
    for(let i=0;i<20;i++){
      const x=rand()*.73-.53;
      tuft(g,x,rand()*.22,.094+rand()*.19,true);
    }
    g.restore();
  }
  // Hanging clusters frame the open sky, leaving the type on pale mist.
  function canopy(g,left){
    const size=left?u*.64:portrait?Math.min(w*.117,u*.49):u;
    g.save();g.translate(left?0:w,0);g.scale((left?1:-1)*size,size);
    const extent=left?.65:1.43;
    const layers=['#94c654','#579942','#347f48','#185945'];
    for(let i=0;i<4;i++){
      for(let x=-.2;x<extent-i*.154;x+=.106){
        const y=(left?.28:.55)*(1-x/extent)-i*.102+rand()*.12-.17;
        const r=.136+.13*rand();
        ellipse(g,x,y,r,r*(.78+rand()*.3),layers[i]);
        for(let n=0;n<5;n++){
          const a=rand()*3;
          ellipse(g,x+Math.cos(a)*r*.83,y+Math.sin(a)*r*.86,r*.39,r*.32,layers[i],a);
        }
      }
    }
    for(let i=0;i<4;i++){
      const x=.053+i*(left?.078:.21);
      const length=(left?.54:.91)*(1-x/extent)+.04+rand()*.11;
      const dir=left?1:-1;
      g.save();g.translate(x,0);
      line(g,'M0 0 Q-.06 .3 .08 '+length,'#2b6841',.008);
      for(let k=0;k<6;k++){
        const t=(k+1)/6,y=t*length;
        const x0=-.12*t*(1-t)+.08*t*t;
        leaf(g,x0,y,.08+rand()*.09,(k%2?2.6:.71)+dir*.21,k%2?'#448543':'#72ac43','#bad75f');
      }
      if(i%2===1)for(let m=0;m<3;m++){
        ellipse(g,.08+.03*Math.sin(m*2),length+.038+.026*Math.cos(m*2),.029,.036,'#f17641');
        ellipse(g,.085+.03*Math.sin(m*2),length+.024+.026*Math.cos(m*2),.01,.009,'#ffcd7e');
      }
      g.restore();
    }
    g.restore();
  }
  function garden(g){
    // A curved bank in the foreground below the habitat.
    const rise=x=>by+u*(.105-.26*Math.cos((x-bx)/u*1.24)-.22*(x-bx)/u+.04*Math.cos(x/u*3.1));
    const lip=x=>Math.min(rise(x),h-u*(.17+.09*Math.sin(x/u*2)));
    for(let j=0;j<3;j++){
      g.beginPath();g.moveTo(-3,h+2);
      for(let x=-3;x<=w+4;x+=3)g.lineTo(x,lip(x)+u*[.109,.052,0][j]);
      g.lineTo(w+4,h+2);g.closePath();
      g.fillStyle=j===0?'#156451':j===1?'#5f9743':gradient(g,by-u*.21,h,'#cfe954','#99c543','#66a642','#397339');
      g.fill();
    }
    for(let i=0;i<435;i++){
      const x=rand()*w,edge=lip(x),y=edge+rand()*(h-edge),r=(.001+rand()*.013)*u;
      ellipse(g,x,y,1.65*r,r*(.31+rand()*.29),rand()<.5?'#31783b47':'#f2f86c7d',rand()*.57-.28);
      if(i%9===0)tuft(g,x,y,.025*u+rand()*.049*u,false);
      if (i%19===0)flower(g,x,y,.025*u,'#fff9c7','#efa324',i);
    }
    for(let j=0;j<43;j++){
      const x=w-rand()*.68*u;
      tuft(g,x,by+(.036+rand()*.52)*u,(.19+.21*rand())*u,j<30);
    }
    for(let i=0;i<14;i++){
      const x=w-rand()*.29*u;
      daisy(g,x,by+u*(rand()*.28-.02),u*(.17+rand()*.36),['#f28266','#fff9e3','#ffdb48'][i%3],rand()*.68-.46);
    }
    // Low grasses and fern fronds drift into view along the bottom edge.
    for(let x=0;x<w;x+=rand()*u*.073+4){
      const edge=Math.max(0,1-Math.min(x,w-x)/u);
      const y=h+u*(.019+rand()*.036),size=u*(.109+rand()*.144+.445*edge);
      tuft(g,x,y,size,x/w<.23 || x/w>.81 || rand()<.41);
    }
    for(let i=0;i<26;i++){
      const x=rand()*w;
      const edge=1-Math.min(x,w-x)/(w/2);
      if(x<100 || Math.abs(x-bx)<u*.47)continue;
      daisy(g,x,h+u*.015,u*(.13+edge*.21)*(.84+rand()*.51),['#f57349','#ffe349','#fff2b0'][i%3],rand()-.56);
    }
    for(let i=0;i<cleared;i++){
      const x=bx+(i-(cleared-1)/2)*.101*u;
      const y=h-.008*u;
      daisy(g,x,y,u*(.135+.061*Math.sin(i*4)**2),'#ffcf39',.14*Math.cos(i*4));
    }
  }
  function rabbit(g,t){
    const wave=Math.sin(t*2.15),twitch=Math.sin(t*12)*Math.pow(Math.max(0,Math.cos(t*1.14)),10);
    const ivory='#fff9dc',fur='#fff2ce',shade='#e4b880',cocoa='#52342d';
    const coat=gradient(g,-.88,.06,'#fffdeb','#fff2ca','#edd39b');
    ellipse(g,.07,.012,.586,.102,'#3f6d354d');
    ellipse(g,.04,.004,.43,.074,'#4b56274d');
    // Soft tail, haunch and the two flattened toes.
    g.save();g.translate(.472,-.236-wave*.017);
    for(let j=0;j<8;j++)ellipse(g,.071*Math.cos(j*tau/8),.064*Math.sin(j*tau/8),.07,.07,j<4?'#f4d89f':ivory);
    ellipse(g,0,0,.129,.122,ivory);g.restore();
    ellipse(g,.13,-.312,.379,.35+wave*.012,coat,.2);
    ellipse(g,.202,-.242,.26,.254,'#f3d89e');
    ellipse(g,.151,-.224,.281,.206,'#ffecc8');
    ellipse(g,.326,-.248,.062,.028,'#fff7db',.32);
    ellipse(g,.241,-.273,.029,.02,'#fff8dc');
    ellipse(g,.201,-.035,.191,.074,ivory);
    ellipse(g,-.296,-.059,.119,.099,ivory,-.21);
    ellipse(g,-.134,-.06,.104,.116,ivory);
    for (const x of [-.34,-.166,.15]) {
      line(g,'M'+x+' .017q-.012 -.02 .007 -.043m.025 .043q-.012 -.02 .007 -.043',shade,.007);
    }
    g.save();
    g.translate(-.118,-.517+wave*.012);g.rotate(-.024+.017*Math.sin(t*1.51));
    // Long folded ears and their thin, backlit rims.
    for(let j=0;j<2;j++){
      g.save();g.translate(j?.183:-.19,-.209);
      g.rotate(j?.397+.03*wave+.099*twitch:-.214+.028*wave);
      if(!j)g.scale(.88,.94);
      shape(g,'M-.091 .118C-.224 -.19 -.16 -.813 -.013 -.833C.178 -.857 .223 -.222 .058 .132Z','#e4bc89');
      shape(g,'M-.094 .12C-.23 -.207 -.158 -.84 -.012 -.851C.17 -.865 .211 -.27 .063 .111Z',j?ivory:fur);
      shape(g,'M-.052 .004C-.14 -.231 -.102 -.751 -.006 -.755C.096 -.774 .117 -.234 .033 .017Z',gradient(g,-.71,0,'#ffb48a','#fd9786','#ffc59b'));
      shape(g,'M-.045 -.6Q-.007 -.846 .043 -.559Q-.016 -.706 -.045 -.6','#ffc598');
      g.restore();
    }
    ellipse(g,.001,.018,.43,.37,'#bb703660');
    const face='M-.432 -.031Q-.416 -.379 -.039 -.38Q.349 -.411 .431 -.079L.453 -.096L.435 -.033Q.508 -.01 .449 .081Q.442 .362 -.025 .368Q-.516 .368 -.455 .029L-.48 .004Z';
    shape(g,face,gradient(g,-.35,.336,'#fffce5','#fff4d6','#f8dfae'));
    shape(g,'M-.443 .072Q-.354 -.011 -.225 .081 Q-.161 .014 -.082 .036 Q.016 .018 .068 .112 Q.246 .002 .431 .07Q.388 .345 -.025 .356Q-.414 .349 -.443 .072',ivory);
    // Peach blush, tiny freckles and warm highlights in the eyes.
    for(let j=0;j<2;j++) {
      const x=j?.138:-.307,y=-.003,blush=x+(j?.093:-.046);
      ellipse(g,blush,.103,j?.106:.074,.052,'#ffaa85a8');
      for(let n=0;n<3;n++)ellipse(g,blush+(n-1)*.027,.095+.013*(n%2),.006,.006,'#e57b63');
      if(!reduced.matches&&t%4.7>4.54) {
        line(g,'M'+(x-.049)+' .009q.049 .034 .097 0',cocoa,.017);
      }else{
        ellipse(g,x,y,.054,.078,'#452e28');
        ellipse(g,x,y+.04,.036,.024,'#936239');
        ellipse(g,x-.018,y-.033,.021,.023,'#fff');
        ellipse(g,x+.021,y-.002,.009,.011,'#fff');
      }
      line(g,'M'+(x-.041)+' -.112q.03 -.023 .067 -.016','#dcab7b',.012);
    }
    shape(g,'M-.126 .065Q-.088 .039 -.047 .065Q-.057 .104 -.086 .105Q-.119 .096 -.126 .065','#be6654');
    line(g,'M-.087 .103Q-.089 .154 -.13 .13M-.087 .103Q-.065 .151 -.035 .123','#703e37',.012);
    for(let j=0;j<2;j++){
      const sign=j?1:-1;
      g.save();g.scale(sign,1);
      line(g,'M.333 .136Q.47 .086 .523 .098M.35 .161Q.445 .149 .518 .185','#9d755583',.006);
      g.restore();
    }
    // A folded leaf tucked below the near ear.
    leaf(g,.26,-.226,.269,-1.17,'#5e9d43','#cbdf78');
    leaf(g,.25,-.225,.254,-.389,'#8bb946','#ddec81');
    flower(g,.236,-.242,.089,'#ffb831','#dd7320',.4);
    ellipse(g,.232,-.253,.013,.011,'#fff9bd');
    g.restore();
  }
  function goldenBud(g,x,y,size,angle,open){
    g.save();g.translate(x,y);g.scale(size,size);g.rotate(angle);
    line(g,'M.02 0C.1 -.41 -.076 -.55 0 -1','#225f40',.056);
    leaf(g,.046,-.16,.64,-2.38,'#307941','#cde774');
    leaf(g,.05,-.19,.666,-.583,'#469842','#dbeb77');
    leaf(g,.017,-.466,.424,-2.438,'#86bf46','#d5f077');
    leaf(g,0,-.66,.328,-.64,'#448d43','#cded75');
    if(open) {
      flower(g,0,-.974,.415,'#ffb421','#b75822',.235);
      for(let j=0;j<5;j++){
        const a=tau*j/5+.235;
        ellipse(g,Math.sin(a)*.294,-.974-Math.cos(a)*.294,.113,.12,'#ffdd49',a);
      }
      ellipse(g,-.034,-1.01,.04,.032,'#fff5be');
    }else{
      ellipse(g,-.089,-.93,.135,.223,'#ea8021',-.52);
      ellipse(g,.1,-.929,.144,.231,'#f38a25',.56);
      ellipse(g,0,-.993,.128,.236,'#ffbe1f');
      ellipse(g,-.018,-1.089,.064,.091,'#ffe378',-.2);
    }
    g.restore();
  }
  function paint(g){
    seed=761;
    const sunX=portrait?w*.237:w*.589,sunY=portrait?h*.539:h*.228;
    sky(g,sunX,sunY);
    tree(g);
    garden(g);
    const mx=w*(portrait?.5:.25),my=h*(portrait?.251:.43);
    g.save();g.translate(mx,my);
    g.scale(w*(portrait?.99:.405),h*(portrait?.347:.596));
    const mist=g.createRadialGradient(0,0,0,0,0,1);
    mist.addColorStop(0,'#fff6cc');mist.addColorStop(.46,'#fff5caee');mist.addColorStop(.68,'#fff4c0bd');mist.addColorStop(1,'#fff7c000');
    ellipse(g,0,0,1,1,mist);g.restore();
    for (let j=0;j<3;j++){
      g.save();
      g.translate(sunX+u*(.123+.087*j),sunY-u*(.165+.056*Math.cos(j*2.5)));
      const s=u*(j===1?.062:.046);
      g.scale(s,s);g.rotate(j%2?.16:-.14);
      shape(g,'M-1 0Q-.29 -.11 0 .35Q.35 -.11 1 0Q.35 .07 0 .64Q-.5 .11 -1 0','#44765ca0');
      g.restore();
    }
    canopy(g,true);canopy(g,false);
    g.save();g.translate(bx,by);g.scale(u,u);
    // A loose flight trail between the river and the rabbit's nose.
    g.setLineDash([.013,.037]);
    line(g,'M-1.084 -.525C-.979 -.444 -1.111 -.246 -1.172 -.402C-1.206 -.535 -1.02 -.56 -.865 -.74','#ffffd9b0',.008);
    g.restore();
    for(let i=0;i<2900;i++){
      g.globalAlpha=.03+rand()*.07;
      g.fillStyle=rand()>.5?'#fff7bc':'#326536';
      g.fillRect(rand()*w,rand()*h,.72+rand()*1.6,.86+rand()*.9);
    }
    g.globalAlpha=1;
  }
  function animate(time) {
    if(!active||document.hidden)return;
    if(!reduced.matches)frame=requestAnimationFrame(animate);
    if(last&&time-last<40)return;
    last=time;
    const t=reduced.matches?0:(time-started)/1000;
    const g=foreground.getContext('2d');
    g.clearRect(0,0,w,h);g.save();g.translate(bx,by);g.scale(u,u);
    rabbit(g,t);
    const x=-.791+Math.sin(t*1.28)*.047,y=-.796+Math.sin(t*2.25)*.062;
    glow(g,x,y,.324,'#fff697cd','#fff7a400');
    g.save();g.translate(x,y);g.scale(-1,1);
    beetle(g,0,0,.133,t);
    g.restore();
    goldenBud(g,-.697,.134,.382,-.123+Math.sin(t*1.8)*.033,true);
    goldenBud(g,-.853,.115,.232,-.292+Math.sin(t*1.7)*.039,false);
    seed=761;
    tuft(g,-.695,.124,.166,true);
    tuft(g,.532,.128,.272,true);
    g.restore();
    for(let k=0;k<31;k++){
      const a=k*43.76,px=bx+u*(.928*Math.sin(a)-.475+Math.sin(.56*t+a)*.058);
      const py=by-u*(.53+.834*Math.cos(a*1.18)+Math.sin(t*.75+a)*.049);
      const r=u*(.002+.009*(.5+.5*Math.cos(a+t*1.84)));
      if(k%4)ellipse(g,px,py,r,r,'#fffddabf');
      else sparkle(g,px,py,r*2.29,'#ffffc8');
    }
  }
  function resize(){
    if(!active||!cover.clientWidth||!cover.clientHeight)return;
    w=cover.clientWidth;h=cover.clientHeight;
    portrait=w<=h;u=Math.min(w*(portrait?.455:.243),h*(portrait?.257:.418));
    bx=w*(portrait?.671:.767);by=h*(portrait?.885:.773);horizon=h*(portrait?.68:.569);
    const d=Math.min(2,devicePixelRatio,Math.sqrt(4400000/(w*h)));
    for(const canvas of [valley,foreground]){
      canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
      canvas.getContext('2d').setTransform(d,0,0,d,0,0);
    }
    paint(valley.getContext('2d'));
    cancelAnimationFrame(frame);last=0;animate(performance.now());
  }
  function stop(){
    active=false;cancelAnimationFrame(frame);
    valley.width=foreground.width=1;
  }
  function start(progress){
    active=true;cleared=progress;started=performance.now();resize();
  }
  const icon=document.getElementById('title-flower').getContext('2d');
  goldenBud(icon,74,131,83,-.057,true);
  new ResizeObserver(()=>{if(w!==cover.clientWidth||h!==cover.clientHeight)resize();}).observe(cover);
  reduced.addEventListener('change',resize);
  document.addEventListener('visibilitychange',()=>{
    cancelAnimationFrame(frame);last=0;
    if(active&&!document.hidden)animate(performance.now());
  });
  root.LifeCover={stop,start};
})(globalThis);
