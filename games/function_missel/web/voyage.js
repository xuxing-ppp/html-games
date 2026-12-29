// A single route over both score tables. A sortie played out of order still counts.
(function(root) {
  'use strict';
  const chapters=['星环外围','风暴带','星环核心','裂隙前哨','虫洞群岛','机神禁区'];
  const briefings=[
    '星光能穿透红色护盾。先为曙光号打通第一段航道。',
    '曙光号开始下潜。下一颗星在陨石下方。',
    '守门者挡住了去路，集齐三颗星才能击破它。',
    '穿过日冕之门。两个控制点能让导弹连续转弯。',
    '矿石堵死了航道。先炸开缺口，再发一枚导弹。',
    '风眼有巡逻机！避开它，或先集两星让曙光号反击。',
    '进入内环。拖动三个青点，带曙光号绕开巡逻机。',
    '沿碎石间的缝隙穿过回廊，留意巡逻机的位置。',
    '曙光号准备好掩护了。集齐三星打开裂隙入口。',
    '星环已突破。换上分裂弹，清除所有金色靶机。',
    '曙光号被困在矿井口。钻地弹可以连续穿透陨石。',
    '敌人躲在镜面背后。借反弹改变导弹方向。',
    '前哨已清空。试试把靠得很近的靶机一起吸走。',
    '越过前哨的碎石，点燃星群，让爆炸一路传递。',
    '找到返回家园的捷径了。沿青色虫洞跃迁。',
    '已进入机神禁区。借行星引力穿过最后的巡逻队。',
    '最后一道陨石带！调准发射时机，穿过移动的缺口。',
    '吞星机神挡在家门口。先打掉两翼，再摧毁反应堆。'
  ];
  const total=briefings.length;
  function progress(orbit,rift) {
    const scores=orbit.concat(rift), first=scores.indexOf(0);
    return {scores, next:first===-1?total:first, done:scores.filter(Boolean).length,
      stars:scores.reduce((sum,n)=>sum+n,0), complete:first===-1};
  }
  function number(g) {
    if(!g||g.edit||g.index<0) return -1;
    return g.index+(g.rift?Orbit.levels.length:0);
  }
  function title(n) {
    return (Orbit.levels[n]||Rift.missions[n-Orbit.levels.length]).name;
  }
  // A checkpoint is a small list of choices. Always rebuild the world from local
  // mission data. Never load a trajectory, a result or a mutable level from storage.
  function checkpoint(g) {
    const data={stage:number(g),attempts:g.attempts,handles:g.handles.slice()};
    if(g.rift) Object.assign(data,{phase:g.phase,ammo:g.ammo,forms:g.forms.slice(),timing:g.timing,
      remaining:g.items.map(o=>o.id)});
    else {
      data.broken=g.rocks.map(o=>!!o.broken);
      if(g.patrol) Object.assign(data,{patrolTime:g.patrol.time,repelled:g.patrol.down});
    }
    return data;
  }
  function restore(g,data) {
    const list=(a,length,test)=>Array.isArray(a)&&a.length===length&&a.every(test);
    const whole=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
    if(!data||data.stage!==number(g)||!whole(data.attempts,1e7)||
       !list(data.handles,g.handles.length,n=>Number.isFinite(n)&&Math.abs(n)<=10)) return false;
    if(g.rift) {
      if(!whole(data.phase,g.mission.boss?Rift.phases.length-1:0)||
        !whole(data.timing,99)||!g.mission.kit.includes(data.ammo)||
        !list(data.forms,3,n=>whole(n,Rift.forms.length-1))) return false;
      const items=Rift.objects(g.mission.boss?Rift.phases[data.phase].map:g.mission.map);
      if(!Array.isArray(data.remaining)||data.remaining.length>items.length||
        !data.remaining.every(id=>whole(id,items.length-1))) return false;
      const left=items.filter(o=>data.remaining.includes(o.id));
      if(!left.some(o=>o.kind===0)||items.some(o=>o.kind>1&&o.kind!==5&&!left.includes(o))) return false;
      Object.assign(g,{phase:data.phase,ammo:data.ammo,timing:data.timing,forms:data.forms.slice(),items:left});
    } else {
      if(!list(data.broken,g.rocks.length,b=>typeof b==='boolean')) return false;
      if(g.patrol && data.patrolTime!==undefined) {
        if(!Number.isFinite(data.patrolTime)||data.patrolTime<0||data.patrolTime>=g.patrol.period||
          typeof data.repelled!=='boolean'||(data.repelled&&!data.attempts))return false;
        g.patrol.time=data.patrolTime;g.patrol.down=data.repelled;
      }
      g.rocks.forEach((rock,i)=>rock.broken=data.broken[i]);
    }
    g.handles=data.handles.slice();
    g.attempts=data.attempts;
    (g.rift?Rift:Orbit).plan(g);
    return true;
  }

  // Optional flight references. Recheck them on the actual, possibly damaged
  // terrain: e.g. an earlier shot can remove a rock that was used to bank a shot.
  const references=[
    [0,[0,0,0]], [1,[0,4,4]], [2,[7,10,10]], [3,[0,0,0],0,1],
    [4,[9,-4,10]], [1,[-5,0,10]], [1,[-2,0,0],0,2], [0,[0,0,9],25],
    [0,[0,0,0],25], [3,[-8,-4,2]], [0,[-8,-4,6],20], [0,[-8,-4,-8]]
  ];
  function reference(g) {
    const tryShot=([ammo,handles,timing=0,form=0])=>{
      const config={ammo,handles,timing,forms:[0,form,0]};
      return Rift.plan({...g,...config}).targets?config:null;
    };
    if(g.index<0||g.edit) return null;
    const example=g.mission.boss?g.phase===2?11:g.phase===1?9:8:g.index;
    const shot=tryShot(references[example]);
    if(shot) return shot;
    if(example===9) return tryShot(references[10]);
    // A broken mirror bank or chain can leave isolated targets.
    for(const ammo of g.mission.kit) for(const height of [0,4,-4,8,-8,6,-6,2,-2,10,-10]) {
      const alternate=tryShot([ammo,[height,height,height]]);
      if(alternate) return alternate;
    }
    return null;
  }
  root.Voyage={chapters,briefings,total,progress,number,title,checkpoint,restore,reference};
  if(typeof module!=='undefined') module.exports=root.Voyage;
})(globalThis);
