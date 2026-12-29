import test from 'node:test';import assert from 'node:assert/strict';import{M,act,step,solve,campaign}from'./support/game.mjs';
const reload=g=>M.parseSave(JSON.stringify(g));
test('new campaign is scene-first and has no clock, budget, legacy reader or field report',()=>{const g=M.initial();assert.equal(g.node,'arrival');for(const key of ['money','elapsed','deadline','extensions','drafts','legacy'])assert(!(key in g));assert.equal(M.preserveBeforeRestart,undefined);assert.equal(M.archivedRecords,undefined);assert.deepEqual(reload(g),g);});
test('teaching and real cases use the same three puzzle operations',()=>{const ids=Object.keys(M.puzzles);assert.equal(ids.length,21);assert.deepEqual([...new Set(ids.map(id=>M.puzzles[id].kind))].sort(),['compare','match','order']);const g=campaign({until:'names-close'}).game;for(const id of ['tutorial-compare','tutorial-order','names-match','names-compare'])assert(g.solved.includes(id));assert.equal(g.outcomes.length,0);});
test('wrong attempts are specific and free; no answer or advancing is forced',()=>{let g=campaign({until:'tutorial-compare'}).game;g=act(g,{type:'hint'});const before={node:g.node,docs:structuredClone(g.documents),facts:structuredClone(g.facts)};g=act(g,{type:'pair',side:0,field:'person'});g=act(g,{type:'pair',side:1,field:'person'});for(let i=0;i<8;i++)g=act(g,{type:'submitPuzzle'});assert.equal(g.phase,'node');assert.equal(g.node,before.node);assert.deepEqual(g.documents,before.docs);assert.deepEqual(g.facts,before.facts);assert.equal(g.feedback.text,M.puzzles["tutorial-compare"].wrong);assert.match(g.feedback.text,/交没交过/);assert(!g.solved.length);assert.equal(M.reduce(g,{type:'advance'}),g);});
test('hints are only requested explicitly and stay local to the current puzzle',()=>{let g=campaign({until:'tutorial-order'}).game;assert(!g.hints[g.node]);for(let i=0;i<4;i++)g=act(g,{type:'hint'});assert.equal(g.hints[g.node],3);assert(!g.solved.includes(g.node));const h=step(solve(g));assert(!h.hints['names-match']);});
test('partial matching, compare picks and sequence positions survive reload',()=>{for(const id of ['names-match','double-compare','document-order']){let g=campaign({until:id}).game,p=M.puzzles[id];if(p.kind==='match')g=act(g,{type:'place',item:p.items[0].id,target:p.targets[1].id});else if(p.kind==='compare')g=act(g,{type:'pair',side:0,field:p.panels[0].fields[0].id});else g=act(g,{type:'order',order:[...p.items.map(x=>x.id)].reverse()});assert.deepEqual(reload(g),g);}});
test('map travel has one clear destination until the fourth case',()=>{for(const id of ['to-dock','to-relief']){let g=campaign({until:id}).game;const n=M.currentNode(g);assert(n.target);assert.equal(M.reduce(g,{type:'visit',place:'scribe'}),g);g=act(g,{type:'advance'});assert(g.visitedPlaces.includes(n.target));}});
test('all six investigation orders finish; one independent alternative can finish without sweeping the map',()=>{const orders=[['scribe','courier','markets'],['scribe','markets','courier'],['courier','scribe','markets'],['courier','markets','scribe'],['markets','scribe','courier'],['markets','courier','scribe']];for(const exploreOrder of orders){const g=campaign({exploreOrder}).game;assert.equal(g.verdict,'complete');assert.deepEqual(g.explored,exploreOrder);}const g=campaign().game;assert.deepEqual(g.explored,['scribe']);assert.equal(g.verdict,'complete');assert(g.facts.planned.sources.includes('clerk_alibi'));assert(!g.documents.courier_register);});
test('a clear missing manuscript prevents a baseless fourth-case submission',()=>{let g=campaign({until:'autumn-explore'}).game;assert(!M.exploreReady(g));assert.equal(M.reduce(g,{type:'finishExplore'}),g);g=act(g,{type:'visit',place:'courier'});while(g.explorationFocus)g=act(g,{type:'advance'});assert(!M.exploreReady(g));g=act(g,{type:'visit',place:'scribe'});while(g.explorationFocus)g=act(g,{type:'advance'});assert(M.exploreReady(g));assert(g.documents.draft_sheet&&g.documents.courier_register);});
test('inspection choices are actual and all three can lead to a complete win',()=>{for(const receipt of ['normal','restricted','refused']){const g=campaign({receipt}).game;assert.equal(g.choices.receipt,receipt);assert.equal(g.verdict,'complete');assert(g.documents.cargo_marks);assert(M.sceneBeats({...g,node:'trial-intro',phase:'node'}).find(b=>b.variable==='receipt').text.length>20);}});
test('limited decisions and settlement require explicit confirmation, never a wrong puzzle click',()=>{let g=campaign({until:'trial-old'}).game;assert.equal(M.reduce(g,{type:'limitRound'}),g);const p=campaign({fail:['trial-delivery']}).game;assert.equal(p.verdict,'partial');assert.equal(p.trial[1].supported,false);assert.equal(campaign({fail:['trial-old','trial-delivery','trial-duty']}).game.verdict,'dismissed');g=campaign({until:'settlement'}).game;while(g.beat<M.currentNode(g).beats.length-1)g=act(g,{type:'advance'});assert.equal(M.reduce(g,{type:'choose',value:'trade'}),g);assert.equal(campaign({trade:true}).game.verdict,'settlement');});
test('five life choices change only the earned life route, not evidence or verdict',()=>{const a=campaign({route:'office'}).game,b=campaign({route:'letters'}).game;assert.equal(M.lifeRoute(a),'office');assert.equal(M.lifeRoute(b),'letters');assert.deepEqual(a.documents,b.documents);assert.deepEqual(a.facts,b.facts);assert.deepEqual(a.trial,b.trial);assert.equal(a.life.length,5);for(let bits=0;bits<32;bits++){const g={...a,life:Array.from({length:5},(_,i)=>bits>>i&1?'office':'letters')};assert.equal(M.lifeRoute(g),g.life.filter(x=>x==='office').length>=3?'office':'letters');}});
test('historical interactions have distinct replies and retained letters',()=>{const g=campaign().game;for(const id of ['hai','qi','hu'])assert(g.people.includes(id));for(const id of ['hai_letter','qi_letter','hu_letter'])assert(g.documents[id]);for(const id of ['hai-question','qi-question','hu-question']){const n=M.sceneById[id];assert.equal(n.options.length,2);assert.notDeepEqual(n.options[0].reply,n.options[1].reply);assert(n.options.every(o=>o.reply.length));}});
test('notes and map views are private and cannot certify facts',()=>{let g=campaign({until:'autumn-explore'}).game;const facts=structuredClone(g.facts);g=act(g,{type:'note',text:'也许草稿早于初九',document:'confession'});g=act(g,{type:'editNote',id:1,text:'保留另一种解释'});g=act(g,{type:'mapView',viewport:{zoom:1.75,x:80,y:-20}});assert.deepEqual(reload(g),g);assert.deepEqual(g.facts,facts);assert.equal(M.reduce(g,{type:'mapView',viewport:{zoom:0,x:0,y:0}}),g);g=act(g,{type:'removeNote',id:1});assert(!g.notes.length);});
test('old formats are rejected, current progress roundtrips, and reading does not migrate data',()=>{for(const raw of [{version:1,ruleset:'linked-v2'},{version:1,ruleset:'mystery'},{...M.initial(),version:1}])assert.throws(()=>M.parseSave(JSON.stringify(raw)));const g=campaign({until:'restitution'}).game,raw=JSON.stringify(g);assert.deepEqual(reload(g),g);assert.equal(JSON.stringify(g),raw);});
test('malformed progress cannot invent originals, change a completed answer or forge a verdict',()=>{const initial=M.initial();for(const edit of [g=>g.documents.fake={chapter:0,via:'fake',acquired:'today'},g=>g.beat=-1,g=>g.phase='ending',g=>g.people.push('fake')]){const g=structuredClone(initial);edit(g);assert.throws(()=>reload(g));}const g=campaign().game;g.puzzleWork['tutorial-order'].order.reverse();assert.throws(()=>reload(g));const loss=campaign({fail:['trial-delivery']}).game;loss.verdict='complete';assert.throws(()=>reload(loss));});
test('each scene and reply can be read backward without undoing proof or choices',()=>{let g=campaign({until:'receipt-choice'}).game;while(g.beat<M.currentNode(g).beats.length-1)g=act(g,{type:'advance'});g=act(g,{type:'choose',value:'restricted'});const selected=g.choices.receipt;g=act(g,{type:'previousBeat'});assert.equal(g.choices.receipt,selected);assert.equal(M.reduce(g,{type:'choose',value:'normal'}),g);assert.deepEqual(reload(g),g);});
test('150 complete mixed paths reload at every transition',()=>{for(let i=0;i<150;i++){let g=M.initial(),guard=0;const options={route:i%2?'letters':'office',receipt:['normal','restricted','refused'][i%3],fail:i%7===0?['trial-delivery']:[],exploreOrder:i%4===0?['markets','courier','scribe']:['scribe']};while(g.phase!=='ending'&&guard++<400){g=step(g,options);assert.deepEqual(reload(g),g);}assert.equal(g.phase,'ending');}});
test('storage keeps ordinary continue and reports write failure without an archive',()=>{const original=globalThis.localStorage,data=new Map();globalThis.localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};try{assert.equal(M.readSave().saved,null);const g=campaign({until:'names-match'}).game;assert.equal(M.writeSave(g),'');assert.deepEqual(M.readSave().saved,g);data.set(M.KEY,'{"version":1}');assert.equal(M.readSave().saved,null);assert(M.readSave().error);assert.equal(M.writeSave(M.initial()),'');assert.equal(data.size,1);globalThis.localStorage.setItem=()=>{throw Error('quota')};assert.match(M.writeSave(g),/未能保存/);}finally{if(original===undefined)delete globalThis.localStorage;else globalThis.localStorage=original;}});

