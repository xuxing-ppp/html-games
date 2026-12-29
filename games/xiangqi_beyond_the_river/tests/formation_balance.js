/* Paired sample runs, no bonus resources or edits to game state. The two runs
   start on the same map; they can diverge if HP or reward choices differ. */
'use strict';
const G=require('../game/engine'),P=require('./planner'),assert=require('node:assert/strict');
const F=G.guild;
const cases=[['sword',42,'palm'],['palm',103,'finger'],['finger',17,'sword']];
function bestStrike(s){
  if(!s.energy)return;
  let best;
  function test(open,key,n){
    for(const e of n.enemies){
      const r=G.act(n,key,e.x,e.y);
      if(!r.ok)continue;
      const value=P.score(r.state)-P.score(s);
      if(value>0&&(!best||value>best.value))best={state:r.state,key,value,open};
    }
  }
  if(s.circle.ready&&!s.circle.spent)test(null,'fusion',s);
  for(const soul of s.guild.squad)if(!s.circle.called.includes(soul)){
    const key='soul:'+soul;
    for(const q of G.targets(s,key)){
      const n=G.act(s,key,q.x,q.y).state;
      test(q,key,n);
    }
  }
  return best;
}
function journey(school,seed,master,use){
  let s=G.newRun({school,seed}),steps=0;
  const stats={school,seed,use,battles:0,turns:0,firstTurnWins:0,loss:0,spirits:0,arts:0,bossTurns:[]};
  while(!['victory','defeat'].includes(s.phase)&&++steps<=320){
    assert.ok(G.validSave(s),s.phase);
    if(s.phase!=='battle'){
      if(use&&s.phase==='map'&&s.completed){
        if(!s.guild.master){
          s=F.choose(s,'master',master);
          s=F.choose(s,'duel','pending');
        }
        if(s.guild.uses>=2&&!s.guild.book)s=F.choose(s,'book','ward');
      }
      s=P.advance(s,school);
      continue;
    }
    if(s.turn===1)stats.battles++;
    stats.turns++;
    const before=s;
    // Look for one spirit or art play, then use the existing card planner.
    if(use){
      const special=bestStrike(s);
      if(special){
        s=special.state;
        stats[special.key==='fusion'?'arts':'spirits']++;
      }
    }
    if(s.phase==='battle'){
      const line=P.bestTurn(s,3,5);
      for(const a of line.actions)s=G.act(s,a.index,a.x,a.y).state;
      if(s.phase==='battle')s=G.endTurn(s);
    }
    stats.loss+=Math.max(0,before.hero.hp-s.hero.hp);
    if(s.phase==='reward'||s.phase==='victory'){
      if(s.turn===1)stats.firstTurnWins++;
      if(s.boss)stats.bossTurns.push(s.turn);
    }
  }
  return {...stats,result:s.phase,done:s.completed,hp:s.hero.hp,duel:s.guild.duel,book:s.guild.book};
}
for(const entry of cases)for(const use of [false,true])console.log(JSON.stringify(journey(...entry,use)));
