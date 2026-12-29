// A blueprint is data only. Register its behavior on a private roster per battle.
(function(root){
'use strict';
const B=root.BallBattle,M=root.ArenaModel,TAU=2*Math.PI;
const shells={fox:'赤狐',cat:'灵猫',knight:'重装',ghost:'幽灵',owl:'夜枭',comet:'彗星'};
const palette=['#ff8659','#ffd557','#92ed98','#46e6dc','#60a8ff','#ad8ef9','#fa82b0','#eef6ff'];
const parts={
 weapon:{
  blade:['双月刃',24,'两柄月刃绕身旋转。刀锋经过对手时造成 7 点伤害。'],
  rail:['磁轨炮',23,'每 1.9 秒预判一发 4 点伤害的弹丸，可弹墙两次。'],
  coil:['电弧鞭',26,'每 1.6 秒电击最近的敌人，距离越近伤害越高，最多 4 点。'],
  mine:['星雷',21,'每 2.2 秒向敌人前方投下星雷。触发时波及附近敌人，造成 4 点伤害。']
 },
 passive:{
  plate:['瓷釉护甲',13,'受到的普通伤害降低 12%。'],
  dynamo:['撞墙蓄能',12,'每次撞墙令下次命中额外造成 0.6 点伤害，最多蓄两层。'],
  drain:['再生回路',12,'命中后回复 2 点生命，冷却 3 秒。'],
  rage:['背水一战',10,'生命低于一半时，伤害提高 24%。']
 },
 special:{
  frost:['零度脉冲',19,'每 5 秒向近处释放寒潮，造成 5 点伤害并减速 1.5 秒。'],
  storm:['星落',21,'每 5 秒在目标附近落下三颗流星，每颗造成 2 点范围伤害。'],
  aegis:['星环护盾',18,'每 5 秒开启护盾，持续 2.5 秒，抵消 65% 普通伤害。'],
  blast:['震退',17,'每 4 秒近身时造成 6 点伤害并把对手震开。']
 }
};
const base={name:'烬尾',shell:'fox',color:palette[0],weapon:'blade',passive:'dynamo',special:'storm',life:4,power:4,speed:3};
const presets=[base,
 {...base,name:'浮冰',shell:'owl',color:palette[3],weapon:'rail',passive:'drain',special:'frost',speed:4},
 {...base,name:'黑曜',shell:'knight',color:palette[5],weapon:'mine',passive:'plate',special:'aegis',life:6,power:4,speed:2},
 {...base,name:'流光',shell:'cat',color:palette[1],weapon:'coil',passive:'rage',special:'blast',life:3,power:4,speed:5}];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function blueprint(raw={}){
 const out={...base};
 if(!raw||typeof raw!=='object')return out;
 for(const [k,pool] of Object.entries({...parts,shell:shells}))if(typeof raw[k]==='string'&&Object.hasOwn(pool,raw[k]))out[k]=raw[k];
 for(const key of ['life','power','speed'])if(Number.isInteger(raw[key]))out[key]=clamp(raw[key],0,8);
 if(typeof raw.color==='string'&&/^#[0-9a-f]{6}$/i.test(raw.color))out.color=raw.color;
 if(typeof raw.paint==='string'&&/^[0-8]{169}$/.test(raw.paint))out.paint=raw.paint;
 if(typeof raw.name==='string'&&raw.name.trim())out.name=Array.from(raw.name.trim()).slice(0,10).join('');
 return out;
}
const cost=d=>4*d.life+4*d.power+3*d.speed+Object.keys(parts).reduce((n,k)=>n+parts[k][d[k]][1],0);
const stats=d=>({maxHp:80+5*d.life,speed:120+10*d.speed,radius:15});
const strength=d=>.74+.04*d.power;
function wave(s,p,r,color){
 s.spawnVisualEffect({kind:'forge-wave',x:p.x,y:p.y,r,life:.35,
  draw({effect:e},c){
   const q=e.age/e.life;
   c.save();c.globalAlpha*=1-q;c.lineWidth=2;c.strokeStyle=color;c.fillStyle=color+'33';
   c.beginPath();c.arc(e.x,e.y,e.r*(.4+.6*q),0,TAU);c.fill();c.stroke();c.restore();
  }});
}
function flash(s,a,b,color){
 s.spawnVisualEffect({kind:'forge-arc',x:a.x,y:a.y,dx:b.x-a.x,dy:b.y-a.y,life:.22,
  draw({effect:e},c){
   c.save();c.globalAlpha*=1-e.age/e.life;c.translate(e.x,e.y);c.rotate(Math.atan2(e.dy,e.dx));
   const d=Math.hypot(e.dx,e.dy);c.beginPath();c.moveTo(0,0);c.lineTo(.38*d,-4);c.lineTo(.59*d,4);c.lineTo(d,0);
   c.lineJoin='round';c.lineWidth=4;c.strokeStyle=color;c.stroke();c.lineWidth=1.4;c.strokeStyle='#fff6cf';c.stroke();c.restore();
  }});
}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function behavior(d,s){
 let angle=0,weapon=0,skill=0,ward=0,charge=0,leech=0;
 const contacts=new Map(),period={frost:5,storm:5,aegis:5,blast:4}[d.special];
 function hit(ball,target,amount,source=s){
  const damage=(amount+charge*.6)*strength(d)*(d.passive==='rage'&&ball.hp<ball.maxHp*.5?1.24:1);
  if(!source.dealDamage(target,damage))return false;
  charge=0;
  if(d.passive==='drain'&&leech<=0&&ball.hp>0&&ball.hp<ball.maxHp){
   const n=Math.min(2,ball.maxHp-ball.hp);ball.hp+=n;leech=3;
   source.spawnHitText(ball,'+'+Math.ceil(n),{color:'#86fac6'});
  }
  return true;
 }
 function mine(ball,point,meteor){
  const radius=meteor?28:36,delay=meteor?.43:.18;
  s.spawnCombatEntity({kind:'forge-mine',x:point.x,y:point.y,radius:6,life:meteor?.7:3.8,drawLayer:'background',
   update({entity:e,services:source},dt){
    if(e.age+dt<delay)return;
    if(!meteor&&!source.getEnemies().some(v=>dist(v,e)<v.radius+14))return;
    source.forEachEnemy(v=>{if(dist(e,v)<radius+v.radius)hit(ball,v,meteor?2:4,source);});
    wave(source,e,radius,d.color);e.entityActive=false;
   },
   draw({entity:e},c){
    c.save();c.translate(e.x,e.y);
    c.strokeStyle=d.color;c.fillStyle=d.color+'20';c.setLineDash([3,2]);c.lineWidth=1;
    c.beginPath();c.arc(0,0,meteor?radius:14,0,TAU);c.fill();c.stroke();c.setLineDash([]);
    if(meteor){c.translate(0,-Math.max(0,delay-e.age)*146);c.fillStyle='#ff905e';c.beginPath();c.moveTo(-5,0);c.lineTo(8,-28);c.lineTo(5,0);c.fill();}
    else c.rotate(e.age*2);
    c.fillStyle=d.color;c.strokeStyle='#fff8db';c.beginPath();c.moveTo(0,-7);c.lineTo(5,0);c.lineTo(0,7);c.lineTo(-5,0);c.closePath();c.fill();c.stroke();c.restore();
   }
  });
 }
 function fire(ball,target,game){
  const arena=B.resolveArenaGeometry(game);
  const lead=arena.advanceMotion(target,Math.min(.42,dist(ball,target)/275),{maxBounces:3});
  const heading=Math.atan2(lead.y-ball.y,lead.x-ball.x);
  angle=heading;
  if(d.weapon==='mine'){
   mine(ball,arena.advanceMotion(target,.4,{maxBounces:3}),false);weapon=2.2;
  }else if(d.weapon==='coil'){
   const distance=dist(ball,target);
   if(distance>160)return;
   flash(s,ball,target,d.color);hit(ball,target,4-2*clamp((distance-35)/100,0,1));weapon=1.6;
  }else{
   weapon=1.9;
   s.spawnProjectile({kind:'forge-shot',x:ball.x,y:ball.y,vx:Math.cos(heading)*275,vy:Math.sin(heading)*275,
    radius:4,life:1.8,damage:4,bounces:0,
    update({effect:e,game:g,services:source},dt){
     const p=B.resolveArenaGeometry(g).advanceMotion(e,dt,{maxBounces:3});
     for(const seg of p.segments){
      for(const v of source.getEnemies())if(B.firstSegmentCircleContact(seg.x1,seg.y1,seg.x2,seg.y2,v.x,v.y,v.radius+4)!==null){
       if(hit(ball,v,4,source)){wave(source,v,17,d.color);e.life=0;return;}
      }
     }
     e.bounces+=Math.max(0,p.segments.length-1);
     e.x=p.x;e.y=p.y;e.vx=p.vx;e.vy=p.vy;
     if(e.bounces>2||p.blocked)e.life=0;
    },
    draw({effect:e},c){
     c.save();c.translate(e.x,e.y);c.rotate(Math.atan2(e.vy,e.vx));c.fillStyle=d.color;
     c.beginPath();c.moveTo(-19,0);c.lineTo(1,-4);c.lineTo(5,0);c.lineTo(1,4);c.closePath();c.fill();
     c.fillStyle='#fff9da';c.fillRect(-4,-1.5,8,3);c.restore();
    }
   });
  }
 }
 function cast(ball,target,game){
  const move=d.special;
  if(move==='storm'){
   const arena=B.resolveArenaGeometry(game);
   for(const t of [.18,.43,.68])mine(ball,arena.advanceMotion(target,t,{maxBounces:3}),true);
  }else if(move==='aegis'){ward=2.5;wave(s,ball,25,'#9bfcff');}
  else{
   const frost=move==='frost',r=frost?85:61;
   if(dist(ball,target)>r+target.radius)return;
   s.forEachContactEnemy(v=>{
    if(dist(ball,v)>r+v.radius||!hit(ball,v,frost?5:6))return;
    if(frost)s.applyEffect(v,{id:'forge-snow-'+ball.instanceId,duration:1.5,speedFactor:.63,visualType:'slow'});
    else s.applyEffect(v,B.createKnockbackEffect({id:'forge-push-'+ball.instanceId,directionX:v.x-ball.x,directionY:v.y-ball.y,distance:21,duration:.2,speedMultiplier:1.4}));
   });
   wave(s,ball,r,frost?'#9ef6ff':'#ffbc7d');
  }
  s.spawnHitText(ball,parts.special[move][0],{color:'#fff0aa'});skill=period;
 }
 return {
  onSpawn(){weapon=.5;skill=period*.7;angle=charge=ward=leech=0;contacts.clear();},
  onWallBounce(){if(d.passive==='dynamo')charge=Math.min(2,charge+1);},
  onBeforeDamage(ctx,e){if(e.amount>0)e.amount*=(ward>0?.35:1)*(d.passive==='plate'?.88:1);return e;},
  update({ball,game},dt){
   weapon-=dt;skill-=dt;ward-=dt;leech-=dt;
   if(!s.getCapabilities(ball).canDealDamage)return;
   const target=s.getOpponent();if(!target)return;
   if(d.weapon==='blade'){
    angle=(angle+dt*4.1)%TAU;
    const x=Math.cos(angle)*27,y=Math.sin(angle)*27;
    s.forEachContactEnemy(v=>{
     const dx=v.x-ball.x,dy=v.y-ball.y;
     if(Math.min(Math.hypot(dx+x,dy+y),Math.hypot(dx-x,dy-y))>v.radius+9||(contacts.get(v.instanceId)||0)>game.time)return;
     contacts.set(v.instanceId,game.time+.55);
     if(hit(ball,v,7))wave(s,v,15,d.color);
    });
   }else if(weapon<=0)fire(ball,target,game);
   if(skill<=0)cast(ball,target,game);
  },
  drawBody({ball},c){root.ForgeArt.draw(c,d,ball.x,ball.y,ball.radius,angle,{ward:ward>0,charge,skill:1-clamp(skill/period,0,1)});return true;},
  getHpDisplay(){return {hidden:true};},
  getArenaExtensionState(){return {weapon,skill,ward,charge,angle};}
 };
}
function definition(d,id){
 if(cost(d)>100)throw Error('超出 100 点装配预算');
 return {id,name:d.name,color:d.color,englishName:'Forge',stats:stats(d),
  description:Object.keys(parts).map(k=>{const [name,,text]=parts[k][d[k]];return name+' · '+text;}).join(' ')+' 伤害倍率 '+strength(d).toFixed(2),
  createBehavior:s=>behavior(d,s)};
}
function privateRegistry(options){
 if(!options)return B.ballRegistry;
 const registry=new B.BallRegistry(),levels=options.levels||{};
 function add(def){
  const level=clamp(Number(levels[def.id])||0,0,3);
  if(level)def={...def,stats:{...def.stats,maxHp:def.stats.maxHp+level*4}};
  registry.register(def);
 }
 for(const def of B.ballRegistry.list())add(def);
 for(const id of ['forgeA','forgeB'])if(options[id])add(definition(blueprint(options[id]),id));
 return registry;
}
function trialState(other){
 return {...M.defaults(),left:['forgeA'],right:[other],map:{preset:'custom',width:240,height:240}};
}
// Presentation, league simulation and split replays share this fixed-step path.
function battle(state,seed,options,callbacks={}){
 const engine=new B.BattleEngine({registry:privateRegistry(options),...callbacks});
 let mechanisms;
 const session=B.createDeterministicSession({engine,seed,setup:e=>{
  e.createBattle(M.configFor(state,B));M.installWheelSkillCleanup(e,state);
  mechanisms=new root.ArenaMechanisms(e,state.hazards);
  if(options?.layout)mechanisms.workshop=new root.ForgeBoard.Field(mechanisms,options.layout);
  e.beginFight();
 }});
 const update=engine.update.bind(engine);
 engine.update=dt=>{
  if(engine.game.state!=='running')return;
  const before=engine.game.time;
  update(dt);
  if(engine.game.state==='running'){
   const elapsed=Math.max(0,engine.game.time-before);
   mechanisms.update(elapsed);
   if(elapsed>0)mechanisms.workshop?.step(elapsed);
  }
 };
 const limit=M.timeLimit(state)*60;
 function step(){
  if(engine.game.state!=='running')return;
  session.advance(1/60);
  if(engine.game.state==='running'&&session.steps>=limit){
   const [a,b]=engine.game.teams,diff=engine.teamHpScore(a).hp-engine.teamHpScore(b).hp;
   engine.endBattle(diff>0?a:diff<0?b:null,diff>0?b:diff<0?a:null);
  }
 }
 function dispose(){
  session.dispose();mechanisms.dispose();
  for(const b of engine.game.balls)engine.invokeHook(b,'onBattleDispose');
  engine.entitySystem.reset();engine.visualEffectSystem.reset();engine.activeModeController()?.dispose();
 }
 return {engine,session,mechanisms,step,dispose,get done(){return engine.game.state==='ended';},
  get winner(){return engine.game.winnerTeam?.id||'draw';}};
}
root.ArenaForge={base,presets,palette,parts,shells,blueprint,cost,stats,strength,definition,privateRegistry,trialState,battle};
})(globalThis);
