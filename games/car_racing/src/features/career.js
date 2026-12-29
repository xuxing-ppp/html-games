// The first chassis and stock parts preserve the original handling and record keys.
export const MODELS = [
  {name:'海燕 GT', type:'双门跑车', cost:0, speed:1, accel:1, grip:1, mass:1, slip:1, note:'平衡轻快，适合熟悉赛道和练习漂移。'},
  {name:'野牛 V8', type:'美式肌肉', cost:45, speed:1.09, accel:1.1, grip:.86, mass:1.3, slip:1.35, note:'直道强劲，甩尾幅度大，入弯要提前收油。'},
  {name:'雪豹 4X', type:'四驱拉力', cost:65, speed:.96, accel:1.16, grip:1.17, mass:1.48, slip:.76, note:'车重扛撞，雨雪天牢牢抓地，减速带损失减半。'},
  {name:'游隼 F1', type:'开轮方程式', cost:100, speed:1.13, accel:.96, grip:1.13, mass:.73, slip:.88, note:'极速和弯道极限都很高，轻量车身容易被挤开。'}
];
export const PARTS = [
  {name:'原厂', cost:0, note:'保留原厂性能'},
  {name:'涡轮', cost:25, note:'加速 +12%'},
  {name:'热熔胎', cost:30, note:'转向 +12%'},
  {name:'氮气瓶', cost:40, note:'漂移喷射延长 35%'}
];
export const CUPS = [
  {name:'海湾杯', tracks:[8,10,9], paint:0x298aff, prize:'深海蓝'},
  {name:'高山杯', tracks:[11,0,4], paint:0xff5995, prize:'冰莓粉'},
  {name:'荒原杯', tracks:[1,3,5], paint:0xffab14, prize:'熔岩金'},
  {name:'天际杯', tracks:[7,2,6], paint:0x762eff, prize:'星云紫'}
];
export const POINTS = [15,12,10,8,6,4,2,1];
export function driftKey(track,car,weather,model=0,part=0){
  return `arcade-v4:${track}:drift:${car}:${weather}:${model}:${part}`;
}
export function loadProfile(data) {
  const map = obj => obj && typeof obj==='object' && !Array.isArray(obj) ? obj : {};
  const count = n => Number.isSafeInteger(n) && n>0 ? n : 0;
  const owned = (arr,items) => items.map((_,i)=>i).filter(i=>!i || (Array.isArray(arr)&&arr.includes(i)));
  const p = map(data);
  p.records=map(p.records); p.coins=count(p.coins); p.races=count(p.races);
  // The 90-second challenge has no AI or lap limit. Keep older records intact.
  for(const [key,score] of Object.entries(p.records)){
    const old=/^arcade-v4:(\d+):drift:(\d+):(\d+):[a-z]+:[1-5](?::(\d+):(\d+):\3)?$/.exec(key);
    if(!old||!Number.isFinite(score)||score<0)continue;
    const id=driftKey(old[1],old[2],old[3],old[4],old[5]);
    if(!Number.isFinite(p.records[id])||score>p.records[id])p.records[id]=score;
  }
  p.models=owned(p.models,MODELS); p.parts=owned(p.parts,PARTS);
  p.model=p.models.includes(p.model)?p.model:0;
  p.part=p.parts.includes(p.part)?p.part:0;
  p.trophies=CUPS.map((_,i)=>[1,2,3].includes(p.trophies?.[i])?p.trophies[i]:0);
  p.cups=map(p.cups);
  p.cup=Number.isInteger(p.cup)&&CUPS[p.cup]?p.cup:0;
  return p;
}
export function equip(p,category,index) {
  const item=(category==='model'?MODELS:PARTS)[index], list=p[category+'s'];
  if (!item) return false;
  if (!list.includes(index)) {
    if (p.coins<item.cost) return false;
    list.push(index);
    p.coins-=item.cost;
  }
  p[category]=index;
  return true;
}
export function buildSpec(model,tune,part,weather) {
  const base=MODELS[model];
  const traction=model===2?1:[1,.9,.82][weather];
  return {
    speed:base.speed*tune.speed,
    accel:base.accel*tune.accel*(part===1?1.12:1),
    grip:base.grip*tune.grip*(part===2?1.12:1)*traction,
    mass:base.mass, slip:base.slip/traction,
    boost:part===3?1.35:1, offroad:model===2
  };
}
export function series(p,mode,cup=p.cup) {
  const data=p.cups[mode+'-'+cup];
  if (data && [1,2].includes(data.stage) && Array.isArray(data.scores) && data.scores.length===8 &&
      data.scores.every(n=>Number.isInteger(n)&&n>=0&&n<=data.stage*15)) return data;
  return {stage:0,scores:Array(8).fill(0)};
}
// Offer a saved itinerary without changing the selected event or player count.
export function pendingCup(p,mode) {
  const ids=[p.cup,...CUPS.map((_,i)=>i).filter(i=>i!==p.cup)];
  for(const players of [mode,mode==='1p'?'2p':'1p']){
    for(const cup of ids){
      const {stage}=series(p,players,cup);
      if(stage)return {players,cup,stage};
    }
  }
  return null;
}
// Keep the same grid numbers throughout a cup. Ties go to the better last finish.
export function scoreStage(p,mode,ranks) {
  const key=mode+'-'+p.cup, cup=CUPS[p.cup];
  const {stage,scores}=series(p,mode);
  const board=scores.map((score,i)=>({id:i,rank:ranks[i],points:POINTS[ranks[i]-1],total:score+POINTS[ranks[i]-1]}));
  p.cups[key]={stage:stage+1,scores:board.map(row=>row.total)};
  board.sort((a,b)=>b.total-a.total||a.rank-b.rank);
  const place=board.findIndex(row=>row.id<(mode==='2p'?2:1))+1;
  const done=stage+1===cup.tracks.length;
  let bonus=0,prize='';
  if(done){
    delete p.cups[key];
    bonus=[0,70,50,35][place]??15;
    p.coins+=bonus;
    if(place<=3) {
      if (!p.trophies[p.cup]) prize=cup.prize;
      p.trophies[p.cup]=Math.min(p.trophies[p.cup]||4,place);
    }
  }
  return {board,stage,place,done,bonus,prize};
}
