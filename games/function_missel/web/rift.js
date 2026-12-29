/* Shared deterministic trajectory simulation for the expedition and the workshop.
   One x tick is 1/8 of a field unit. Branches advance together, so every preview
   includes the collisions, portal hops and shield timing of the actual flight. */
(function(root) {
  'use strict';
  const ammo = [
    ['split','分裂弹','离开发射器后分出上下两枚子弹，三路都能贯穿靶机。','#ffb351'],
    ['drill','钻地弹','穿透并粉碎沿途的三颗陨石。第四颗会拦住它。','#72f5d0'],
    ['bounce','反弹弹','碰到陨石或上、下边界会弹回，最多反弹三次。','#80baff'],
    ['void','黑洞弹','沿途吸走三个单位内的靶机和陨石。护盾仍能抵挡引力。','#dba0ff'],
    ['chain','连爆弹','碰到靶机或陨石后引爆六个单位内的目标，连续传爆。','#ff786c']
  ];
  const kinds = ['靶机','陨石','反射镜','引力星','虫洞','移动陨石'];
  const forms = ['直线','上拱','下弯','波浪'];
  const [TARGET,ROCK,MIRROR,PLANET,PORTAL,MOVER] = kinds.map((_,i)=>i);
  const STEP=.125, RATE=177, END=21, FORK=-14, PHASE_TICKS=256;

  // [kind, x, y] layouts also serve as editable examples in the workshop.
  const missions = [
    {name:'三叉星火', tip:'把三个青色点拉到中线，三叉火力能同时打中三个靶。', par:1,
      map:[[0,12,5],[0,12,0],[0,12,-5],[1,-11,8],[1,-6,-7],[1,1,9]], kit:[0,1], heights:[3,4,-1]},
    {name:'星矿隧道', tip:'切换钻地弹，连穿三颗陨石。拖动第二、三段末端抬高弹道。', par:1,
      map:[[1,-11,0],[1,-2,1],[1,5,3],[0,10,4],[0,17,4],[1,13,-5],[1,4,9]], kit:[0,1], heights:[0,0,0]},
    {name:'镜面回旋', tip:'抬高三段，让蓝镜把弹头折向陨石，借反弹弹转向下方。', par:1,
      map:[[0,-4,3],[2,-9,5],[0,16,-7],[1,5,2],[1,-11,-7],[1,14,7]], kit:[2,1], heights:[6,6,0]},
    {name:'暗物质', tip:'黑洞弹能带走附近的靶机。试试让第二段变成上拱。', par:1,
      map:[[0,-14,2],[0,-3,6],[0,2,6],[0,13,-2],[1,0,0],[1,10,6],[1,12,-8]], kit:[1,3], heights:[0,0,0]},
    {name:'点燃星群', tip:'连爆弹命中第一颗陨石，爆炸就能沿着整串星群传播。', par:1,
      map:[[1,-11,-4],[1,-6,-4],[0,-3,0],[0,0,4],[1,4,6],[0,9,5],[0,12,1],[0,15,-3]], kit:[4,0], heights:[9,10,10]},
    {name:'虚空捷径', tip:'从左侧青色虫洞进入，由右侧紫色出口跃出。出口保留后续弹道的变化。', par:1,
      map:[[4,-10,4],[4,6,-5],[0,11,-5],[0,17,-5],[1,-2,4],[1,-1,-4],[1,2,-1],[1,0,8],[1,1,-9]], kit:[1,2], heights:[1,1,1]},
    {name:'潮汐弯道', tip:'引力星会把弹头拉向自己。用下弯抵消一部分上升，再借引力爬高。', par:1,
      map:[[3,-2,5],[0,1,-2],[0,6,5],[0,11,10],[1,9,-7],[1,-14,7],[1,14,9]], kit:[1,0], heights:[0,0,0]},
    {name:'穿梭采石场', tip:'滑动时相，错开移动陨石。虚影显示它在导弹经过时的位置。', par:1,
      map:[[5,-12,0],[5,-7,0],[5,-2,0],[5,3,0],[5,8,0],[0,11,0],[0,14,0],[0,17,0]], kit:[0,2], heights:[0,0,0]},
    {name:'吞星机神', tip:'先击毁两翼。金色的弱点可被击破，蓝色护盾会拦截导弹。', par:4,
      boss:true, kit:[0,1,2,3,4], heights:[2,0,0]}
  ];
  const phases=[
    {name:'双翼炮台',tip:'打掉两翼金色弱点。滑动时相，错开蓝色护盾。',map:[[0,11,5],[0,11,-5],[1,-6,8],[1,-6,-8]]},
    {name:'引力装甲',tip:'重力场已开启。调整分段和弹种，摧毁三枚装甲锁。',map:[[0,11,5],[0,11,-5],[0,16,0],[3,-6,7],[5,2,-2]]},
    {name:'反应堆',tip:'绕开轨道陨石，瞄准暴露的核心。锁定金色窗口再发射。',map:[[0,16,0],[5,-10,0],[5,-3,0],[5,4,0],[2,3,6],[2,3,-6]]}
  ];
  function objects(map) {
    return map.map(([kind,x,y],id)=>({kind,x,y,id}));
  }
  function create(index,custom) {
    const mission=custom ? {name:'试飞航道',tip:'试试不同的弹药与弧线。所有金色靶机都要击毁。',kit:[0,1,2,3,4],heights:[0,0,0],map:custom,par:1} : missions[index];
    const scene={
      rift:true,index,mission,phase:0,ammo:mission.kit[0],selected:0,
      handles:mission.heights.slice(),forms:[0,0,0],timing:0,
      attempts:0,shot:null,score:0,result:null,
      items:objects(mission.boss?phases[0].map:mission.map)
    };
    plan(scene);
    return scene;
  }
  function profile(g,x) {
    const i=Math.min(2,Math.max(0,Math.floor((x+21)/14)));
    const u=(x+21)/14-i;
    return (i?g.handles[i-1]:0)*(1-u)+g.handles[i]*u+
      [0,4*Math.sin(Math.PI*u),-4*Math.sin(Math.PI*u),3*Math.sin(2*Math.PI*u)][g.forms[i]];
  }
  function angle(g,tick) {
    return Math.PI*2*(g.timing/100+tick/PHASE_TICKS);
  }
  function at(item,g,tick) {
    return item.kind===MOVER?{x:item.x,y:item.y+3.5*Math.sin(angle(g,tick)-2*Math.PI*(item.x+21)/(STEP*PHASE_TICKS)+item.id*.08)}:item;
  }
  function shield(g,item,tick) {
    if(!g.mission.boss||item.kind!==TARGET) return false;
    return Math.cos(angle(g,tick)+item.id*1.8+g.phase*.7)>[.35,.06,-.14][g.phase];
  }
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const solid=o=>o.kind===ROCK||o.kind===MOVER;
  function plan(g) {
    const gun=ammo[g.ammo][0];
    const events=[], paths=[], hits=new Map(), projections=new Map();
    const portals=g.items.filter(o=>o.kind===PORTAL).sort((a,b)=>a.x-b.x);
    const launch={x:-21,y:0,tick:0};
    let until=0;
    function event(type,p,tick,id,from) {
      const e={type,x:p.x,y:p.y,tick,id,from};
      events.push(e);
      until=Math.max(until,tick);
      return e;
    }
    function branch(p,spread=0) {
      const b={points:[p],spread,pull:0,sign:1,used:new Set(),bounces:0,drilled:0};
      paths.push(b);
      return b;
    }
    branch(launch);
    function fork(b,p) {
      if(gun!=='split'||p.x<FORK||paths.length>1) return;
      event('split',p,p.tick);
      for(const dir of [-1,1]) {
        const side=branch(p,dir*.2);
        side.sign=b.sign;side.pull=b.pull;side.used=new Set(b.used);
      }
    }
    function destroy(item,t,from) {
      const p=at(item,g,t);
      hits.set(item.id,event(item.kind===TARGET?'target':'rock',p,t,item.id,from));
      if(gun!=='chain') return;
      const queue=[[p,t]];
      for(const [point,time] of queue) {
        for(const other of g.items) {
          if(hits.has(other.id)||(!solid(other)&&other.kind!==TARGET)) continue;
          const impact=time+13, q=at(other,g,impact);
          if(distance(point,q)>6||shield(g,other,impact)) continue;
          hits.set(other.id,event(other.kind===TARGET?'target':'rock',q,impact,other.id,point));
          queue.push([q,impact]);
        }
      }
    }
    for(let t=1;t<=(END-launch.x)/STEP;t++) {
      for(const b of paths.slice()) {
        if(b.done) continue;
        const prev=b.points.at(-1),x=prev.x+STEP;
        for(const o of g.items) {
          if(o.kind!==PLANET) continue;
          const d=distance(prev,o);
          if(d<9) b.pull+=STEP*(o.y-prev.y)*.061/(1+d*d*.085);
        }
        const q={x,y:prev.y+b.sign*(profile(g,x)-profile(g,prev.x))+STEP*(b.pull+b.spread),tick:t};
        const reflect=y=>{
          q.y=2*y-q.y;
          b.sign*=-1;b.pull*=-1;b.spread*=-1;
          event('bounce',q,t);
        };
        if(Math.abs(q.y)>12) {
          const edge=Math.sign(q.y)*12;
          if(gun==='bounce'&&b.bounces++<3) reflect(edge);
          else {q.y=edge;event('edge',q,t);b.done=true;}
        }
        b.points.push(q);
        if(b.done) continue;
        if(portals.length===2&&distance(q,portals[0])<=1.5) {
          const end=portals[1];
          event('warp',q,t,null,end);
          const arrival={x:end.x,y:end.y,tick:t,jump:true};
          b.points.push(arrival);fork(b,arrival);
          continue;
        }
        for(const o of g.items) {
          if(b.used.has(o.id)) continue;
          const p=at(o,g,t);
          const d=distance(q,p);
          if(o.kind===MIRROR) {
            if(Math.abs(q.x-o.x)<=3&&prev.y!==q.y&&(prev.y-o.y)*(q.y-o.y)<=0) {
              reflect(o.y);b.used.add(o.id);
            }
            continue;
          }
          if(!solid(o)&&o.kind!==TARGET) continue;
          if(Math.abs(q.x-o.x)<STEP/2&&!projections.has(o.id)) projections.set(o.id,{...p,tick:t});
          if(hits.has(o.id)) continue;
          const radius=gun==='void'?3:o.kind===TARGET?1.3:1.75;
          if(d>radius) continue;
          if(shield(g,o,t)) {
            event('shield',p,t,o.id);b.done=true;break;
          }
          if(solid(o)&&gun==='bounce'&&b.bounces++<3) {
            const side=q.y<o.y?-1:1;
            b.sign*=-1;b.pull=side*.7;b.spread*=-1;
            b.used.add(o.id);event('bounce',q,t);continue;
          }
          if(solid(o)&&gun==='drill'&&++b.drilled>3) {
            event('stop',q,t);b.done=true;break;
          }
          destroy(o,t,gun==='void'?q:null);
          if(gun==='chain'||(solid(o)&&gun!=='drill'&&gun!=='void')) {b.done=true;break;}
        }
        if(!b.done) fork(b,q);
        if(x>=END) b.done=true;
      }
      if(paths.every(b=>b.done)) break;
    }
    events.sort((a,b)=>a.tick-b.tick);
    const duration=Math.max(until,...paths.map(b=>b.points.at(-1).tick));
    const targets=[...hits.values()].filter(e=>e.type==='target').length;
    g.plan={events,paths,hits,duration,targets,projections};
    return g.plan;
  }
  function launch(g) {
    g.shot={tick:0,index:0};
    g.result=null;g.attempts++;
  }
  function tick(g,seconds,emit) {
    const shot=g.shot;
    if(!shot) return;
    shot.tick+=seconds*RATE;
    while(g.plan.events[shot.index]?.tick<=shot.tick) emit(g.plan.events[shot.index++]);
    if(shot.tick<g.plan.duration) return;
    g.shot=null;
    g.items=g.items.filter(o=>!g.plan.hits.has(o.id));
    if(!g.items.some(o=>o.kind===TARGET)) {
      if(g.mission.boss&&g.phase+1<phases.length) {
        g.phase++;
        g.items=objects(phases[g.phase].map);
        g.result='phase';
      } else {
        g.score=Math.max(1,3-Math.max(0,g.attempts-g.mission.par));
        g.result='win';return;
      }
    } else if(g.plan.targets) g.result='hit';
    else if(g.plan.events.some(e=>e.type==='shield')) g.result='shield';
    else if(g.plan.hits.size) g.result='clear';
    else g.result='miss';
    plan(g);
  }

  // Compact offline codes contain only bounded integer triples. No markup,
  // formulas, scripts, names, external URLs or executable properties are read.
  function validate(data,draft=false) {
    if(!Array.isArray(data)||data.length>24) throw Error('最多放置 24 个物件');
    const out=[];
    for(const row of data) {
      if(!Array.isArray(row)||row.length!==3||!row.every(Number.isInteger)) throw Error('物件数据不完整');
      const [kind,x,y]=row;
      if(kind<0||kind>=kinds.length||x< -17||x>19||Math.abs(y)>(kind===MOVER?7:10)||(kind===MIRROR&&x>17))
        throw Error('物件超出可用航道');
      if(out.some(([,a,b])=>Math.hypot(a-x,b-y)<2)) throw Error('两个物件太近了');
      out.push([kind,x,y]);
    }
    const gates=out.filter(([k])=>k===PORTAL);
    if(gates.length>2||gates.length===2&&Math.abs(gates[0][1]-gates[1][1])<4) throw Error('只能放一对虫洞，左右至少相隔四格');
    if(!draft&&gates.length===1) throw Error('请再放一个虫洞，组成一对');
    const count=out.filter(([k])=>k===TARGET).length;
    if(count>8||!draft&&count===0) throw Error('请放置 1 到 8 架靶机');
    return out;
  }
  function encode(data) {
    // Each bounded value fits in a single printable character.
    return 'XM2.'+validate(data).map(([k,x,y])=>alphabet[k]+alphabet[x+17]+alphabet[y+10]).join('');
  }
  const alphabet='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';
  function decode(code) {
    if(typeof code!=='string'||code.length>100) throw Error('分享码长度无效');
    const text=code.trim();
    if(!/^XM2\.(?:[0-9A-Za-z_-]{3}){1,24}$/.test(text)) throw Error('请粘贴完整的 XM2. 分享码');
    const data=[];
    for(let i=4;i<text.length;i+=3)
      data.push([alphabet.indexOf(text[i]),alphabet.indexOf(text[i+1])-17,alphabet.indexOf(text[i+2])-10]);
    return validate(data);
  }
  root.Rift={ammo,kinds,forms,missions,phases,create,profile,at,shield,plan,launch,tick,encode,decode,validate,objects};
  if(typeof module!=='undefined') module.exports=root.Rift;
})(globalThis);