test('opening and every puzzle can progress without requesting hints or visiting reader pages',()=>{const g=campaign().game;assert.equal(g.verdict,'complete');assert.deepEqual(g.hints,{});assert(!g.completed.some(x=>x.startsWith('learn-')));let opening=campaign({until:'read-original'}).game;opening=act(act(opening,{type:'advance'}),{type:'advance'});assert.equal(act(opening,{type:'advance'}).beat,3);const first=solve(campaign({until:'tutorial-compare'}).game);assert.equal(first.phase,'result');assert.deepEqual(reload(first),first);});
test('previous current-format teaching marks remain valid without being required',()=>{const g=campaign().game;g.completed.push('learn-document','learn-records','learn-recap');g.hints['tutorial-compare']=1;assert.deepEqual(reload(g),g);});

test('winning a later review round does not claim earlier voluntarily unproved rounds were accepted',()=>{let g=campaign({until:'trial-duty',fail:['trial-old']}).game;g=solve(g);assert.match(g.feedback.text,/前两轮.*证明缺口/);assert(!g.feedback.text.includes('均予撤销'));g=act(g,{type:'advance'});assert.equal(g.verdict,'partial');});

test('all 81 optional side-story combinations preserve proof paths and choice-specific responses',()=>{
 const ids=['names-side','boat-side','relief-side','autumn-side'];
 for(let bits=0;bits<81;bits++){
  let value=bits;const sideChoices={};for(const id of ids){sideChoices[id]=M.sceneById[id].options[value%3].value;value=Math.floor(value/3);}
  const g=campaign({sideChoices,exploreOrder:bits%2?['scribe']:['courier','scribe']}).game;
  assert.equal(g.verdict,'complete');assert.equal(g.solved.length,21);assert.deepEqual(reload(g),g);
  for(const id of ids)assert.equal(g.answers[id],sideChoices[id]);
  assert(g.documents.escort_record);assert(g.documents.copy_trace);assert(g.documents.boat_tally);assert(g.documents.relief_chain);
 }
});
test('branch grants have real timing, and unearned branch materials and forged choices are rejected',()=>{
 for(const [id,early,later] of [['names-side','copy_trace','counterfoil'],['boat-side','boat_recant','boat-followup'],['relief-side','granary_daily','daily-record'],['autumn-side','witness_protection','escort-blocked']]){
  let g=campaign({until:id}).game;assert(!g.documents[early],id);
  while(g.beat<M.currentNode(g).beats.length-1)g=act(g,{type:'advance'});
  const original=structuredClone(g);g=act(g,{type:'choose',value:M.sceneById[id].options[0].value});assert(g.documents[early]);
  assert.equal(M.reduce(g,{type:'choose',value:'skip'}),g);
  original.documents[early]=g.documents[early];assert.throws(()=>reload(original));
  const h=campaign({until:later,sideChoices:{[id]:'skip'}}).game;assert(h.documents[early],later);
 }
 const g=campaign().game;g.choices.namesApproach='invented';assert.throws(()=>reload(g));
});
test('old content revisions are retained until an explicit restart is written',()=>{
 const previous=globalThis.localStorage,old=JSON.stringify({...M.initial(),version:2,contentRevision:undefined});let raw=old;
 globalThis.localStorage={getItem:()=>raw,setItem:(_k,v)=>{raw=v;}};
 try{const loaded=M.readSave();assert.equal(loaded.saved,null);assert.equal(loaded.replaceRequired,true);assert.match(loaded.error,/剧情与证据已更新/);assert.equal(raw,old);assert.equal(M.writeSave(M.initial()),'');assert.equal(JSON.parse(raw).version,3);}finally{globalThis.localStorage=previous;}
});

