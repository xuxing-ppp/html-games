import test from 'node:test';
import assert from 'node:assert/strict';
import {M} from './support/game.mjs';
import '../js/data/town.js';
import '../js/ui/art-data.js';

const {Town:T, townSave:S} = M;
function act(g,type,id,confirmed=false) {
  const old = structuredClone(g);
  const next = T.reduce(g,{type,id,confirmed});
  assert.deepEqual(g,old,'no in-place mutations');
  assert.notEqual(next,g,[g.screen,type,id].join(' '));
  assert.deepEqual(S.parse(JSON.parse(JSON.stringify(next))),next,'resume exactly after '+type);
  return next;
}

function gather(g,id) {
  return act(act(g,'visit',id),'ask');
}

function advance(g,id,help=false,useAlternate=false) {
  const b=T.chapter(g), order=b.orders.find(o=>o.id===id);
  assert.ok(order,'missing '+id);
  if(help){
    g=gather(g,Object.keys(b.visits).find(p=>b.visits[p].favor));
    g=act(g,'aid',null,true);
  }
  const picks=b.claims.map(c=>useAlternate&&c.also||c.proof);
  for(const loc of picks.slice(0,Math.max(order.need,1))) g=gather(g,loc);
  g=act(g,'court');
  for(let i=0;i<order.need;i++){
    g=act(g,'speak',i);
    g=act(g,'present',picks[i]);
    assert.equal(T.current(g).proof[i],picks[i]);
  }
  assert.equal(T.blocked(g,order),'');
  g=act(g,'rule',order.id,true);
  assert.equal(g.screen,'result');
  for(const a of ['map','ask','visit','court','rule']) assert.equal(T.reduce(g,{type:a}),g);
  return act(g,'next');
}
const play = (route,help=false) => route.reduce((g,id)=>advance(g,id,help),T.initial());

test('six chapters have playable destinations, two supported statements and matching art',()=>{
  let g=T.initial();
  for(const month of M.townBook.months){
    const book = T.chapter(g);
    assert.deepEqual(Object.keys(book.visits).sort(),Object.keys(M.townBook.places).sort());
    assert.ok(M.people[book.speaker]);
    assert.ok(book.visits[book.lead]);
    assert.equal(Object.values(book.visits).filter(site=>site.favor).length,1);
    assert.ok(book.orders.some(o=>!o.need&&!o.injury));
    for(const entry of [...Object.values(book.visits),...book.claims]){
      assert.ok(M.people[entry.person],entry.person);
      assert.ok(M.artCatalog[entry.art],entry.art);
    }
    assert.equal(book.claims.length,2);
    for(const c of book.claims) assert.ok(book.visits[c.proof].item);
    assert.notEqual(book.claims[0].proof,book.claims[1].proof);
    g=advance(g,book.orders.find(o=>o.need===2).id,true);
    assert.ok(Object.values(T.status(g)).every(Boolean));
  }
  assert.equal(g.screen,'ending');
  assert.equal(T.ending(g).title,'一河灯火');
  const last=act(act(g,'next'),'next');
  assert.equal(T.reduce(last,{type:'next'}),last);
  assert.equal(act(last,'previous').act,1);
});

test('visits are free, but an unasked question, a favor and unrelated material cannot stand in for proof',()=>{
  let g=act(T.initial(),'visit','dock');
  assert.equal(T.reduce(g,{type:'aid',confirmed:true}),g);
  g=act(g,'court');
  for(const a of [{type:'present',id:'dock'},{type:'rule',id:'wait',confirmed:true}])assert.equal(T.reduce(g,a),g);
  g=gather(g,'inn');
  assert.equal(T.reduce(g,{type:'aid'}),g);
  g=act(g,'aid',null,true);
  assert.deepEqual(T.items(g),[]);
  g=gather(g,'store');
  g=act(g,'court');
  g=act(g,'present','store');
  assert.equal(g.rejected,'store');
  assert.match(T.objection(g),/陆家/);
  assert.equal(T.current(g).proof[0],null);
  assert.equal(T.reduce(g,{type:'rule',id:'open',confirmed:true}),g);
  g=act(g,'map');
  g=gather(g,'village');
  g=gather(g,'dock');
  g=act(g,'court');
  g=act(g,'speak',1);
  g=act(g,'present','village');
  g=act(g,'speak',0);
  g=act(g,'present','dock');
  for(const a of [{type:'rule',id:'jail',confirmed:true},{type:'rule',id:'open'},{type:'present',id:'store'}])
    assert.equal(T.reduce(g,a),g);
  assert.equal(act(g,'rule','open',true).screen,'result');
});

