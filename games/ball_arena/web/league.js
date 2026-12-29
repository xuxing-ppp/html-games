// Four clubs, a three-round single round-robin. Only played results are persisted.
(function(root){
'use strict';
const B=root.BallBattle,F=root.ArenaForge,M=root.ArenaModel;
const clubs=['赤隼','潮汐','紫电','青锋'];
const rounds=[[[0,1],[2,3]],[[0,2],[3,1]],[[0,3],[1,2]]];
const pool=B.ballRegistry.listByRosterType('normal').map(d=>d.id);
const reserve='forgeA';
function create(seed,prior=null){
 const random=B.createSeededRandom(seed),old=prior?.signed||[];
 const available=pool.filter(id=>!old.includes(id));
 const take=()=>available.splice(Math.floor(random()*available.length),1)[0];
 const run={seed:seed>>>0,season:(prior?.season||0)+1,stage:'draft',points:1,
  draft:[...old],signed:[...old],star:old.includes(reserve)?prior.star:null,
  teams:[[],[take(),take(),take()],[take(),take(),take()],[take(),take(),take()]],
  active:[],levels:{},results:[],archive:prior?.archive.slice()||[],meetings:prior?.meetings.map(m=>m.slice())||clubs.map(()=>[0,0,0])};
 while(run.draft.length<6)run.draft.push(take());
 for(const id of old)if(prior.levels[id])run.levels[id]=Math.max(0,prior.levels[id]-1);
 return run;
}
function restore(raw){
 if(!raw)return null;
 try{
  const r=JSON.parse(raw);
  if(!Number.isSafeInteger(r.seed)||!Number.isSafeInteger(r.season)||r.season<1||!['draft','league'].includes(r.stage)||
   !Array.isArray(r.teams)||r.teams.length!==4||!r.teams.slice(1).every(t=>Array.isArray(t)&&t.length===3&&t.every(id=>pool.includes(id)))||
   !Array.isArray(r.draft)||r.draft.length!==6||!r.draft.every(id=>id===reserve||pool.includes(id))||
   !Array.isArray(r.signed)||r.signed.length>3||!r.signed.every(id=>r.draft.includes(id)||id===reserve)||
   new Set(r.signed).size!==r.signed.length||new Set([...r.draft,...r.teams.slice(1).flat()]).size!==15||
   !Array.isArray(r.active)||!r.active.every(id=>r.signed.includes(id))||new Set(r.active).size!==r.active.length||
   r.active.length>2||!r.levels||!Number.isInteger(r.points)||r.points<0||
   !Array.isArray(r.results)||r.results.length>3||r.results.some(week=>!Array.isArray(week)||week.length!==2||week.some(m=>!m||![0,1,null].includes(m.winner)||!Number.isFinite(m.margin)))||
   !Array.isArray(r.archive)||r.archive.some(s=>!Array.isArray(s.champions)||!s.champions.every(id=>Number.isInteger(id)&&clubs[id])||!Number.isInteger(s.season))||
   !Array.isArray(r.meetings)||r.meetings.length!==4||r.meetings.some(m=>!Array.isArray(m)||m.length!==3||!m.every(Number.isInteger)))return null;
  if(r.stage==='league'&&r.signed.length!==3)return null;
  if((r.stage==='draft'&&r.results.length)||r.archive.length!==r.season-1+Number(r.results.length===3))return null;
  if(r.star){r.star=F.blueprint(r.star);if(F.cost(r.star)>100)return null;}
  if(!r.star&&(r.signed.includes(reserve)||r.draft.includes(reserve)))return null;
  r.teams[0]=r.signed.slice();
  r.levels=Object.fromEntries([...new Set([...r.draft,...r.signed])].filter(id=>Number.isInteger(r.levels[id])&&r.levels[id]>0&&r.levels[id]<=3).map(id=>[id,r.levels[id]]));
  return r;
 }catch{return null;}
}
function sign(r,id){
 if(r.stage!=='draft'||!(r.draft.includes(id)||id===reserve&&r.star))return;
 if(r.signed.includes(id))r.signed=r.signed.filter(v=>v!==id);
 else if(r.signed.length<3)r.signed.push(id);
}
function kickoff(r){
 if(r.stage!=='draft'||r.signed.length!==3)return;
 r.stage='league';r.teams[0]=r.signed.slice();r.active=r.signed.slice(0,2);
}
function train(r,id){
 if(r.stage!=='league'||r.points<=0||!r.signed.includes(id)||r.results.length>=3||(r.levels[id]||0)>=3)return;
 r.levels[id]=(r.levels[id]||0)+1;r.points--;
}
function table(run){
 const rows=clubs.map((name,id)=>({id,name,points:0,w:0,d:0,l:0,margin:0}));
 run.results.forEach((week,n)=>week.forEach(({winner,margin},i)=>{
  rounds[n][i].forEach((id,side)=>{
   const row=rows[id];row.margin+=side?-margin:margin;
   if(winner===null){row.points++;row.d++;}
   else if(winner===side){row.points+=3;row.w++;}
   else row.l++;
  });
 }));
 return rows.sort((a,b)=>b.points-a.points||b.margin-a.margin);
}
function next(run,parallel=false){
 const n=run.results.length,[a,b]=rounds[n][parallel?1:0];
 function duo(i){const ids=run.teams[i];return i?[ids[n%3],ids[(n+1)%3]]:run.active.slice();}
 const state={...M.defaults(),mode:'team',left:duo(a),right:duo(b)};
 const seed=(run.seed+2*n+(parallel?1:0))>>>0;
 const workshop=!parallel?{levels:{...run.levels},forgeA:run.active.includes(reserve)?run.star:null}:null;
 return {state,seed,workshop,a,b};
}
function result(engine){
 const [a,b]=engine.game.teams.map(t=>engine.teamHpScore(t).hp);
 return {winner:engine.game.winnerTeam?.id==='left'?0:engine.game.winnerTeam?.id==='right'?1:null,margin:Math.round(a-b)};
}
function finish(run,week,played){
 if(run.stage!=='league'||run.results.length!==week||week>=3)return false;
 const other=next(run,true),sim=F.battle(other.state,other.seed);
 try{
  while(!sim.done)sim.step();
  run.results.push([played,result(sim.engine)]);
 }finally{sim.dispose();}
 const rival=rounds[week][0][1];
 run.meetings[rival][played.winner===0?0:played.winner===1?2:1]++;
 if(week<2)run.points+=played.winner===1?2:1;
 else{
  const ranking=table(run),best=ranking[0];
  run.archive.push({season:run.season,champions:ranking.filter(t=>t.points===best.points&&t.margin===best.margin).map(t=>t.id)});
 }
 return true;
}
root.ArenaLeague={create,restore,sign,kickoff,table,train,next,finish,result,clubs,rounds};
})(globalThis);
