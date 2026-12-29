/* Standalone one-turn studies. Each authored line is a possible solution,
   replayed by the rule tests. No scripted input or answer checks in combat. */
(function(root){
'use strict';
const node=typeof module!=='undefined'&&module.exports;
const G=node?require('./engine.js'):root.Gambit;
const scenes=[
  {
    name:'马架重炮',theme:1,school:'sword',energy:1,limit:2,
    brief:'借一枚青色棋魂作炮架，隔河击破将军。',hint:'砲和将同列。馬跳到这条线上，砲就能多打3伤。',
    hero:'E7',lamp:'E6',foes:[['king','D2',10]],souls:[['knight','B5'],['cannon','D7']],
    walls:['A2','G2','A6','G6'],pit:['F4'],
    line:[['soul:knight','D4'],['soul:cannon','D2']]
  },
  {
    name:'一箭双响',theme:2,school:'sword',energy:1,limit:2,
    brief:'两枚爆符各伤十字四邻。灯也怕火，点爆前先救灯。',hint:'穿云打到直线上第一个目标就停。灯要离开剑路，还得躲开两团火。',
    hero:'D6',lamp:'D5',foes:[['pawn','C3',4],['advisor','D2',4],['rook','E2',4]],
    props:[['bomb','D3'],['bomb','E3']],walls:['B3','F2','C6','F6'],cards:['cloud'],moves:['beaconMove'],
    line:[['beaconMove','E5'],['cloud','D3']]
  },
  {
    name:'车马夹击',theme:1,school:'sword',energy:2,limit:3,
    brief:'車、馬同时威胁同一枚敌棋，每次攻击加2伤。',hint:'灯压住了馬腿。把它迁到侧边。出手过的棋魂仍能助攻。',
    hero:'E6',lamp:'E4',foes:[['rook','D3',15]],souls:[['knight','E5'],['rook','A3']],moves:['beaconMove'],
    walls:['B5','G3','F7'],bridges:[2,4],
    line:[['beaconMove','F4'],['soul:rook','D3'],['soul:knight','D3']]
  },
  {
    name:'断桥横掌',theme:3,school:'palm',energy:2,limit:2,
    brief:'重甲敌棋血量远超出招上限。借桥头裂隙反杀。',hint:'翻浪能推两格。行步到敌棋正下方的桥头，再出手。',
    hero:'C5',lamp:'C6',foes:[['elephant','D4',22]],pit:['D2','B4','F4'],void:['A4','G4','A5','G5'],cards:['wave','push'],moves:['move'],
    line:[['move','D5'],['wave','D4']]
  },
  {
    name:'借灯点将',theme:1,school:'palm',energy:1,limit:3,
    brief:'还没有炮架。先迁灯，再从灯边唤来砲魂。',hint:'灯本身就能作架。把灯放在将军下方，再让砲落到灯下。',
    hero:'C6',lamp:'B5',foes:[['king','D1',7]],souls:[['cannon']],moves:['beaconMove'],walls:['B2','F2','B7','F7'],
    line:[['beaconMove','D5'],['soul:cannon','D6'],['soul:cannon','D1']]
  },
  {
    name:'风过铁关',theme:2,school:'sword',master:'palm',energy:2,limit:2,
    brief:'打出剑招，再接剑掌合招「长虹推浪」。',hint:'穿云和合招各打5。把車推过荆棘，正好补上最后3伤。',
    hero:'C6',lamp:'B6',foes:[['rook','C3',13]],spikes:['C2'],cards:['cloud','wind'],walls:['B3','D3','D4','E5'],
    line:[['cloud','C3'],['fusion','C3']]
  },
  {
    name:'一针破阵',theme:3,school:'finger',master:'sword',energy:2,limit:3,
    brief:'剑指合招穿透护盾，先用点穴指留下穴印。',hint:'合招在主动移动后加2伤。用定身触发留穴，最后一击消耗印记。',
    hero:'D6',lamp:'E6',foes:[['advisor','D3',9,6]],moves:['move'],cards:['root','seal'],void:['A3','G3','B4','F4','A5','G5'],
    line:[['move','D5'],['root','D3'],['fusion','D3']]
  },
  {
    name:'龙归深潭',theme:3,school:'palm',master:'finger',energy:3,limit:4,
    brief:'敌棋隔着裂隙守桥。借掌指合招将它拉入深潭。',hint:'先打出掌法拉近敌棋。再用合招拉到裂隙。砲魂旁缺一个炮架。',
    hero:'D6',lamp:'E6',foes:[['knight','D3',16],['pawn','F2',7]],cards:['hook'],pit:['D5'],walls:['A4','G4'],souls:[['cannon','F7']],moves:['beaconMove'],
    line:[['hook','D3'],['fusion','D4'],['beaconMove','F6'],['soul:cannon','F2']]
  },
  {
    name:'月下三影',theme:3,school:'sword',energy:1,limit:4,momentum:3,
    brief:'三势已满。绝技掠影落地时斩四邻，配合马架重炮清场。',hint:'先移灯腾出馬腿，再跳馬架砲。侠要落在两卒之间，绝技不能误伤炮架。',
    hero:'E6',lamp:'C5',foes:[['king','D2',10],['pawn','E4',4],['pawn','F5',4]],
    souls:[['knight','B5'],['cannon','D7']],moves:['ultimate','beaconMove'],void:['A2','G2','A6','G6'],walls:['B2','F2'],
    line:[['beaconMove','C6'],['soul:knight','D4'],['soul:cannon','D2'],['ultimate','E5']]
  }
];
const point=code=>({x:code.charCodeAt(0)-65,y:Number(code.slice(1))-1});
function create(id){
  const d=scenes[id];
  const s=G.newRun({seed:427+id,school:d.school});
  s.maps=[];s.chapter=d.theme;
  s.dream={id,left:d.limit,moves:[...(d.moves||[]),...(d.souls||[]).map(([type])=>'soul:'+type),...(d.master?['fusion']:[])]};
  s.phase='battle';s.turn=1;s.layout=d.name;s.bridges=d.bridges||[3];
  Object.assign(s.hero,point(d.hero),{hp:1,maxHp:1});
  s.beacon={id:'beacon',kind:'beacon',name:'命灯',...point(d.lamp),hp:1,maxHp:1,shield:0};
  s.energy=d.energy;s.momentum=d.momentum||0;
  s.deck=(d.cards||[]).map(k=>G.J.card(s,k));s.hand=G.clone(s.deck);
  s.guild.master=d.master||null;
  s.guild.squad=(d.souls||[]).map(([type])=>type);s.guild.owned=[...s.guild.squad];
  for(const tile of ['walls','pit','void','spikes'])for(const code of d[tile]||[]){
    const {x,y}=point(code),i=y*s.width+x;
    s.board[i]=tile==='walls'?'wall':tile;
    if(tile==='void')s.mask[i]=false;
  }
  for(const [kind,code,hp,shield=0] of d.foes){
    const {x,y}=point(code);
    s.enemies.push({...G.newEnemy(s,kind,x,y),hp,maxHp:hp,shield});
  }
  G.guild.start(s);
  function addProp(kind,name,code,hp,extra={}){
    s.props.push({id:'p'+s.serial++,kind,name,...point(code),hp,maxHp:hp,shield:0,ttl:1,...extra});
  }
  for(const [kind,code] of d.props||[])addProp(kind,G.D.props[kind].name,code,G.D.props[kind].hp);
  for(const [soul,code] of d.souls||[])if(code){
    addProp('spirit',G.guild.TYPES[soul].name+'魂',code,1,{soul,acted:false});
    s.circle.called.push(soul);
  }
  G.refresh(s,true);
  return s;
}
const api={create,scenes,point};
if(node)module.exports=api;
root.XQDreams=api;
})(typeof globalThis!=='undefined'?globalThis:this);
