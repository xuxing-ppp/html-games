/* The fellowship and dream controls use the original board, hand and previews.
   Only the personal records of solved studies are kept outside the journey. */
'use strict';
const Ink=(()=>{
const F=Gambit.guild,Dream=XQDreams,recordKey='xiangqi-btr-dreams-v1';
const best=Array(Dream.scenes.length).fill(0);
let history=[],hint=0;
try{
  const data=JSON.parse(localStorage.getItem(recordKey));
  Dream.scenes.forEach((d,i)=>{if(Number.isInteger(data?.[i])&&data[i]>=1&&data[i]<=d.limit)best[i]=data[i];});
}catch{}
function markSolved(){
  const {id,left}=state.dream,steps=Dream.scenes[id].limit-left;
  if(!best[id]||best[id]>steps){
    best[id]=steps;
    try{localStorage.setItem(recordKey,JSON.stringify(best));}catch{toast('本次解局仅在当前页面保留');}
  }
}
function spiritPaper(u,ghost){
  return `<span data-unit="${u.id}" class="paper-soul ${u.acted?'faded':''} ${ghost?'ghost':''}"><svg viewBox="0 0 100 100" aria-hidden="true">
    <path fill="#211f18" opacity=".4" d="M8 79 43 92 99 82 84 95 28 98Z"/>
    <path fill="#13534c" stroke="#f8e4af" stroke-width="2" d="M51 3 83 16 96 47 84 80 52 95 19 81 4 48 19 15Z"/>
    <path stroke="#93e9c7" fill="none" stroke-width="2" d="M50 10 78 21 89 47 77 75 51 87 24 75 12 48 24 21Z"/>
    <path fill="#83d4b9" opacity=".18" d="M51 3 49 94 19 81 4 48 19 15Z"/>
    <text x="50" y="66" text-anchor="middle" font-size="53" fill="#fff0c2">${F.TYPES[u.soul].name}</text></svg>${u.acted?'<i>✓</i>':''}</span>`;
}
const lore=`<div class="soul-lore">
  <p><b>收魂</b>　击败一类敌棋并获胜，即可收服。精英能留下两种棋魂。第一只馬魂随灯同行。</p>
  <p><b>唤魂</b>　每魂每战一次。点左栏棋魂，落到灯两格内的空地。棋魂有1点生命，能堵腿、挡車、作炮架，也会被己方误伤。回合末散去。</p>
  <p><b>出手</b>　点青色棋魂，免费走一步或花1气攻击一次。两魂都能打到同一个目标时，各加2伤。砲借棋魂作架时改加3伤。</p></div>`;
function artInfo(){
  const a=F.art(state);
  return a?a.text+({ward:'。另获4盾',edge:'。伤害再加2'}[state.guild.book]||''):'';
}
function storyStage(g){
  if(!F.unlocked(state))return '首胜后拜师';
  if(!g.master)return '江湖奇遇 · 拜师';
  if(g.duel===''||g.duel==='missed')return '江湖奇遇 · 恩怨';
  if(g.duel==='pending'||g.duel==='active')return '宿敌 · 玄鸦';
  return g.book?'师门秘籍':g.uses>=2?'秘籍 · 选一卷':'秘籍 · '+g.uses+'/2';
}
function guildBar(){
  const g=F.roster(state);
  return `<div class="guild-bar"><button data-action="roster">${icon('knight')}棋魂 <b>${g.squad.map(k=>F.TYPES[k].name).join(' ')||'待选'}</b></button><button data-action="tale" ${F.unlocked(state)?'':'disabled'}>${icon('stack')}${storyStage(g)}${F.unlocked(state)?' ↗':''}</button></div>`;
}
function rewardBar(){
  const r=state.reward;
  if(!r.caught)return '';
  const g=F.roster(state),who=r.caught.map(k=>F.TYPES[k].name).join('、');
  return `<div class="reward-souls">${r.grudge?'<b>'+(r.grudge==='won'?'玄鸦败退 · 夺回秘籍':'玄鸦逃脱 · 可再约战')+'</b>':''}
   ${who?btn('收服 '+who+' · 调整随行','roster'):''}
   ${!g.book?btn(storyStage(g)+' ↗','tale'):''}</div>`;
}
function rosterModal(){
  const g=F.roster(state),mutable=['map','reward'].includes(state.phase);
  return modal('随行棋魂　'+g.squad.length+' / 3',`
  <div class="soul-gallery">${Object.entries(F.TYPES).map(([key,t])=>{
    const on=g.squad.includes(key),have=g.owned.includes(key);
    return `<button data-fellow="squad" data-key="${key}" aria-pressed="${on}" class="${have?'owned':''} ${on?'joined':''}" ${!mutable||!have?'disabled':''}>
    <span class="soul-seal">${t.name}</span><span><b>${on?'随行':have?'待命':'尚未收服'} · ${t.damage}伤</b><small>${t.rule}</small></span></button>`;
  }).join('')}</div>
  <div class="gallery-note">${mutable?'点已随行的棋魂可撤下，再选新伙伴。最多携带三枚。':state.dream?'本局棋魂固定，青色为友军。':'战斗中阵容锁定。战后或在舆图上可调整。'}</div>${lore}`,'fellow-modal');
}
function taleModal(){
  const g=F.roster(state),m=F.MASTERS[g.master],editable=['map','reward'].includes(state.phase);
  const choose=(label,action,key,locked=false)=>`<button class="btn" data-fellow="${action}" data-key="${key}" ${!editable||locked?'disabled':''}>${label}</button>`;
  if(!m)return modal('芦花渡 · 风雨同舟',`
    <p class="tale-intro">两位异派高手在渡口避雨，都愿传你一招。船只能再载一人，此程只能拜一位师父。</p>
    <div class="master-rolls">${Object.entries(F.MASTERS).filter(([k])=>k!==state.school).map(([k,t])=>{
      const a=F.ARTS[F.pair(state.school,k)];
      return `<article class="master-scroll"><div class="master-mark">${D.schools[k].char}</div><h3>${t.title} · ${t.name}</h3><p>${t.quote}</p>
        <h4>${a.name}　<small>${D.schools[state.school].char} × ${D.schools[k].char}</small></h4>
        <p>${a.text}。</p>${choose('拜'+t.name+'为师','master',k)}</article>`;
    }).join('')}</div><p>打出一张本门或师门的牌，即可花1气施展合招。每战限一次。</p>`,'tale-modal');
  let tale='';
  if(!g.duel||g.duel==='missed'){
    tale=`<h3>不速之客</h3><p>${g.duel==='missed'?'玄鸦借乱脱身，仍将下卷攥在手里。':'黑衣人玄鸦劈手夺了秘籍下卷。'}「替你师父还清旧债，或是阵前见个高低！」</p>
      <p>约战后，玄鸦附身下一战的金圈阵眼，额外获得5点生命与2点初始护盾。击败他并获胜才能夺回秘籍。若以任务取胜漏过他，战后仍可再约。</p>
      ${choose('结仇 · 下一战夺书','duel','pending')}${choose('和解 · 付30金取书','duel','peace',state.gold<30)}`;
  }else if(['pending','active'].includes(g.duel)){
    tale='<h3>玄鸦战书</h3><p>先破金圈。宿敌已附身阵眼，额外获得5点生命与2点初始护盾。击败他并赢得本战，取回秘籍下卷。</p>';
  }else if(!g.book){
    tale=`<h3>${g.duel==='won'?'败敌夺书':'冰释前嫌'} · 秘籍下卷</h3><p>施展两次合招后，任选一页练成。本程只能精研一页。已出招 ${Math.min(g.uses,2)} / 2 次。</p>
      ${choose('破军篇 · 合招伤害＋2','book','edge',g.uses<2)}${choose('护灯篇 · 合招护盾＋4','book','ward',g.uses<2)}`;
  }else tale='<h3>师门传承 · '+(g.book==='edge'?'破军篇':'护灯篇')+'</h3><p>下卷已练成。'+(g.duel==='won'?'玄鸦把黑羽留在船头，独自踏水而去。':'玄鸦还了书，也退下手上那枚旧掌门的扳指。')+'</p>';
  return modal(m.title+' · '+m.name,`<div class="tale-sheet"><div class="master-mark">${D.schools[g.master].char}</div><p>「${m.verse}」</p>
    <h4>合招 · ${F.art(state).name}</h4><p>${artInfo()}。打出本门或师门的牌后可用，1气，每战一次。</p>${tale}</div>`,'tale-modal');
}
function select(key){
  if(state.phase!=='battle'||state.dream?.left===0)return;
  previewMode=false;forecastIndex=-1;focused=null;inspectTopic=null;inspectCell=null;preview=null;previewCell=null;
  selection=selection===key?null:key;
  render();
}
// Use simulated moves, since crossing the river can cost the last qi.
let opening=null;
function planOpening(){
  opening=null;
  if(busy||previewMode||state.chapter!==1||state.completed||state.turn!==1||!state.circle||state.tutorial||state.dream)return;
  const g=state.guild;
  opening={lamps:new Set(),direct:false};
  if(!g.squad.includes('knight')||state.circle.called.includes('knight')||!state.energy)return;
  const canStrike=s=>G.targets(s,'soul:knight').some(q=>F.prospects(s,'knight',q).length);
  opening.direct=canStrike(state);
  if(opening.direct)return 'summon';
  if(!state.freeMove)return;
  for(const q of G.targets(state,'beaconMove')){
    const next=G.act(state,'beaconMove',q.x,q.y).state;
    if(next.hero.hp===state.hero.hp&&canStrike(next)&&G.forecast(next,false).loss<=getForecast().loss)
      opening.lamps.add(q.y*state.width+q.x);
  }
  if(opening.lamps.size)return 'move-lamp';
}
function firstMove(){
  if(!opening)return '';
  if(opening.direct)return '<b>馬魂能出击</b>点左侧「唤馬」，再点「可击」格。落子免费，留1气攻击。';
  if(opening.lamps.size)return '<b>迁灯引馬</b>点灯，再点「引馬」格。灯靠近敌棋，馬魂就能出击。';
  const horse=F.piece(state,'knight');
  if(horse&&!horse.acted&&G.targets(state,'soul:knight').length)return '<b>馬魂还可行动</b>点青色的馬看落点。它会在本回合末散去。';
  if(!state.energy&&!state.freeMove)return '<b>气已用尽</b>看左下角预计失血。没有要出的零费牌，就可以结束回合。';
  return state.freeMove?'<b>侠与灯共用生命</b>点侠行步，或点灯迁灯。两者每回合共用一次。':'<b>轮到手牌</b>悬停看牌，点击出招。牌角数字是耗气数。结束回合后敌棋行动。';
}
function handTools(){
  const c=state.circle;
  if(!c||state.tutorial)return '';
  const roster=state.guild.squad.map(k=>{
    const a=F.TYPES[k],u=F.piece(state,k),ready=!c.called.includes(k),spent=!ready&&(!u||u.acted);
    const help=ready?'点灯两格内的空地，免费唤魂':spent?'已行动':a.rule+' · 攻击1气，移步免费';
    const solo=ready&&state.guild.squad.length===1;
    return `<button data-spirit="soul:${k}" aria-label="${a.name}魂 · ${help}" data-tip="${a.name} · ${a.damage}伤 · ${help}" class="${selection==='soul:'+k?'chosen':''} ${k==='knight'&&opening?.direct&&!state.dream?'invite':''}" ${busy||spent?'disabled':''}>${ready?'<span>唤</span>':''}<b>${a.name}</b>${solo?'<small>免费</small>':ready?'':'<span>'+(spent?'已用':'出手')+'</span>'}</button>`;
  }).join('');
  const a=F.art(state),ready=c.ready&&!c.spent;
  return `${roster?`<div class="circle-tray"><button class="circle-open" data-action="roster" aria-label="棋魂规则">棋魂</button>${roster}</div>`:''}
    ${a?`<button data-spirit="fusion" data-tip="${artInfo()}。出本门或师门的牌后，1气施展一次。" class="art-button ${ready?'ready':''} ${selection==='fusion'?'chosen':''}" ${busy||c.spent?'disabled':''}>${icon('burst')}${a.name}<small>${c.spent?'已用':ready?'1气':'出'+D.schools[state.school].char+'或'+D.schools[state.guild.master].char+'招'}</small></button>`:''}`;
}
function advice(){
  const k=F.soulKey(selection),a=F.TYPES[k];
  if(a){
    const qs=G.targets(state,selection),u=F.piece(state,k);
    if(!u){
      const cast=qs.some(q=>F.prospects(state,k,q).length);
      const note=!qs.length?'灯旁没有空位。':cast?'点「可击」格落子，再点亮起的敌棋，花1气攻击。':
        opening?.lamps.size&&!state.dream?'此处够不到敌棋。先点灯，迁到「引馬」格。':!state.energy?'气已用尽，落子后只能移步或挡路。':
        '灯旁暂时打不到敌棋。可落子挡路，或留到下回合。';
      return `<b>唤${a.name}魂 · 每战一次</b>${note}回合末散去。`;
    }
    const strike=qs.some(q=>G.at(state,q.x,q.y)),step=qs.some(q=>!G.at(state,q.x,q.y));
    const note=strike?'点亮起的目标，花1气攻击。'+(step?'也可改走一步。':''):step?'点亮格免费移步。':'暂无可走的格子，改选其他招式。';
    return `<b>${a.name} · ${strike?a.damage+'伤':state.energy?'暂无攻击目标':'气不足'}</b>${a.rule}。${note}`;
  }
  if(selection==='fusion'){
    const example=state.hand.find(c=>[state.school,state.guild.master].includes(D.cards[c.key].school));
    const next=!state.circle.ready?'先出'+(example?'「'+D.cards[example.key].name+'」等本门或师门招式':'本门或师门牌')+'。':
      !state.energy?'还需1气。':G.targets(state,selection).length?'点亮起的敌棋出招。':'暂无目标，靠近敌棋再试。';
    return `<b>${F.art(state).name} · 1气</b>${next}${artInfo()}。`;
  }
  if(state.dream)return '';
  if(selection==='beaconMove')return opening?.lamps.size?'<b>迁灯引馬</b>点「引馬」格。接着在灯两格内唤馬，能直接攻敌。':'<b>迁灯 · 两步内</b>点亮格移动命灯。与行步共用一次，灯旁两格内可以唤魂。';
  if(selection==='move')return '<b>行步 · 一格</b>点亮格移动侠。与迁灯共用一次，走桥渡河不花气。';
  if(typeof selection==='number'){
    const card=state.hand[selection],def=G.cardInfo(card,state);
    const note=def.actualCost>state.energy?'气不足，换一招。':G.targets(state,selection).length?'点亮格出招。':'没有目标，换招或先移动。';
    return `<b>${def.name} · ${def.actualCost}气</b>${note}${cardText(card)}`;
  }
  return '';
}
function inspect(){
  if(busy||previewMode)return '';
  const label=advice();
  if(label)return `<div class="ink-advice">${label}</div>`;
  if(state.circle?.rival&&!state.circle.avenged&&!focused&&inspectCell===null)return '<div class="ink-advice"><b>玄鸦赴约</b>击败标「仇」的阵眼并赢得本战，夺回秘籍。</div>';
  if(selection!==null)return '';
  const event=state.events.find(e=>e.type==='spirit');
  if(inspectCell!==null){
    const x=inspectCell%state.width,y=Math.floor(inspectCell/state.width);
    // On re-render the pointer is still above the cell just clicked. Keep
    // the result in view without hiding field effects or incoming damage.
    if(threatMap(getForecast().frames).has(inspectCell)||state.shrines?.some(q=>q.x===x&&q.y===y))return '';
    if(!(opening&&G.at(state,x,y)===state.beacon)&&!(event?.to.x===x&&event.to.y===y))return '';
  }
  let tip=firstMove();
  if(event?.damage){
    const hit=state.events.find(e=>e.type==='hit');
    if(hit)tip='<b>'+event.name+' · '+(hit.amount?hit.amount+'伤':'被格挡')+(hit.killed?' · 击破':'')+'</b>'+
      (event.combo==='马架重炮'?'借馬作架，多打3伤。':event.combo?'棋魂合击生效。':'')+
      (opening?'悬停看牌，点击出招。结束回合后敌棋行动。':'');
  }
  return tip?`<div class="ink-advice first-move">${tip}</div>`:'';
}
function chooseStory(action,key){
  const next=F.choose(state,action,key);
  if(next===state){if(action==='squad')toast('已携带三枚，先点随行棋魂撤下一枚');return;}
  commit(next);
  if(action==='master'||action==='book')sound.play('power');
  else sound.play('place');
}
function openDream(id){
  state=Dream.create(id);
  screen='game';overlay=null;history=[];hint=0;resetView();
  render();
}
function dreamLibrary(){
  return modal('九局残局　'+best.filter(Boolean).length+' / 9',`<div class="dream-list">${Dream.scenes.map((d,i)=>
    `<button data-dream="${i}" class="${i===state.dream.id?'current':''}"><small>第${i+1}局 · ${d.limit}步</small><b>${d.name}</b><span>${best[i]?'✓ 已破 · '+best[i]+'步':'入局 →'}</span></button>`).join('')}</div><p>九局均可直接挑战。只记录最少步数，与江湖旅程分开保存。</p>`,'dream-modal');
}
function dreamHeader(){
  const i=state.dream.id;
  return `<header class="topbar dream-header">${btn('← 返回标题','home')}<div>残局幻境 · 第${i+1}局</div><nav>${btn('选局 '+best.filter(Boolean).length+'/9','dream-list')}${tool('audio','sound','声音')}${tool('menu','pause','暂停')}</nav></header>`;
}
function solution(line){
  return line.map(([i,cell])=>(F.TYPES[F.soulKey(i)]?.name||D.cards[i]?.name||({move:'行步',beaconMove:'迁灯',ultimate:'掠影',fusion:F.art(state)?.name})[i])+' '+cell).join(' → ');
}
function riverNight(){
  // A cut-paper ferry in a pool of reflected lantern light.
  const reeds=Array.from({length:13},(_,i)=>{
    const x=i*12-35,y=137+Math.sin(i*5)*27;
    return `<path d="M${x} 209q${i*4-27} -56 ${i*2-8} ${y-209}q-14 26-3 31q3-16 2-26Z"/>`;
  }).join('');
  const ripples=Array.from({length:9},(_,i)=>{
    const x=148+Math.cos(i*1.9)*9,y=157+i*4,r=8+Math.sin(4*i)*4;
    return `<path d="M${x-r} ${y}l${r*2} ${Math.sin(i)}" stroke="#f2ad53" opacity="${.55-i*.05}"/>`;
  }).join('');
  return `<svg class="river-night" viewBox="0 0 350 210" aria-hidden="true"><defs>
    <linearGradient id="mist-bank" x2="0" y2="1"><stop stop-color="#406964"/><stop offset="1" stop-color="#203e3b" stop-opacity="0"/></linearGradient>
    <radialGradient id="lamplight"><stop stop-color="#ffc365"/><stop offset="1" stop-color="#ea8f20" stop-opacity="0"/></radialGradient>
  </defs>
  <circle cx="233" cy="73" r="38" fill="#f9d79a" opacity=".63"/>
  <path fill="url(#mist-bank)" d="M-8 95 28 66 41 73 46 66 63 72 78 35 105 4 116 0 127 12 137 46 157 59 166 87 180 73 197 82 216 72 246 92 262 61 267 65 288 39 303 35 325 63 344 56 368 102 368 160-8 160Z"/>
  <path fill="#1d3533" d="M0 105 82 67 108 84 119 80 154 108 198 94 252 109 300 73 322 81 353 71V129H0Z"/>
  <path fill="#5d9884" d="M-12 136Q72 105 223 125T380 127C193 131 72 124 0 184Z" opacity=".22"/>
  <g stroke="#a6bda0" stroke-width=".8" opacity=".56" fill="none">
    <path d="m116 1-13 48-17 9 14-4-8 22m204-36-6 19-16 26m-147 17-28 3m94 7-114 3m114 18 149-2m-35 37h-99m57-10 71-2m-258-8 37-3"/>
    <path d="M53 135h60m117 3 90 3m-240 25 44-3m48 29 92-2m-65-17 122-2"/>
  </g>
  <g class="ferry-birds" fill="#0b1918"><path d="m170 29 11 5 21-11-21 17Z M208 49l6 2 10-8-10 13Z M232 41l4 2 6-5-6 9Z"/></g>
  <g class="ferry-sail">
   <g fill="#101e1c"><path d="M92 137q84 16 146-4l-23 19-99 1ZM159 145q1-36 28-31l17 2 6 28Z"/>
   <path d="m115 144 7-27 7-1 7 28Zm-2-25 13-9 12 9Z"/>
   <path stroke="#101e1c" stroke-width="2" d="m94 169 56-64m-12 36v-36h16"/>
   <path stroke="#9b8864" fill="none" d="M163 120q22-6 21 21m7-26q7 9 7 25m-98 1 47 7 51-1"/></g>
   <circle cx="150" cy="115" r="19" fill="url(#lamplight)" class="ferry-glow"/>
   <path fill="#f6c65d" d="M147 107h6l2 5-2 8h-6l-2-8Z"/>
  </g>
  <g class="ferry-glow">${ripples}</g>
  <g fill="#0c1a19">${reeds}<path d="M0 153q56 39 130 52L0 209Z"/></g></svg>`;
}
function studyGuide(){
  if(state.dream.id===0){
    const horse=F.piece(state,'knight'),cannon=F.piece(state,'cannon');
    if(cannon.acted||horse.acted&&!G.targets(state,'soul:cannon').some(q=>G.enemyAt(state,q.x,q.y)))
      return '这一步还没架好砲。点「撤一步」，让馬跳到砲与将之间。';
    if(horse.acted)return '馬已搭好炮架。点青色砲，再点亮起的将军，隔马多打3伤。';
    return selection==='soul:knight'?'馬走日。找一个亮格，让馬跳到砲和将军中间。':'先点青色的馬，跳到砲和将军之间。';
  }
  return selection===null?'选左侧招式或青色棋魂，点亮格出手。':typeof selection==='number'?cardText(state.hand[selection]):'点棋盘上高亮的落点。';
}
function dreamBattle(){
  const {id,left}=state.dream,d=Dream.scenes[id],done=state.phase==='solved',over=done||!left||state.phase==='defeat';
  const meters=`<div class="dream-meters"><b>${icon('energy')}${state.energy} 气</b>${state.momentum?`<span>势 ${state.momentum}</span>`:''}<span>余 ${left} 步</span></div>`;
  const tools=(d.moves||[]).map(k=>btn(({move:'行步',beaconMove:'迁灯',ultimate:'掠影 · 3势'})[k],k,selection===k?'selected':'',busy||over||!G.targets(state,k).length?'disabled':'')).join('');
  const result=done?`<div class="ink-success"><b>破局</b><p>${d.limit-left}步完成 · 最佳${best[id]}步</p></div>${id===Dream.scenes.length-1?btn('查看九局','dream-list','end-button primary'):btn('下一局 →','dream-next','end-button primary')}`:
    over?`<div class="ink-success miss"><b>${state.phase==='defeat'?'灯灭':'步尽'}</b><p>撤一步试试另一条路。</p></div>`:'';
  const guide=over?'':id===0?studyGuide():advice()||studyGuide();
  return `<main class="battle-layout dream-board">${scenery(state.chapter)}
    <aside class="player-panel">${meters}
      ${over?result:`${handTools()}<div class="dream-moves">${tools}</div>
      ${state.hand.length?`<div class="hand-grid">${state.hand.map((c,i)=>card(c,i)).join('')}</div>`:''}
      <div class="ink-advice">${guide}</div><div class="preview-result" id="preview-result" role="status"></div>`}
      ${!state.hand.length?riverNight():''}<div class="study-controls">${btn('撤一步','dream-undo','',history.length?'':'disabled')}${btn('重开','dream-reset')}</div>
    </aside>
    <section class="battle-center"><div class="board-heading"><span>一回合 · 只剩1点生命</span><span>击败全部敌棋</span></div><div class="board-host" id="board-host">${board()}</div>
      <div class="board-footer">侠与灯相距${G.dist(state.hero,state.beacon)}格 · 最多3格</div></section>
    <aside class="enemy-panel dream-scroll"><div class="dream-verse"><small>第${id+1}局　限${d.limit}步</small><h2>${d.name}</h2>
      <p>${d.brief}</p></div>
      ${hint?`<div class="dream-hint">${d.hint}${hint>1?`<b>一种解法</b>${solution(d.line)}<small>从开局开始，横向 A 至 G，纵向 1 至 8。</small>`:''}</div>`:''}
      <div class="hint-buttons">${btn(hint===0?'取提示':hint===1?'看解法':'收起提示','dream-hint')}${btn('棋魂规则','roster')}</div>
      <div class="enemy-queue">${queue()}</div>
      <div class="inspect-panel">${done?'<div class="ink-advice"><b>本局着法</b>'+solution(history.map(h=>h.move))+'</div>':inspector()}</div>
    </aside></main>`;
}
function targetMark(s,index,x,y){
  if(!s.dream&&index==='beaconMove'&&opening?.lamps.has(y*s.width+x))return '<i class="strike-note lamp-step">引馬</i>';
  const type=F.soulKey(index);
  if(!type)return '';
  if(!F.piece(s,type)){
    const hits=F.prospects(s,type,{x,y});
    return hits.length?'<i class="strike-note">可击</i>':'';
  }
  const p=F.plan(s,index,x,y);
  return p.kind==='strike'?'<i class="strike-note">'+(!p.combo?'击':p.combo==='双照'?'双照':p.combo.includes('炮')?'架炮':'夹击')+'</i>':'';
}
function dreamCell(i){
  if(!state.dream)return '';
  const q=G.coord(i%state.width,Math.floor(i/state.width)); // col / row labels along the board's outer edge
  return `${i<state.width?`<i class="coord-x">${q[0]}</i>`:''}${i%state.width===0?`<i class="coord-y">${Math.floor(i/state.width)+1}</i>`:''}`;
}
function action(d){
  if(d.fellow){chooseStory(d.fellow,d.key);return true;}
  if(d.spirit){select(d.spirit);return true;}
  if(d.dream!==undefined){openDream(+d.dream);return true;}
  switch(d.action){
    case 'tale':case 'roster':case 'dream-list':overlay=d.action;render();return true;
    case 'dream':openDream(Math.max(0,best.findIndex(n=>!n)));return true;
    case 'dream-reset':openDream(state.dream.id);return true;
    case 'dream-next':openDream(state.dream.id+1);return true;
    case 'dream-hint':hint=(hint+1)%3;render();return true;
    case 'dream-undo':if(history.length){state=history.pop().before;resetView();render();}return true;
    default:return false;
  }
}
function selectPiece(i){
  if(state.phase!=='battle'||previewMode||state.dream?.left===0)return false;
  const u=G.at(state,i%state.width,Math.floor(i/state.width));
  if(!u||u.kind!=='spirit'||selection!==null&&!F.special(selection))return false;
  if(u.acted)toast('本魂已行动，仍可助攻、挡路或作炮架');
  else select('soul:'+u.soul);
  return true;
}
function remember(before,after,index,x,y){
  if(!after.dream)return;
  const key=typeof index==='number'?before.hand[index].key:index;
  history.push({before,move:[key,G.coord(x,y)]});
  if(after.phase==='solved')markSolved();
}
function previewPath(host,svg,geo,events){
  const p=events.find(e=>e.type==='spirit');
  if(!p)return;
  const lines=[[p.from,p.to],...(p.ally?[[p.ally,p.to]]:[])];
  if(p.kind==='summon'){
    for(const e of F.prospects(state,p.soul,p.to))lines.push([p.to,e]);
  }
  svg?.insertAdjacentHTML('beforeend',lines.map(([a,b])=>`<path class="ink-line preview-route" d="M${geo.point(a)}L${geo.point(b)}"/>`).join(''));
  if(p.kind==='summon')host.querySelector(`[data-cell="${p.to.y*state.width+p.to.x}"]`)?.insertAdjacentHTML('beforeend',`<span class="projected">${spiritPaper({id:'call',soul:p.soul},true)}</span>`);
}
function effect(events,layer,geo,before){
  const p=events.find(e=>e.type==='spirit'),ultimate=events.find(e=>e.type==='ultimate');
  if(settings.reduced||!p&&!ultimate)return;
  const big=ultimate||p.kind==='fusion'||p.combo;
  const name=ultimate?D.schools[ultimate.school].ultimate:p.name;
  const end=p?.to||events.find(e=>e.type==='hit')?.at||state.hero;
  const a=geo.center(p?.from||before.hero),b=geo.center(end);
  const arc=Math.min(a.y,b.y)-Math.min(160,Math.abs(a.x-b.x)*.35+50);
  const dust=Array.from({length:18},(_,i)=>{
    const v=i*2.4,r=32+i*3;
    return `<circle fill="${i%3?'#183d37':'#ba4330'}" cx="${Math.cos(v)*r}" cy="${Math.sin(v)*r}" r="${2+i%5}"/>`;
  }).join('');
  layer.insertAdjacentHTML('beforeend',`<svg class="ink-splash" viewBox="0 0 ${state.width*100} ${geo.height}" style="--speed:${settings.speed}">
    <path class="wash" pathLength="1" d="M${a.x} ${a.y} Q${(a.x+b.x)/2} ${arc} ${b.x} ${b.y}"/>
    <path class="wash fine" pathLength="1" d="M${a.x} ${a.y} Q${(a.x+b.x)/2} ${arc-24} ${b.x} ${b.y}"/>
    <g transform="translate(${b.x} ${b.y})"><g class="ink-drops">${dust}<path fill="none" stroke="#20372a" stroke-width="8" d="M-45 26A56 52 0 1 1 34 44M-27 56A60 61 0 0 1 -44 -42"/></g></g>
    </svg>${big?`<div class="brush-title" style="--speed:${settings.speed}"><svg viewBox="0 0 600 108" preserveAspectRatio="none"><path fill="#102924" d="M3 61 42 40 33 33 166 23 222 4 535 8 490 19 594 22 539 45 574 52 487 56 540 59 444 77 475 81 134 98 170 87 16 91 66 69Z"/><path fill="#689487" d="m18 90 96-78 22 24L161 7l17 41 32 12-71-6-32 7zM431 70l80-42 30 25z"/></svg><b>${name}</b></div>`:''}`);
}
return {riverNight,spiritPaper,artInfo,guildBar,rewardBar,taleModal,rosterModal,lore,planOpening,handTools,inspect,action,selectPiece,
  dreamHeader,dreamBattle,dreamLibrary,dreamCell,targetMark,remember,previewPath,effect};
})();