test('every result reaction roundtrips and limited findings never borrow a success reaction',()=>{
 for(const id of Object.keys(M.puzzles)){
  const g=solve(campaign({until:id}).game);assert.deepEqual(g.feedback.reaction,M.puzzles[id].resultReaction);assert.deepEqual(reload(g),g);
  assert(g.people.includes(g.feedback.reaction.speaker));
 }
 const g=act(campaign({until:'trial-old'}).game,{type:'limitRound',confirmed:true});assert.equal(g.feedback.reaction,undefined);assert.deepEqual(reload(g),g);
 const bad=structuredClone(g);bad.feedback.reaction={speaker:'gu',text:'不该出现'};assert.throws(()=>M.parseState(bad));
 const correct=solve(campaign({until:'trial-old'}).game);correct.feedback.reaction.speaker='missing';assert.throws(()=>M.parseState(correct));
});
test('exclusive extracts cannot be forged and skipping all disputes retains full proof',()=>{
 const skip={'names-side':'skip','boat-side':'skip','relief-side':'skip','autumn-side':'skip'};
 const g=campaign({sideChoices:skip}).game;assert.equal(g.verdict,'complete');assert(!g.documents.family_letter);assert(!g.documents.boat_recheck);
 for(const id of ['family_letter','boat_recheck']){const bad=structuredClone(g);bad.documents[id]={chapter:1,via:'invented',acquired:'二月'};assert.throws(()=>M.parseState(bad));}
 const specific=campaign({sideChoices:{'boat-side':'ledger','relief-side':'neighbours'}}).game;
 for(const id of ['family_letter','boat_recheck'])assert(specific.documents[id]);
});
test('v1.1 content is retained until explicit restart and v1.2 state continues',()=>{
 const local=globalThis.localStorage;let raw=JSON.stringify({...M.initial(),contentRevision:'mystery-expanded'});
 globalThis.localStorage={getItem:()=>raw,setItem:(k,v)=>raw=v};
 try{assert(M.readSave().replaceRequired);assert.equal(JSON.parse(raw).contentRevision,'mystery-expanded');assert.equal(M.writeSave(M.initial()),'');assert.equal(M.readSave().saved.contentRevision,'mystery-expanded.2');}finally{globalThis.localStorage=local;}
});

