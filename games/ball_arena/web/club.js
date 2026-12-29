(function(root){
'use strict';
const A=root.ArenaApp,L=root.ArenaLeague,F=root.ArenaForge,B=root.BallBattle;
const $=id=>document.getElementById(id),esc=A.esc,storage='ball-arena-club-v1';
const names=L.clubs,colors=['#ff8969','#71c8ff','#c28fff','#68e7bd'];
const random=()=>crypto.getRandomValues(new Uint32Array(1))[0];
let run=null;
try{run=L.restore(localStorage.getItem(storage));}catch{}
function save(){try{localStorage.setItem(storage,JSON.stringify(run));}catch{A.toast('浏览器未允许存档，联赛仅本次页面有效。');}}
const active=()=>run&&run===A.context?.league&&!A.replaying&&A.session&&!A.settled;
const card=id=>id==='forgeA'?F.definition(run.star,id):B.ballRegistry.get(id);
const teamName=ids=>ids.map(id=>esc(card(id).name)).join(' ＋ ');
const idsOf=t=>t.champions.map(i=>names[i]).join('、');
function badge(i){
 const color=colors[i];
 const symbol=['M6 12L20 20 34 12 28 26 20 34 12 26Z','M6 23Q11 12 20 20T34 16V23Q29 32 20 25T6 30Z','M20 9H29L23 18H29L13 34 17 24H11Z','M7 26L20 10 33 26 20 20Z'][i];
 return '<svg aria-hidden="true" viewBox="0 0 40 44"><path d="M2 4L20 1 38 4V24Q35 35 20 42Q6 36 2 24Z" fill="'+color+'20" stroke="'+color+'" stroke-width="2"/><path d="'+symbol+'" fill="'+color+'"/></svg>';
}
function ballButton(id,selected,rule){
 const info=card(id),level=run.levels[id]||0;
 return '<button class="pick-player" aria-pressed="'+selected+'" data-sign="'+id+'" '+(rule?'disabled':'')+'>'+
  '<canvas width="216" height="146"></canvas><span><b>'+esc(info.name)+'</b>'+
  '<small>'+(id==='forgeA'?'自创球':esc((ArenaTags[id]||[]).slice(0,2).join(' · ')||'普通'))+(level?' · +'+level*4+' 生命':'')+'</small></span></button>';
}
function gallery(){
 const cards=run.draft.map(id=>ballButton(id,run.signed.includes(id),false));
 const drafts=ArenaStudio.library;
 const choice=run.star?'已选 · '+esc(run.star.name):'从作品库签约';
 return '<div class="draft-board"><div class="pick-board">'+cards.join('')+'</div>'+
  '<aside class="contract"><h3>签约名单　'+run.signed.length+' / 3</h3><ol>'+[0,1,2].map(i=>'<li>'+(run.signed[i]?esc(card(run.signed[i]).name):'待签约')+'</li>').join('')+'</ol>'+
  '<label>自创球名额<select id="sign-star" '+(!drafts.length?'disabled':'')+'><option value="">'+choice+'</option>'+drafts.map((v,i)=>'<option value="'+i+'">'+esc(v.orb.name)+'</option>').join('')+'</select></label>'+
  (run.star&&!run.draft.includes('forgeA')?ballButton('forgeA',run.signed.includes('forgeA'),false):'<p>'+(drafts.length?'每队可签约一个自创球。':'在创造模式保存小球，就能带它参赛。')+'</p>')+'</aside></div>';
}
function standings(){
 const results=L.table(run).map((t,i)=>'<tr class="'+(t.id===0?'own':'')+'"><td>'+badge(t.id)+names[t.id]+'</td><td>'+t.w+' / '+t.d+' / '+t.l+'</td><td>'+(t.margin>0?'+':'')+t.margin+'</td><td>'+t.points+'</td></tr>');
 return '<section class="standings"><h3>联赛积分</h3><table><thead><tr><th>俱乐部</th><th>胜 / 平 / 负</th><th>净生命</th><th>积分</th></tr></thead><tbody>'+results.join('')+'</tbody></table>'+
  '<p>胜 3 分，平 1 分，负 0 分。同分比净剩余生命，仍相同则并列。</p></section>';
}
function league(){
 const done=run.results.length===3,locked=done||active();
 const title=done?'本届冠军 · '+idsOf(run.archive.at(-1)):'出战阵容 · 选 2 名';
 const rows=run.signed.map(id=>'<div class="training">'+ballButton(id,run.active.includes(id),locked)+
  '<button data-train="'+id+'" '+(locked||!run.points||run.levels[id]>=3?'disabled':'')+'>'+(run.levels[id]>=3?'已满级':'训练 +4')+'</button></div>');
 return '<div class="draft-board"><section class="club-team"><h3>'+title+'</h3>'+rows.join('')+
  '<p>训练点 '+run.points+' · 每点增加 4 点生命，最多三级。赛后获得一点，落败获得两点。</p></section>'+standings()+'</div>';
}
function report(){
 const draft=run.stage==='draft';
 const ours=draft?[...new Set([...run.draft,...(run.star?['forgeA']:[])])]:run.signed;
 function profiles(title,ids){
  return '<h3>'+title+'</h3>'+ids.map(id=>{
   const d=card(id),ability=ArenaDescriptions[id]?.detail||d.description;
   return '<article class="profile"><strong>'+esc(d.name)+'</strong>　生命 '+(d.stats.maxHp+(run.levels[id]||0)*4)+
    '　移速 '+d.stats.speed+'<p>'+esc(ability)+'</p></article>';
  }).join('');
 }
 const rivals=run.results.length<3?L.next(run):null;
 $('records-body').innerHTML=profiles(draft?'选秀名单':'赤隼',ours)+(rivals?profiles('下场对手 · '+names[rivals.b],rivals.state.right):'');
 showBook('球员情报');
}
function showBook(title){
 $('club-records').querySelector('h2').textContent=title;
 $('club-records').showModal();$('records-body').scrollTop=0;
}
function history(){
 const rivals=run.meetings.map((counts,i)=>({counts,i})).slice(1).sort((a,b)=>b.counts[2]-a.counts[2]||b.counts[0]-a.counts[0]);
 const all=rivals.map(({counts,i},n)=>'<p>'+badge(i)+names[i]+(n===0&&counts[2]?' · 宿敌':'')+'　'+counts[0]+' 胜 '+counts[1]+' 平 '+counts[2]+' 负</p>');
 const weeks=run.results.map((week,n)=>'<h3>第 '+(n+1)+' 轮</h3>'+week.map(({winner,margin},j)=>{
  const ids=L.rounds[n][j];return '<p>'+names[ids[0]]+' vs '+names[ids[1]]+'　'+(winner===null?'平局':names[ids[winner]]+' 获胜')+' · 净生命差 '+Math.abs(margin)+'</p>';
 }).join(''));
 $('records-body').innerHTML='<h3>历届冠军</h3>'+(run.archive.length?run.archive.slice().reverse().map(t=>'<p>第 '+t.season+' 季　'+idsOf(t)+'</p>').join(''):'<p>首季尚未结束。</p>')+
  '<h3>历史交手</h3>'+all.join('')+weeks.join('');
 showBook('联赛档案');
}
function render(){
 const draft=run.stage==='draft',week=run.results.length,done=week===3;
 const title=draft?'选秀签约':done?'赛季结束':'第 '+(week+1)+' / 3 轮';
 const next=draft||done?null:L.next(run),info=draft?'选择三人签约，前两名默认首发。再点一次可取消。':done?'下赛季可重新签约，留队球员的训练等级降低一级。':
  '本轮对手 · '+names[next.b]+'　'+teamName(next.state.right);
 $('club').innerHTML='<header class="club-top">'+badge(0)+'<div><h2>赤隼俱乐部</h2><p>第 '+run.season+' 季 · '+title+'</p></div>'+
  '<button id="show-report">球员情报</button><button id="show-records">联赛档案</button></header>'+
  (draft?gallery():league())+
  '<footer class="forge-bottom"><p id="club-note">'+info+'</p><button class="primary" id="club-go" '+
   ((draft?run.signed.length!==3:!done&&run.active.length!==2)?'disabled':'')+'>'+(draft?'签约参赛':done?'下赛季选秀':active()?'继续本场':'开始比赛')+' →</button></footer>';
 for(const c of $('club').querySelectorAll('canvas')){
  const id=c.parentElement.dataset.sign;
  if(id==='forgeA'){const ctx=c.getContext('2d');ctx.scale(3.4,3.4);ForgeArt.draw(ctx,run.star,32,21,12,-.5);}
  else A.drawPreview(c,id);
 }
 if($('sign-star'))$('sign-star').onchange=e=>{
  if(!e.target.value)return;
  const pick=ArenaStudio.library[Number(e.target.value)].orb;
  if(run.star&&JSON.stringify(run.star)!==JSON.stringify(pick))delete run.levels.forgeA;
  run.star=pick;
  if(!run.signed.includes('forgeA')){
   if(run.signed.length===3)A.toast('已签满三人。先取消一人，再点选自创球。');
   else L.sign(run,'forgeA');
  }
  render();save();
 };
 $('show-records').onclick=history;$('show-report').onclick=report;
 $('club-go').onclick=()=>{
  if(draft){L.kickoff(run);save();render();}
  else if(done){run=L.create(random(),run);save();render();}
  else play();
 };
}
function enter(){if(!run){run=L.create(random());save();}A.showScreen('club');render();}
function play(){
 if(active()){A.resumeExternalMatch();return;}
 const {state,seed,workshop,b}=L.next(run),week=run.results.length;
 A.startExternalMatch({state,seed,workshop,league:run,title:'赤隼 vs '+names[b],backLabel:'‹ 俱乐部',returnScreen:'club',
  onBack:enter,onNext:enter,
  onFinish({winner,replay}){
   if(!replay){L.finish(run,week,L.result(A.engine));save();}
   const done=run.results.length===3;
   return {title:winner===null?'平局':(winner===0?'赤隼':names[b])+' 获胜',
    subtitle:replay?'原种子重放，不改变积分。':done?'本季冠军 · '+idsOf(run.archive.at(-1)):'当前积分 '+L.table(run).find(t=>t.id===0).points+' 分',
    nextLabel:done?'查看最终排名':'返回俱乐部'};
  }
 });
}
$('club').addEventListener('click',e=>{
 const el=e.target.closest('button');if(!el||el.disabled)return;
 const train=el.dataset.train,id=el.dataset.sign;
 if(!id&&!train)return;
 if(train)L.train(run,train);
 else if(run.stage==='draft'){
  if(run.signed.length===3&&!run.signed.includes(id)){A.toast('已签满三人。先取消一人，再替换。');return;}
  L.sign(run,id);
 }else if(run.active.includes(id))run.active=run.active.filter(i=>i!==id);
 else if(run.active.length<2)run.active.push(id);
 else {A.toast('先点一名首发球员下场，再换上替补。');return;}
 render();save();
});
$('home-club').onclick=enter;
root.ArenaClub={get run(){return run;}};
})(globalThis);
