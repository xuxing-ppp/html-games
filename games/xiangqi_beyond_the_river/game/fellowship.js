/* Chess spirits are one-round paper pieces. Occupancy, enemy attacks and props
   all use the same board. Only the player's formation and story survive a fight. */
(function(root){
'use strict';
const TYPES={
  knight:{name:'馬',rule:'走日，马腿不能有阻挡',damage:6},
  cannon:{name:'砲',rule:'直行，攻击须隔一子。借棋魂作架再加3伤',damage:7},
  rook:{name:'車',rule:'横竖直行，不能越子',damage:5},
  pawn:{name:'卒',rule:'向上一格，过河后也可横走，伤害加3',damage:5},
  advisor:{name:'士',rule:'斜走一格，移步或击敌都护盾3',damage:4},
  elephant:{name:'象',rule:'斜走两格，不过河，不塞眼。命中定身',damage:6}
};
const MASTERS={
  sword:{name:'叶归舟',title:'渡口剑客',quote:'船人挑起篙头，落水的一叶芦苇已分成七截。',verse:'教你把一寸内劲送到三步外，隔河也能出剑。'},
  palm:{name:'石九娘',title:'守桥人',quote:'她一掌托住塌下的桥柱，腾出另一只手，朝你招了招。',verse:'借敌的来势发力，叫他自己撞上这座山。'},
  finger:{name:'林听雨',title:'游方医师',quote:'老医师闭着眼，隔帘弹出一针。屋角的铜铃忽然不响了。',verse:'我听得见脉搏。你若也听见，便能认准破绽。'}
};
const ARTS={
  'palm-sword':{name:'长虹推浪',text:'直线三格，伤5，推两格。可撞壁、推下裂隙',damage:5},
  'finger-sword':{name:'飞燕穿穴',text:'三格内穿盾伤5。本回合主动移动后再加2伤。引爆穴印',damage:5},
  'finger-palm':{name:'擒龙锁脉',text:'直线三格，伤5。向自己拉一格并定身，引爆穴印',damage:5}
};
const pair=(a,b)=>[a,b].sort().join('-');
const fresh=()=>({owned:['knight'],squad:['knight'],master:null,duel:'',uses:0,book:''});
const roster=s=>s.guild||fresh();
const piece=(s,type)=>s.props.find(p=>p.hp>0&&p.kind==='spirit'&&p.soul===type);
const art=s=>ARTS[pair(s.school,s.guild?.master)];
const unlocked=s=>s.completed>0||s.phase==='reward';
const soulKey=index=>typeof index==='string'&&index.startsWith('soul:')?index.slice(5):'';
const special=index=>index==='fusion'||!!soulKey(index);
const point=({x,y})=>({x,y});
const contains=(list,t)=>Array.isArray(list)&&list.length<=t&&new Set(list).size===list.length&&list.every(k=>typeof k==='string'&&Object.hasOwn(TYPES,k));

function create(G){
  function valid(s){
    const g=s.guild,c=s.circle;
    if(s.dream)return false;
    if(g===undefined)return c===undefined&&!s.props.some(p=>p.kind==='spirit');
    if(s.reward?.caught!==undefined&&!contains(s.reward.caught,6))return false;
    if(!g||!contains(g.owned,6)||!contains(g.squad,3)||!g.squad.every(k=>g.owned.includes(k)))return false;
    if(g.master!==null&&(typeof g.master!=='string'||!art(s))||!['','pending','active','won','missed','peace'].includes(g.duel)||
      !Number.isInteger(g.uses)||g.uses<0||!['','edge','ward'].includes(g.book))return false;
    if(g.book&&(!['won','peace'].includes(g.duel)||g.uses<2)||!g.master&&(g.uses||g.duel))return false;
    if(c&&(!contains(c.called,3)||!contains(c.caught,6)||typeof c.ready!=='boolean'||typeof c.spent!=='boolean'))return false;
    return s.props.filter(p=>p.kind==='spirit').every(p=>c?.called.includes(p.soul)&&p.ttl===1);
  }
  // All choices are voluntary. A legacy run gets its first spirit lazily.
  function choose(s,action,key){
    if(!['reward','map'].includes(s.phase)||s.tutorial||s.dream)return s;
    const n=G.clone(s),g=n.guild??=fresh();
    if(action==='squad'){
      if(!g.owned.includes(key))return s;
      if(g.squad.includes(key))g.squad=g.squad.filter(k=>k!==key);
      else if(g.squad.length<3)g.squad.push(key);
      else return s;
    }else if(action==='master'&&unlocked(s)&&!g.master&&ARTS[pair(s.school,key)]){
      g.master=key;
    }else if(action==='duel'&&g.master&&['','missed'].includes(g.duel)&&['pending','peace'].includes(key)){
      if(key==='peace'){
        if(n.gold<30)return s;
        n.gold-=30;
      }
      g.duel=key;
    }else if(action==='book'&&['peace','won'].includes(g.duel)&&g.uses>=2&&!g.book&&['ward','edge'].includes(key)){
      g.book=key;
    }else return s;
    return n;
  }
  function start(s){
    if(s.tutorial&&!s.dream)return;
    const g=s.guild??=fresh();
    s.circle={called:[],caught:[],ready:false,spent:false};
    if(g.duel==='pending'){
      const enemy=s.enemies.find(e=>e.id===s.formation?.eye)||s.enemies[0];
      if(!enemy)return;
      g.duel='active';
      enemy.rival=true;
      enemy.hp+=5;enemy.maxHp+=5;enemy.shield+=2;
      s.circle.rival=enemy.id;
    }
  }
  function collect(s,dead){
    if(!s.circle||s.tutorial||s.dream)return;
    for(const e of dead){
      if(e.rival)s.circle.avenged=true;
      for(const k of G.parts(e))if(Object.hasOwn(TYPES,k)&&!s.guild.owned.includes(k)&&!s.circle.caught.includes(k))s.circle.caught.push(k);
    }
  }
  function reward(s){
    if(!s.circle)return;
    const c=s.circle,g=s.guild;
    s.reward.caught=c.caught;
    g.owned.push(...c.caught);
    for(const k of c.caught)if(g.squad.length<3)g.squad.push(k);
    if(g.duel==='active'){
      g.duel=c.avenged?'won':'missed';
      s.reward.grudge=g.duel;
    }
  }
  // Returns the actual screen as well as legality. A wall can stop a ray
  // but cannot double as a screen. Ignore no blockers, including human units.
  function geometry(s,u,q,attack){
    const dx=q.x-u.x,dy=q.y-u.y,x=Math.abs(dx),y=Math.abs(dy),sx=Math.sign(dx),sy=Math.sign(dy);
    const clear=(x,y)=>!G.wall(s,x,y)&&!G.at(s,x,y);
    switch(u.soul){
      case 'knight':
        return x*y===2&&clear(u.x+(x===2?sx:0),u.y+(y===2?sy:0));
      case 'advisor':return x===1&&y===1;
      case 'elephant':return x===2&&y===2&&!G.crosses(s,u,q)&&clear(u.x+sx,u.y+sy);
      case 'pawn':return dx===0&&dy===-1||G.bank(s,u)===0&&x===1&&!dy;
      case 'cannon':case 'rook':{
        if((x&&y)||!(x+y))return false;
        let screen=null;
        for(let i=1;i<x+y;i++){
          const a=u.x+i*sx,b=u.y+i*sy;
          if(G.wall(s,a,b))return false;
          const v=G.at(s,a,b);
          if(!v)continue;
          if(screen)return false;
          screen=v;
        }
        return attack&&u.soul==='cannon'?screen:!screen;
      }
      default:return false;
    }
  }
  function prospects(s,type,q){
    if(s.energy<1||s.dream?.left===1)return [];
    return s.enemies.filter(e=>geometry(s,{x:q.x,y:q.y,soul:type},e,true));
  }
  function plan(s,index,x,y){
    const c=s.circle,q={x,y},target=G.at(s,x,y),type=soulKey(index);
    if(!c||s.tutorial||s.phase!=='battle'||!G.inside(s,x,y))return {error:'无法落子'};
    if(index==='fusion'){
      const a=art(s),h=s.hero,t=G.enemyAt(s,x,y);
      if(!a||c.spent)return {error:'合招每战一次'};
      if(!c.ready)return {error:'先打出本门或师门的牌'};
      if(s.energy<1)return {error:'合招需要1气'};
      if(!t||G.dist(h,t)>3)return {error:'选择三格内的敌棋'};
      if(a!==ARTS['finger-sword']&&(x!==h.x&&y!==h.y||!geometry(s,{...h,soul:'rook'},t,true)))return {error:'需要直线无阻挡'};
      const bonus=a===ARTS['finger-sword']&&s.flags.moved?2:0;
      return {kind:'fusion',name:a.name,from:point(h),to:q,damage:a.damage+bonus+(s.guild.book==='edge'?2:0)};
    }
    if(!s.guild.squad.includes(type)||!s.beacon)return {error:'未携带此魂'};
    const u=piece(s,type),info=TYPES[type];
    if(!u){
      if(c.called.includes(type))return {error:'本战已唤过此魂'};
      if(target||G.tile(s,x,y)!=='floor'||G.dist(s.beacon,q)>2)return {error:'选灯两格内的空地'};
      return {kind:'summon',name:'唤'+info.name,from:point(s.beacon),to:q};
    }
    if(u.acted)return {error:'本魂已行动'};
    if(target&&!G.enemyAt(s,x,y)&&!['bomb','core','banner','breakwall','boulder','stone'].includes(target.kind))return {error:'选敌棋、棋具或空地'};
    if(!target&&G.tile(s,x,y)!=='floor')return {error:'移步须落在平地'};
    const line=geometry(s,u,q,!!target);
    if(!line)return {error:info.rule};
    const route={from:point(u),to:q};
    if(!target)return {...route,kind:'step',name:info.name+'移步'};
    if(s.energy<1)return {error:'攻击需1气，可免费移步'};
    const screen=line?.kind==='spirit'?line:null;
    const support=s.props.find(p=>p.kind==='spirit'&&p!==u&&p.hp>0&&geometry(s,p,q,true));
    const horse=screen?.soul==='knight';
    const combo=screen?(horse?'马架重炮':'架炮齐鸣'):support?
      ([type,support.soul].sort().join('-')==='knight-rook'?'车马夹击':'双照'):'';
    const bonus=screen?3:support?2:0;
    const damage=info.damage+bonus+(type==='pawn'&&G.bank(s,u)===0?3:0);
    return {...route,kind:'strike',name:combo||info.name+'击',combo,damage,ally:screen||support?point(screen||support):null};
  }
  function perform(s,index,x,y){
    const type=soulKey(index),p=plan(s,index,x,y),target=G.at(s,x,y);
    G.emit(s,'spirit',{...p,soul:type});
    if(p.kind==='fusion'){
      const a=art(s),h=s.hero;
      s.energy--;s.circle.spent=true;s.guild.uses++;
      if(s.guild.book==='ward')G.shield(s,4);
      const sword=a===ARTS['finger-sword'],pull=a===ARTS['finger-palm'];
      G.hit(s,target,p.damage,{card:true,school:pull||sword?'finger':'palm',ignoreShield:sword});
      if(!sword&&target.hp>0){
        const sign=pull?-1:1;
        if(!pull||G.dist(target,h)>1)G.pushUnit(s,target,sign*Math.sign(x-h.x),sign*Math.sign(y-h.y),pull?1:2);
        if(pull&&target.hp>0){target.rooted=true;G.emit(s,'root',{unit:target.id});}
      }
      return;
    }
    if(p.kind==='summon'){
      const u=G.putProp(s,'spirit',{x,y},1,1);
      Object.assign(u,{soul:type,acted:false,name:TYPES[type].name+'魂'});
      s.circle.called.push(type);
      return;
    }
    const u=piece(s,type);
    u.acted=true;
    if(type==='advisor')G.shield(s,3);
    if(p.kind==='step')G.moveUnit(s,u,{x,y});
    else {
      s.energy--;
      G.hit(s,target,p.damage,{source:u.id,cause:p.name});
      if(type==='elephant'&&target.hp>0&&G.enemyAt(s,x,y)){
        target.rooted=true;G.emit(s,'root',{unit:target.id});
      }
    }
  }
  return {TYPES,MASTERS,ARTS,pair,roster,unlocked,fresh,art,piece,soulKey,special,valid,choose,start,collect,reward,prospects,plan,perform};
}
if(typeof module!=='undefined'&&module.exports)module.exports=create;
root.XQFellowship=create;
})(typeof globalThis!=='undefined'?globalThis:this);