test('the two wharf enquiries differ at the hearing but supply the same papers',()=>{
 for(const inquiry of ['child','papers']){
  let g=reload(act(M.initial(),{type:'advance',inquiry}));
  assert.equal(g.firstInquiry,inquiry);
  assert.equal(M.sceneBeats(g)[1].text,M.firstInquiries[inquiry].arrival);
  g=act(g,{type:'previousBeat'});
  g=act(g,{type:'advance',inquiry:inquiry==='child'?'papers':'child'});
  assert.equal(g.firstInquiry,inquiry);
  g=reload(act(g,{type:'advance'}));
  assert.equal(g.node,'yamen');
  assert.equal(M.sceneBeats(g)[0].text,M.firstInquiries[inquiry].yamen);
  for(let i=0;i<5;i++)g=act(g,{type:'advance'});
  assert.equal(g.node,'tutorial-compare');
  assert.deepEqual(Object.keys(g.documents),['t_notice','t_receipt']);
  assert.equal(reload(solve(g)).phase,'result');
 }
});

test('final hearing requires the originals and cannot be solved by pairing rows in display order',()=>{
 let g=campaign({until:'trial-duty'}).game;
 const p=M.puzzles[g.node];
 assert.equal(p.items.find(i=>i.id==='approve').document,'authority_record');
 assert.equal(p.items.find(i=>i.id==='receive').document,'merchant_counter');
 for(const [i,item] of p.items.entries()){
  assert(g.documents[item.document]);
  g=act(g,{type:'place',item:item.id,target:p.targets[i].id});
 }
 g=act(reload(g),{type:'submitPuzzle'});
 assert.equal(g.phase,'node');
 assert.equal(g.trial.length,2);
 assert.match(g.feedback.text,/底联/);
 // Previously saved slips keep their IDs even though their order and text changed.
 for(const [item,target] of Object.entries({receive:'lu',sell:'xu',approve:'gu',alter:'clerk'}))
  g=act(g,{type:'place',item,target});
 const result=act(reload(g),{type:'submitPuzzle'});
 assert.equal(result.phase,'result');
 assert.equal(act(result,{type:'advance'}).verdict,'complete');
});