test('previous orders and favors change actual evidence, future charges and available judgments',()=>{
  const june=play(['borrow','toll']);
  assert.ok(T.chapter(june).orders.some(o=>o.id==='bargain'));
  const july=advance(june,'bargain');
  assert.equal(T.past(july).gate,false);
  assert.equal(T.past(july).monopoly,false);
  assert.match(T.chapter(july).title,/渡钱/);
  const other=play(['wait','sand','delay']);
  assert.match(T.chapter(other).title,/三日/);
  assert.equal(T.past(other).flood,true);
  assert.equal(T.past(other).taxLate,true);
  const opened=play(['open','recover','report'],true);
  assert.match(T.chapter(opened).title,/亏空/);
  assert.match(M.townBook.witness(3,0,'dock',T.past(opened)).words,/三十石/);
  assert.equal(T.chapter(opened).claims[0].also,'village');
  let courier=act(gather(opened,'market'),'court');
  courier=act(act(courier,'speak',1),'present','market');
  assert.equal(T.reduce(courier,{type:'rule',id:'scapegoat',confirmed:true}),courier);
  const august=advance(opened,'public',true,true);
  assert.equal(august.records[3].proof[0],'village');
  assert.equal(T.chapter(august).claims[1].also,'village');
  const sept=advance(august,'rescue',true,true);
  assert.equal(sept.records[4].proof[1],'village');
  assert.match(T.chapter(sept).visits.inn.item.name,/底稿/);
  const plain=play(['open','recover','report']);
  assert.equal(T.chapter(plain).claims[0].also,undefined);
  assert.ok(!T.chapter(advance(plain,'private')).orders.some(o=>o.id==='rescue'));
});

test('the coda records injuries, restitution and people helped months earlier',()=>{
  const hurt=['jail','blame','seize','scapegoat','expel'];
  const g=play(hurt);
  assert.equal(T.past(g).hurt.length,5);
  const end=advance(g,'return');
  assert.equal(T.ending(end).title,'尚欠一纸');
  assert.match(T.ending(end).lines.join(''),/船工、北渡吴长生、吴秋娘、蒋得顺、王家小儿/);
  assert.match(T.ending(advance(g,'return',true)).lines.join(''),/错罚撤销/);
  assert.equal(T.ending(advance(g,'accept',true)).title,'伞下新官');
  assert.equal(T.ending(advance(g,'resign')).title,'一舟归去');
  const route=['wait','sand','delay','defer','ban','appeal'];
  assert.equal(T.ending(play(route)).title,'印匣未归');
  assert.equal(T.ending(play(route,true)).title,'一河灯火');
  const good=play(['open','recover','report','public','lamps']);
  assert.equal(T.ending(advance(good,'return')).title,'县门常开');
  assert.equal(T.ending(advance(good,'appeal')).title,'桥边候审');
});

test('bounded saves reject unearned items, contradictory sentences, damaged archives and the other campaign',()=>{
  assert.notEqual(S.KEY,M.KEY);
  const g=play(['open','recover','report','public','lamps','appeal'],true);
  assert.ok(JSON.stringify(g).length<4096);
  for(const damage of [
    x=>x.records[0].asked.pop(),x=>x.records[0].order='jail',x=>x.records[0].proof[0]='village',
    x=>x.records[0].asked.push('constructor'),x=>x.records[0].asked.push('inn'),
    x=>x.records[3].order='bargain',x=>x.records.pop(),x=>x.records.push(x.records[0]),
    x=>x.records[0].asked.splice(0,1),x=>x.records[0].proof.length=3,x=>x.claim=2,x=>x.screen='result2'
  ]) {
    const broken=structuredClone(g);
    damage(broken);
    assert.throws(()=>S.parse(broken));
  }
  assert.throws(()=>S.parse(M.initial()));
  assert.throws(()=>M.parseState(T.initial()));
});

test('dockside conversations follow earlier rulings and never add evidence',()=>{
 const may=play(['borrow']);
 assert.match(T.chapter(may).visits.dock.talk[1],/换了米/);
 const july=play(['open','recover','report']);
 const dock=T.chapter(july).visits.dock;
 assert.match(dock.talk[0],/小鞋/);
 assert.equal(T.items(july).length,0);
 const sept=play(['borrow','toll','report','public','lamps']);
 assert.match(T.chapter(sept).visits.dock.talk[1],/掏钱/);
 assert.equal(T.chapter(sept,3).visits.dock.talk[0],dock.talk[0]);
});

test('exposing the prefect and correcting wrong verdicts have independent consequences',()=>{
 const profiles=[
  [['open','recover','report','public','lamps'],'一河灯火',/领回了印匣/],
  [['open','sand','report','public','lamps'],'一河灯火',/二十亩/],
  [['jail','recover','report','public','lamps'],'县门常开',/处分/],
  [['open','recover','report','scapegoat','lamps'],'印匣未归',/蒋得顺/],
  [['jail','blame','seize','defer','expel'],'印匣未归',/停职听勘/]
 ];
 for(const [orders,title,reason] of profiles){
  const g=orders.reduce((g,id,i)=>advance(g,id,i===3),T.initial());
  const end=advance(g,'appeal',true), outcome=T.ending(end);
  assert.equal(outcome.title,title);
  assert.match(outcome.lines[0],reason);
  assert.match(outcome.acts[0].lines.join(''),/顾廷章名下，他被停职/);
  if(T.past(g).hurt.length){
   assert.match(outcome.lines.join(''),/错押和错罚撤销/);
   const unresolved=T.ending(advance(g,'appeal'));
   assert.equal(unresolved.title,'尚欠一纸');
   assert.match(unresolved.lines.join(''),/顾廷章名下，他被停职/);
   assert.doesNotMatch(unresolved.lines.join(''),/错押和错罚撤销/);
  }
 }
});
