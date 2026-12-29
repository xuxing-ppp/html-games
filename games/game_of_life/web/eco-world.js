/* A deterministic, fixed-step food web. All time, including plant dispersal,
   lineage records and the random stream, belongs to the saved world. */
(function (root) {
  'use strict';
  const W=52, H=32, N=W*H, FPS=8, DAY=24*FPS;
  const MAX=150, HISTORY=320, ARCHIVE=600, LOG=36;
  const RABBIT_LIMIT=98;
  const LAND=0, WATER=1, ROCK=2, TREES=3;
  const seasons=['春','夏','秋','冬'];
  const grounds=['草甸','湖水','石坡','林地'];
  const kinds=['野兔','狐狸'];
  const coats=[
    [['奶油','#fff2d0'],['蜜糖','#eab17b'],['银灰','#bfcad3'],['可可','#a97056'],['桃花','#ffc8ba'],['乌梅','#646078']],
    [['赤焰','#ed7637'],['金穗','#f5ae4c'],['雪松','#fff0d8'],['烟灰','#879097'],['栗子','#b4553c'],['墨夜','#545066']]
  ];
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  const index=(x,y)=>Math.floor(x)+Math.floor(y)*W;
  const inside=(x,y)=>x>=0 && x<W && y>=0 && y<H;
  const random=w=>(w.seed=(Math.imul(1664525,w.seed)+1013904223)>>>0)/4294967296;
  const distance=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2;
  const walk=(w,i)=>w.terrain[i]===LAND || w.terrain[i]===TREES;
  const named=a=>'杏枣栗梨茶桑椰橘梅蜜星豆雪月云枫麦泉桃岚松'[a.id%21]+
    '团霜芽果饼铃卷糖酥朵苗球米叶星尾桃露梨葵丸'[Math.floor(a.id/21+a.id*8)%21];
  function climate(w) {
    const day=w.tick/DAY;
    const t=(day+.34)%1, season=Math.floor(day/6)%4;
    const sun=clamp(Math.sin((t-.19)*Math.PI*1.5),0,1);
    const temp=w.temperature + [0,6,-1,-9][season] + (sun-.6)*5;
    const rain=w.rainfall===100 || ((w.tick%DAY)>DAY*(1-w.rainfall*.0032) && w.rainfall>0);
    return {day,season,t,sun,temp,rain};
  }
  function record(w,text,id=0) {
    w.log.unshift({tick:w.tick,text,id});
    if (w.log.length>LOG) w.log.length=LOG;
  }
  function genome(w,kind,p,q) {
    let coat=Math.floor(random(w)*4), mutant=false;
    if (p) {
      coat=random(w)<.5?p.coat:q.coat;
      if (random(w)<.085) {
        coat=(coat+1+Math.floor(random(w)*5))%6;
        mutant=coat!==p.coat && coat!==q.coat;
      }
    }
    function inherit(k,base,min,max) {
      const center=p?(p[k]+q[k])/2:base;
      const spread=p?(random(w)<.12?.26:.075):.22;
      return clamp(center+(random(w)-.5)*(max-min)*spread*2,min,max);
    }
    return {coat,mutant, size:inherit('size',1,.72,1.38),
      speed:inherit('speed',kind?3.42:2.77,kind?2.55:2.1,kind?4.45:3.8),
      life:inherit('life',kind?16:10,kind?10:6,kind?23:16),
      comfort:inherit('comfort',19,3,35)};
  }
  function spawn(w,kind,x,y,p=null,q=null) {
    if (!inside(x,y)||!walk(w,index(x,y))||w.animals.length>=MAX) return null;
    const id=w.next++, direction=random(w)*Math.PI*2;
    const a={id,kind,x,y, vx:0,vy:0, dx:Math.cos(direction),dy:Math.sin(direction),
      face:random(w)<.5?-1:1, state:'wander', target:0, stride:0,
      born:w.tick-(p?0:Math.floor(DAY*(1.5+random(w)*2.5))),
      energy:p?70:60+random(w)*38, rest:0,
      fertile:w.tick+Math.floor(DAY*(p?1.35:random(w)*.95)), parent:p?.id||0,mate:q?.id||0,
      family:p?.family||id, generation:p?p.generation+1:1, young:0, meals:0,
      ...genome(w,kind,p,q)};
    w.animals.push(a);
    if (p) {
      p.young++;q.young++;
      a.face=p.face;
      record(w,named({id:a.family})+'家第 '+a.generation+' 代添了'+(a.mutant?'新毛色的':'')+'小'+(kind?'狐狸':'兔')+'「'+named(a)+'」',id);
      const plot=w.plot;
      if(plot?.guest && !plot.child && (plot.guest===p.id || plot.guest===q.id)) {
        plot.child=id;
        record(w,'最先来「'+plot.source+'」吃草的'+named({id:plot.guest})+'有了小兔「'+named(a)+'」。',id);
      }
    }
    return a;
  }
  function create(blank=false,seed=271953) {
    const w={format:'life-habitat',version:1,seed:seed>>>0,tick:0,next:1,
      temperature:21,rainfall:52,
      terrain:Array(N).fill(LAND),grass:Array(N).fill(0),moisture:Array(N).fill(.64),
      animals:[],dead:[],history:[],log:[],events:[],births:0};
    if (!blank) {
      for (let i=0;i<N;i++) {
        const x=i%W+.5,y=Math.floor(i/W)+.5;
        const hill=.22*Math.sin(x*1.3+y*.4)+.13*Math.cos(y*2.2);
        const circle=(u,v,rx,ry)=>(x-u)**2/(rx*rx)+(y-v)**2/(ry*ry)<1+hill;
        if (circle(36,10,6,4.2)||circle(40,13,4,3.4)||circle(9,24,4.3,3.8)||circle(11,25,4.8,2.5)) w.terrain[i]=WATER;
        else if (circle(7,8,3.5,2.3)||circle(13,6,2.7,2.8)||circle(42,23,4,2.6)||
          circle(25,27,4.5,1.3)||circle(24,8,2,1.5)||circle(5,16,1.6,2.6)||
          circle(49,7,1.6,1.4)||((x<2||y<2||x>W-2||y>H-1.5) && random(w)<.34)) w.terrain[i]=TREES;
        else if (circle(17,15,1.6,1.1)||circle(28,22,1.9,1.1)||circle(46,16,1.4,1.1)||random(w)<.016) w.terrain[i]=ROCK;
        if (walk(w,i) && random(w)<.31+.14*Math.sin(x*.57+y*.68)) w.grass[i]=.3+random(w)*.7;
      }
      for (const [x,y] of [[21,14],[25,17],[23,16],[29,13],[14,20],[36,21]]) spawn(w,0,x,y);
      for (let i=0;i<55;i++) spawn(w,0,3+random(w)*(W-6),4+random(w)*(H-8));
      for (const [x,y] of [[17,7],[38,19],[23,21],[32,24],[8,16],[26,11]]) spawn(w,1,x,y);
      w.animals.filter(a=>a.kind).slice(0,2).forEach(a=>{a.energy=47;});
      record(w,'清晨，第一批居民在河湾安了家。');
    }
    sample(w);
    return w;
  }
  function sample(w) {
    const rabbits=w.animals.reduce((n,a)=>n+Number(!a.kind),0);
    const grass=w.grass.reduce((n,g)=>n+Number(g>.1),0);
    const point=[w.tick,grass,rabbits,w.animals.length-rabbits];
    if (Math.floor(w.history.at(-1)?.[0]*4/DAY)===Math.floor(w.tick*4/DAY)) w.history.pop();
    w.history.push(point);
    if (w.history.length>HISTORY) w.history.shift();
    return point;
  }

  // Only 1/8 of the grass is visited on each tick. Every patch sees a full
  // second's sunlight, water balance and seed production before it is revisited.
  function grow(w,c) {
    for (let i=w.tick%FPS;i<N;i+=FPS) {
      if (!walk(w,i)) continue;
      const forest=w.terrain[i]===TREES;
      const wet=i%W>0 && w.terrain[i-1]===WATER || i%W<W-1 && w.terrain[i+1]===WATER ||
          w.terrain[i+W]===WATER || w.terrain[i-W]===WATER;
      const target=clamp(w.rainfall/87 + (forest?.12:0)+(wet?.48:0)-(c.temp-21)*.012,0,1);
      w.moisture[i]=clamp(w.moisture[i]*.956+target*.044+(c.rain?.012:0),0,1);
      const g=w.grass[i];
      if (!g) continue;
      const heat=clamp(1-Math.abs(c.temp-20)/25,0,1);
      const life=heat*Math.min(1,w.moisture[i]*1.85);
      const rate=.072*c.sun*life*(forest?.65:1)-.003-.019*Math.max(0,.6-life);
      w.grass[i]=clamp(g+rate,0,1);
      if (g>.58 && random(w)<.073*c.sun*life) {
        const x=i%W+Math.floor(random(w)*5)-2, y=Math.floor(i/W)+Math.floor(random(w)*5)-2;
        const j=index(x,y);
        if (inside(x,y)&&walk(w,j)&&!w.grass[j]) w.grass[j]=.16;
      }
    }
  }

  function nearest(w,a,kind,reach,adult=false) {
    let found=null, best=reach*reach;
    for (const b of w.animals) {
      if (b===a || b.kind!==kind || b.energy<=0) continue;
      if (adult && (b.energy<55 || w.tick<b.fertile || w.tick-b.born<DAY)) continue;
      const d=distance(a,b);
      if (d<best) {found=b;best=d;}
    }
    return found;
  }
  function food(w,a) {
    let min=52,chosen=-1;
    for(let y=Math.max(0,Math.floor(a.y)-7);y<=Math.min(H-1,Math.floor(a.y)+7);y++) {
      for(let x=Math.max(0,Math.floor(a.x)-7);x<=Math.min(W-1,Math.floor(a.x)+7);x++) {
        const i=index(x,y),g=w.grass[i];
        if (g<.27) continue;
        const score=(a.x-x-.5)**2+(a.y-y-.5)**2-g*2.8;
        if(score<min){chosen=i;min=score;}
      }
    }
    return chosen;
  }
  function aim(a,x,y,state) {
    const d=Math.hypot(x,y)||1;
    a.dx=x/d; a.dy=y/d; a.state=state;
  }
  function wander(w,a,c) {
    if (random(w)<.17 && a.energy>50) {
      a.state=c.sun<.2?'sleep':'idle';a.rest=7+Math.floor(random(w)*17);
    } else if (a.state!=='wander' || random(w)<.21) {
      const dir=random(w)*Math.PI*2;
      aim(a,Math.cos(dir),Math.sin(dir),'wander');
    }
  }
  function choose(w,a,c) {
    if (!a.kind) {
      const fox=nearest(w,a,1,4.65);
      if (fox && fox.state==='hunt') {
        a.rest=0;aim(a,a.x-fox.x,a.y-fox.y,'flee');
        return;
      }
    }
    if (a.rest>0) return;
    if (a.state==='court' && a.energy>60 && w.tick>=a.fertile && random(w)>.08) {
      const mate=w.animals.find(b=>b.id===a.target && b.energy>54 && w.tick>=b.fertile);
      if(mate) {
        aim(a,mate.x-a.x,mate.y-a.y,'court');return;
      }
    }
    if (!a.kind && a.energy<81) {
      const i=food(w,a);
      if (i>=0) {
        const dx=i%W+.5-a.x,dy=Math.floor(i/W)+.5-a.y;
        if (dx*dx+dy*dy<.57) {
          const bite=Math.min(w.grass[i],.65);
          w.grass[i]-=bite;
          a.energy=clamp(a.energy+37*bite,0,100);
          a.meals++;a.rest=10; a.state='eat';
          // Track visits to the ground the pattern actually reached, even
          // after its last generation. Never alter the animals' choices.
          const plot=w.plot;
          if(plot?.tiles.includes(i)) {
            plot.meals++;
            if(!plot.guest) {
              plot.guest=a.id;plot.first=w.tick;
              record(w,named(a)+'第一个在你移栽的「'+plot.source+'」吃到了草。',a.id);
            }
          }
        } else aim(a,dx,dy,'forage');
        return;
      }
    }
    if (a.kind && a.energy<51) {
      const prey=nearest(w,a,0,12);
      if (prey) {
        a.target=prey.id;
        aim(a,prey.x-a.x,prey.y-a.y,'hunt');
        return;
      }
    }
    wander(w,a,c);
  }
  function move(w,a,c) {
    if (a.rest>0) a.rest--;
    if (a.state==='hunt' || (w.tick+a.id)%4===0) choose(w,a,c);
    if (a.state==='hunt') {
      const target=w.animals.find(b=>b.id===a.target);
      if (target && target.energy>0 && distance(a,target)<.69) {
        target.energy=0; target.cause='捕食';
        a.energy=Math.min(100,a.energy+59);a.meals++;a.rest=24;a.state='eat';
        record(w,named(a)+' 捕到了 '+named(target),a.id);
      }
    }
    const pace=a.rest>0?0:a.state==='hunt'||a.state==='flee'?1:a.state==='forage'||a.state==='court'?.58:.29;
    const young=clamp((w.tick-a.born)/DAY,.48,1);
    const speed=a.speed*pace*young*(w.terrain[index(a.x,a.y)]===TREES?.74:1);
    a.vx+=(speed*a.dx-a.vx)*.44;a.vy+=(speed*a.dy-a.vy)*.44;
    const x=a.x+a.vx/FPS, y=a.y+a.vy/FPS;
    const passX=inside(x,a.y)&&walk(w,index(x,a.y));
    if (passX) a.x=x;
    else {a.vx=-a.vx;a.dx=-a.dx;}
    const passY=inside(a.x,y)&&walk(w,index(a.x,y));
    if (passY) a.y=y;
    else {a.vy=-a.vy;a.dy=-a.dy;}
    if (!passX || !passY) {
      // Skirt a shore even when food is directly on its opposite bank.
      if (!passX && Math.abs(a.dy)<.44) a.dy=a.id%2?1:-1;
      if (!passY && Math.abs(a.dx)<.44) a.dx=a.id%2?1:-1;
    }
    if (Math.abs(a.vx)>.08) a.face=Math.sign(a.vx);
    a.stride=(a.stride+Math.hypot(a.vx,a.vy)/FPS)%100;
    const thermal=Math.max(0, Math.abs(c.temp-a.comfort)-9);
    a.energy-=((a.kind?.64:1.24)+pace*.31*a.speed/3+thermal*.095)*(.52+.48*a.size)/FPS;
  }

  // Gently separate neighbours. A hunting fox still needs to be able to reach
  // its prey, and a crowded bank must never push an animal across the water.
  function separate(w) {
    function push(a,x,y) {
      if (inside(x,y)&&walk(w,index(x,y))) {a.x=x;a.y=y;}
    }
    for(let i=0;i<w.animals.length;i++) {
      const a=w.animals[i];
      for(let j=i+1;j<w.animals.length;j++) {
        const b=w.animals[j],dx=a.x-b.x,dy=a.y-b.y;
        if(Math.abs(dx)>2.5||Math.abs(dy)>2.5 || a.kind!==b.kind && (a.state==='hunt'||b.state==='hunt')) continue;
        const d=Math.hypot(dx,dy), gap=.78*(a.size+b.size)-d;
        if (gap<=0) continue;
        const amount=Math.min(.13,gap*.17);
        const x=d?dx*amount/d:amount, y=d?dy*amount/d:0;
        push(a,a.x+x,a.y+y);push(b,b.x-x,b.y-y);
      }
    }
  }
  function retire(w) {
    for(const a of w.animals) {
      if (a.energy>0) continue;
      const {id,kind,coat,mutant,size,speed,life,comfort,born,parent,mate,family,generation,young,meals}=a;
      const cause=a.cause||'饥饿';
      w.dead.push({id,kind,coat,mutant,size,speed,life,comfort,born,parent,mate,family,generation,young,meals,died:w.tick,cause});
      if (cause!=='捕食') record(w,named(a)+' 离开了草甸 · '+cause,id);
    }
    w.animals=w.animals.filter(a=>a.energy>0);
    if (w.dead.length>ARCHIVE) w.dead.splice(0,w.dead.length-ARCHIVE);
  }
  function reproduce(w,c) {
    const vegetated=w.grass.reduce((n,g)=>n+Number(g>.3),0);
    const foxes=w.animals.reduce((n,a)=>n+a.kind,0), counts=[w.animals.length-foxes,foxes];
    const room=[Math.min(RABBIT_LIMIT,vegetated/9+Math.min(2,vegetated/6)),Math.min(14,counts[0]/9+2)];
    // Both parents invest energy. A rich patch raises local fertility, but
    // a collapsed food chain never repopulates itself from nowhere.
    const starting=w.animals.length;
    for(let i=0;i<starting;i++) {
      const a=w.animals[i], k=a.kind;
      const scarce=k && foxes<7;
      if (w.tick<a.fertile || a.energy<(scarce?62:70) || counts[k]>=room[k] ||
          (a.state!=='court' && random(w)>(scarce?.55:.22))) continue;
      const mate=nearest(w,a,k,scarce?39:k?21:10,true);
      if (!mate) continue;
      // Approach a partner before breeding. A shore can split a population.
      if (distance(a,mate)>2.7**2) {
        if (!a.rest && a.state!=='flee') {
          a.target=mate.id;aim(a,mate.x-a.x,mate.y-a.y,'court');
          if (k && !mate.rest) {
            mate.target=a.id;aim(mate,a.x-mate.x,a.y-mate.y,'court');
          }
        }
        continue;
      }
      if ([.25,.5,.75].some(t=>!walk(w,index(a.x+(mate.x-a.x)*t,a.y+(mate.y-a.y)*t)))) continue;
      const child=spawn(w,k,a.x,a.y,a,mate);
      if (!child) continue;
      counts[k]++;w.births++;
      // Crowded meadows and temperatures outside a rabbit's comfortable
      // range lengthen recovery. Sparse groups can still rebound quickly.
      const crowding=(counts[0]/RABBIT_LIMIT)**2;
      for (const p of [a,mate]) {
        if (p.state==='court') p.state='wander';
        p.energy-=k?14:20;
        const stress=Math.max(0,Math.abs(c.temp-p.comfort)-5);
        const recovery=k?1.95:.98+2.55*crowding+.1*stress;
        p.fertile=w.tick+Math.floor(DAY*(recovery+random(w)*.75));
      }
    }
  }
  function hazards(w,c) {
    for (const e of w.events) {
      const age=w.tick-e.tick;
      if (e.type!=='fire' || age>80 || age%4) continue;
      const radius=.9+age*.052*(c.rain?.33:1);
      for(let y=Math.max(0,Math.floor(e.y-radius));y<Math.min(H,e.y+radius);y++)
        for(let x=Math.max(0,Math.floor(e.x-radius));x<Math.min(W,e.x+radius);x++) {
          if ((x+.5-e.x)**2+(y+.5-e.y)**2>radius**2) continue;
          const i=index(x,y);
          if (!walk(w,i)) continue;
          w.grass[i]=0;w.moisture[i]=0;
          if (w.terrain[i]===TREES) w.terrain[i]=LAND;
        }
      for(const a of w.animals) if (distance(a,e)<(radius+.35)**2) {
        a.energy-=12; if (a.energy<=0) a.cause='山火';
        else {a.rest=0;aim(a,a.x-e.x,a.y-e.y,'flee');}
      }
    }
    if(w.events.length) w.events=w.events.filter(e=>w.tick-e.tick<(e.type==='fire'?80:18));
  }
  // A transplant is a temporary patch of ordinary Life on the real meadow.
  // The patch produces grass. Grazing, fire, and changes of land can break it.
  const core=typeof module==='undefined'?root.LifeCore:require('./core.js');
  const rules=core.validate({cols:W,rows:H,mode:'classic',rule:'B3/S23',pbc:false});
  function plant(w,points,x,y,source='苗床') {
    const cells=new Set();
    for(const [dy,dx] of points) {
      if(!inside(x+dx,y+dy))continue;
      const i=index(x+dx,y+dy);
      if(walk(w,i))cells.add(i);
    }
    if(!cells.size)return 0;
    for(const i of cells){
      w.grass[i]=Math.max(w.grass[i],.75);
      w.moisture[i]=Math.max(w.moisture[i],.55);
    }
    w.patch={planted:w.tick,cells:[...cells]};
    w.plot={source,tiles:[...cells],meals:0,guest:0,first:0,child:0};
    record(w,'从「'+source+'」移栽了 '+cells.size+' 片叶子。');
    sample(w);
    return cells.size;
  }
  function cut(w,x,y) {
    const points=[];
    for(let dy=-3;dy<=3;dy++)for(let dx=-5;dx<=5;dx++){
      if(!inside(x+dx,y+dy))continue;
      const i=index(x+dx,y+dy);
      if(walk(w,i)&&w.grass[i]>.5)points.push([dy,dx]);
    }
    return points;
  }
  function develop(w) {
    const age=w.tick-w.patch.planted;
    if(age%(FPS*2))return;
    const seed=new Uint8Array(N);
    for(const i of w.patch.cells)if(walk(w,i)&&w.grass[i]>.2)seed[i]=1;
    const next=core.step(seed,rules), cells=[];
    next.forEach((alive,i)=>{
      if(alive&&walk(w,i)){
        cells.push(i);w.grass[i]=Math.max(w.grass[i],.75);
      }
    });
    if(w.plot)w.plot.tiles=[...new Set([...w.plot.tiles,...cells])];
    if(!cells.length || age>=DAY){
      record(w,!cells.length?'移栽的叶子停止繁衍，留下的草仍能喂兔子。':'移栽的叶子长过十二代，融入了草地。');
      delete w.patch;
    }else w.patch.cells=cells;
  }

  function step(w) {
    w.tick++;
    const c=climate(w);
    grow(w,c);hazards(w,c);
    if(w.patch) develop(w);
    for (const a of w.animals) {
      if (a.energy<=0) continue;
      if (w.tick-a.born>=a.life*DAY) {a.energy=0;a.cause='寿终';continue;}
      move(w,a,c);
    }
    if (w.animals.some(a=>a.energy<=0)) retire(w);
    separate(w);
    if (w.tick%FPS===0) reproduce(w,c);
    if (w.tick%(DAY/4)===0) sample(w);
  }

  function relocate(w) {
    for (const a of w.animals) if(!walk(w,index(a.x,a.y))) {
      let best=Infinity, pos=-1;
      for(let i=0;i<N;i++) {
        if (!walk(w,i)) continue;
        const d=(i%W+.5-a.x)**2+(Math.floor(i/W)+.5-a.y)**2;
        if (d<best){best=d;pos=i;}
      }
      if (pos>=0) {a.x=pos%W+.5;a.y=Math.floor(pos/W)+.5;}
      else {a.energy=0;a.cause='失去栖地';}
    }
    if (w.animals.some(a=>a.energy<=0)) retire(w);
  }
  const terrainTools={meadow:LAND,pond:WATER,rock:ROCK,forest:TREES};
  const radii={meadow:1.55,pond:1.55,rock:1.05,forest:1.28,sow:2.2,shower:4.5,fire:1,meteor:2.25};
  function intervene(w,tool,x,y) {
    if(!inside(x,y)) return null;
    if (tool==='rabbit'||tool==='fox') {
      const a=spawn(w,Number(tool==='fox'),x,y);
      if (a) {record(w,'新邻居「'+named(a)+'」来了。',a.id);sample(w);}
      return a;
    }
    const r=radii[tool];
    if (!r) return null;
    if (tool==='fire'||tool==='meteor') {
      if (tool==='fire' && !walk(w,index(x,y))) return null;
      w.events.push({x,y,tick:w.tick,type:tool});
      if (w.events.length>12) w.events.shift();
      record(w,tool==='fire'?'一处山火开始蔓延。':'陨石撞出了一个新湖泊。');
      if (tool==='meteor') {
        for(const a of w.animals) if (distance(a,{x,y})<r*r) {a.energy=0;a.cause='陨石';}
        retire(w);
      }
    }
    if (tool==='shower') w.events=w.events.filter(e=>e.type!=='fire' || distance(e,{x,y})>r*r);
    let touched=0;
    for (let j=Math.max(0,Math.floor(y-r));j<Math.min(H,y+r+.5);j++)
      for (let i=Math.max(0,Math.floor(x-r));i<Math.min(W,x+r+.5);i++) {
        const n=index(i,j);
        if ((i+.5-x)**2+(j+.5-y)**2>r*r) continue;
        if (tool==='sow' || tool==='shower') {
          if (!walk(w,n)) continue;
          if (tool==='sow') w.grass[n]=Math.max(w.grass[n],.35+random(w)*.62);
          w.moisture[n]=tool==='shower'?1:Math.max(.55,w.moisture[n]);
        } else if (tool!=='fire') {
          w.terrain[n]=tool==='meteor'?WATER:terrainTools[tool];
          if (!walk(w,n)) w.grass[n]=0;
        }
        touched++;
      }
    if (tool in terrainTools || tool==='meteor') relocate(w);
    sample(w);
    return touched;
  }
  root.EcoWorld={W,H,N,FPS,DAY,MAX,HISTORY,ARCHIVE,LOG,LAND,WATER,ROCK,TREES,coats,grounds,kinds,seasons,
    create,step,index,clamp,climate,named,intervene,radii,sample,plant,cut};
  if (typeof module!=='undefined') module.exports=root.EcoWorld;
})(globalThis);
