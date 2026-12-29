// One cached, seeded tabletop. Decoration never consumes the battle's random stream.
(function(){
  let cached, map, siege;
  function paint(canvas,id,zoom,city=false){
    const {x:w,y:h}=W.Terrain.bounds(id),c=canvas.getContext('2d');
    let seed=81281;
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    function oval(x,y,a,b,color){
      c.fillStyle=color;c.beginPath();c.ellipse(x,y,a,b,0,0,Math.PI*2);c.fill();
    }
    function path(color,...pts){
      c.fillStyle=color;c.beginPath();c.moveTo(pts[0],pts[1]);for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);c.closePath();c.fill();
    }
    function pennant(x,y,col,side){
      c.save();c.translate(x,y);c.scale(side,1);
      oval(3,0,14,5,'#3b523562');
      c.fillStyle='#584134';c.fillRect(-3,-61,6,63);c.fillStyle='#c8904e';c.fillRect(-2,-61,2,61);
      path('#5b3636',1,-58,46,-55,37,-43,44,-30,1,-33);
      path(col,1,-57,44,-54,35,-44,42,-32,1,-34);
      path('#fff0b2',6,-57,10,-56,10,-34,6,-34);path('#fff0b2',15,-45,22,-52,29,-45,22,-38);
      oval(0,-63,5,5,'#965a2d');oval(0,-64,4,4,'#ffe382');c.restore();
    }
    function tree(x,y,s){
      c.save();c.translate(x,y);c.scale(s,s);
      oval(3,4,18,7,'#143b2b44');
      c.fillStyle='#70482e';c.fillRect(-3,-12,6,17);
      for(let i=0;i<3;i++){
        const y=-4-i*9,r=16-i*3;
        path('#285b48',-r,y,1,y-22,r,y,2,y+4);
        path(i===2?'#8fbd5a':'#579558',-r,y,1,y-22,1,y+2);
        path('#347757',1,y-22,r-2,y-2,1,y+2);
      }
      c.restore();
    }
    function shape(s){
      c.save();c.translate(s.x,s.y);
      const {w,h}=s;
      c.beginPath();c.rect(0,0,w,h);c.clip();
      if(s.type==='forest'){
        c.fillStyle='#51834d';c.fillRect(0,0,w,h);
        for(let y=18;y<h+20;y+=34)for(let x=8;x<w;x+=36)tree(x+rand()*16,y+rand()*8,.66+rand()*.48);
      }else if(s.type==='water'){
        c.fillStyle='#dfd58a';c.fillRect(0,0,w,h);
        c.fillStyle='#51aec1';c.fillRect(4,4,w-8,h-8);c.fillStyle='#43a4be';c.fillRect(13,13,w-26,h-26);
        for(let i=0;i<130;i++)oval(rand()*w,rand()*h,rand()*15+3,1.6,i%2?'#b7ffec75':'#13739c36');
        for(let i=0;i<9;i++)oval(rand()*(w-15)+7,rand()*(h-15)+7,6,4,'#619551');
      }else{
        c.fillStyle='#524c50';c.fillRect(0,0,w,h);
        for(let row=0;row<h;row+=45)for(let col=0;col<w;col+=55){
          c.save();c.translate(col,row);
          path('#717278',0,6,40,0,53,7,56,42,7,45,0,39);
          path('#969897',0,5,39,0,48,12,41,30,8,33,1,24);
          path('#c5c5ae',1,6,40,0,48,10,17,15,8,29);
          if(rand()>.55)path('#818678',5,0,38,0,25,6,15,5);
          c.restore();
        }
      }
      c.restore();
      c.save();c.strokeStyle=s.type==='rock'?'#554b41':'#fff3bd88';c.lineWidth=2;
      if(s.type!=='rock')c.setLineDash([6,6]);
      c.strokeRect(s.x,s.y,s.w,s.h);c.restore();
    }
    c.save();c.translate(canvas.width/2,canvas.height/2);c.scale(zoom,zoom);
    c.lineJoin='round';
    for(const [dy,color,width] of [[16,'#3123337a',14],[12,'#60402d',10],[5,'#bc7541',12],[0,'#ffe09d',10]]){
      c.save();c.translate(0,dy);W.Terrain.trace(c,id);c.lineWidth=width;c.strokeStyle=color;c.stroke();c.restore();
    }
    c.save();W.Terrain.trace(c,id);c.clip();
    const g=c.createLinearGradient(0,-h,0,h);
    const colors={meadow:['#75a65a','#aed36a','#77ae51'],pass:['#be9355','#e9cb81','#cda460'],
      woodland:['#568e56','#9abe63','#6f9946'],wetlands:['#649f73','#9bcb77','#66aa6a'],crossings:['#518954','#9aca68','#6c9e56']};
    colors[id].forEach((col,i)=>g.addColorStop(i/2,col));c.fillStyle=g;c.fillRect(-w,-h,w*2,h*2);
    for(let i=0;i<380;i++){
      const x=rand()*w*2-w,y=rand()*h*2-h;
      oval(x,y,20+rand()*80,6+rand()*20,i%2?'#305f380d':'#fff4bd11');
    }
    for(let i=0;i<2100;i++){
      const x=rand()*w*2-w,y=rand()*h*2-h;
      if(i<1600)oval(x,y,1+rand()*5,1.35,i%2?'#4363332e':'#f8ffb54f');
      else{
        const size=3+rand()*5;
        path('#436b3654',x-6,y-size,x,y-2,x+2,y-size-2,x+3,y-3,x+8,y-size,x+4,y+1,x-4,y+1);
        if(i%5===0){oval(x-3,y-6,2.5,2.3,'#fff1c8');oval(x+5,y-4,2,2,'#ffe16d');}
      }
    }
    if(city)W.Siege.ground(c,tree,rand);
    else {
      // Lighter circular arena markings help judge distances while zoomed in.
      for(const radius of [74,84,190]){
        c.beginPath();c.arc(0,0,radius,0,Math.PI*2);c.lineWidth=radius===84?4:2;c.strokeStyle='#fffbe347';c.stroke();
      }
      for(const i of [-1,1])for(const j of [-1,1]){
        c.save();c.scale(i,j);path('#fff9da55',10,0,44,0,0,12,0,46,12,5,5,4);c.restore();
      }
    }
    c.lineWidth=12;c.strokeStyle='#223e353a';W.Terrain.trace(c,id);c.stroke();
    c.lineWidth=2.6;c.strokeStyle='#fff8b38a';W.Terrain.trace(c,id);c.stroke();
    for(const s of W.Terrain.maps[id].shapes)shape(s);
    for(const side of [-1,1])for(const y of [-h*.68,h*.8]){
      let x=side*(w-31);
      while(Math.abs(x)>60&&!W.Terrain.contains({x,y:y-32},43,id))x-=side*20;
      pennant(x,y,side<0?'#ed4d37':'#3687e8',-side);
    }
    c.restore();c.restore();
  }
  function draw(c){
    if(map!==W.Terrain.current||siege!==W.Siege?.active){
      siege=W.Siege?.active;
      map=W.Terrain.current;
      const {x,y}=W.Terrain.bounds();
      cached=document.createElement('canvas');cached.width=(x+32)*3;cached.height=(y+32)*3;
      paint(cached,map,1.5,siege);
    }
    const w=cached.width/3,h=cached.height/3;
    c.drawImage(cached,-w,-h,w*2,h*2);
  }
  W.Landscape={paint,draw};
})();
