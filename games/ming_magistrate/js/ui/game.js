/* Scenes, tactile puzzle tools and a shared county map. Decisions stay in engine.js. */
(() => {
 'use strict';const M=globalThis.Ming,{el}=M;
 const B=(label,fn,props={})=>el('button',{onClick:fn,...props},label);
 const action=(label,fn,props={})=>el(M.Action,{label,onClick:fn,...props});
 const original=(v,id)=>B('查看原文',()=>v.push('document',{id}),{'aria-label':'查看'+M.mysteryDocuments[id].title+'原文'});
 function Atlas(v,{target=null,explore=false,compact=false}={}){
  const g=v.game,available=explore?Object.keys(M.explorationVisits):target?[target]:g.knownPlaces,selected=available.includes(g.map.selected)?g.map.selected:available[0],place=M.places[selected];
  const surface=el('div',{className:'atlas-viewport',tabIndex:0,'aria-label':'舆图，可拖动；也可用缩放与移动按钮'},el('div',{className:'atlas-world',style:{transform:`translate(${g.map.x}px,${g.map.y}px) scale(${g.map.zoom})`}},el('img',{src:M.imagePath('county-atlas'),alt:'净水县境：河道连接县城、粮仓、村落与田野',draggable:'false'}),el('svg',{viewBox:'0 0 1536 1024',className:'atlas-lines','aria-hidden':'true'},...((v.ui.routeMap||v.game.facts['oldloss'])?[el('path',{d:'M1198 584 Q1000 620 783 625 T338 563 Q320 740 522 799 Q755 782 737 543',fill:'none',stroke:'#974d35',strokeWidth:5,strokeDasharray:'12 10'})]:[])),g.knownPlaces.filter(id=>(id!=='yamen'||selected==='yamen')&&(id!=='county'||selected!=='yamen')).filter(id=>!explore||available.includes(id)).map(id=>{const p=M.places[id],active=available.includes(id);return B(p.name,()=>{v.dispatch({type:'mapSelect',place:id});if(target&&id===target)v.dispatch({type:'advance'});else if(!active)v.push('place',{id});},{className:`map-pin ${active?'available':''} ${g.visitedPlaces.includes(id)?'visited':''}`,style:{left:p.x*100+'%',top:p.y*100+'%'},'aria-pressed':id===selected,'data-map-place':id});})));
  let start=null;
  surface.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;start={x:e.clientX,y:e.clientY,ox:g.map.x,oy:g.map.y};surface.setPointerCapture(e.pointerId);});
  surface.addEventListener('pointermove',e=>{if(!start)return;const w=surface.querySelector('.atlas-world');w.style.transform=`translate(${Math.max(-1500,Math.min(1500,start.ox+e.clientX-start.x))}px,${Math.max(-1500,Math.min(1500,start.oy+e.clientY-start.y))}px) scale(${g.map.zoom})`;});
  surface.addEventListener('pointerup',e=>{if(!start)return;const viewport={zoom:g.map.zoom,x:Math.max(-1500,Math.min(1500,start.ox+e.clientX-start.x)),y:Math.max(-1500,Math.min(1500,start.oy+e.clientY-start.y))};start=null;v.dispatch({type:'mapView',viewport});});
  const move=(dx,dy,z=g.map.zoom)=>v.dispatch({type:'mapView',viewport:{x:Math.max(-1500,Math.min(1500,g.map.x+dx)),y:Math.max(-1500,Math.min(1500,g.map.y+dy)),zoom:z}});
  return el('section',{className:`atlas ${compact?'atlas-compact':''} ${explore?'atlas-explore':''}`},surface,el('div',{className:'atlas-controls'},B('放大',()=>move(0,0,Math.min(3,g.map.zoom+.25)),{disabled:g.map.zoom>=3}),B('缩小',()=>move(0,0,Math.max(1,g.map.zoom-.25)),{disabled:g.map.zoom<=1}),B('向左',()=>move(-80,0)),B('向右',()=>move(80,0)),B('向上',()=>move(0,-60)),B('向下',()=>move(0,60)),B('复位',()=>v.dispatch({type:'mapView',viewport:{zoom:1,x:0,y:0}}))),
   el('div',{className:'atlas-destinations'},el('nav',{'aria-label':'舆图地点列表'},available.map(id=>B([M.places[id].name,explore&&g.explored.includes(id)?' · 已查访':''],()=>v.dispatch({type:'mapSelect',place:id}),{'aria-pressed':id===selected,'data-map-list':id}))),place&&el('div',{className:'place-copy'},el('h3',null,place.name),el('p',null,place.description),el('div',{className:'place-actions'},B('地点资料',()=>v.push('place',{id:selected})),explore?action('去这里查访',()=>v.dispatch({type:'visit',place:selected}),{'data-visit-place':selected}):target&&action(target==='county'?'去县衙':'前往'+M.places[target].name,()=>v.dispatch({type:'advance'}))))),
   !target&&!explore&&el('p',{className:'atlas-results'},g.facts['misname']?'北渡：错催已撤，更正回单到户。':'',g.facts['advance']?' 灾户住处：已补给，邻里垫粮归还。':''));
 }
 function Sources(v,p){
  const extra=M.puzzleSources(v.game,p).filter(id=>!p.panels?.some(s=>s.document===id));
  return extra.length?el('nav',{className:'puzzle-sources','aria-label':'本题材料'},extra.map(id=>B(M.mysteryDocuments[id].title,()=>v.push('document',{id}),{'data-open-source':id}))):null;
 }
 function Comparison(v,p,w){
  const rows=1+Math.max(...p.panels.map(s=>s.fields.length));
  return el('div',{className:'comparison-papers',style:{'--rows':rows}},p.panels.map(({document:id,fields},side)=>{
   const title=M.mysteryDocuments[id].title;
   return el('article',null,
    el('header',null,el('h3',null,title),B('原文',()=>v.push('document',{id}),{'data-open-source':id,'aria-label':'查看'+title+'原文'})),
    fields.map(f=>B([el('span',null,f.label),el('strong',null,f.value)],()=>v.dispatch({type:'pair',side,field:f.id}),
     {'aria-pressed':w.pair[side]===f.id,'data-pair-side':side,'data-pair-field':f.id})));
  }));
 }
 function PuzzleView(v){
  const g=v.game,n=M.currentNode(g),p=M.puzzles[n.puzzle],w=M.puzzleWork(g,p),selected=v.ui.selectedItem;
  const select=id=>v.set({selectedItem:selected===id?null:id});
  const place=target=>{if(selected){v.dispatch({type:'place',item:selected,target});v.set({selectedItem:null});}};
  const paper=(i)=>{const source=g.documents[i.document]?i.document:(i.alternatives??[]).find(id=>g.documents[id]);return el('article',{className:`evidence-slip ${selected===i.id?'selected':''}`,'data-item-id':i.id,style:{'--tilt':(p.items?.findIndex(x=>x.id===i.id)%3-1)*.7+'deg'}},B(i.text,()=>select(i.id),{'aria-pressed':selected===i.id,'data-select-item':i.id}),source&&original(v,source));};
  let task;
  if(p.kind==='match'){
   task=el('div',{className:'matching-table'},el('div',{className:'unsorted-papers'},el('h3',null,'待整理'),p.items.filter(i=>!w.placements[i.id]).map(paper),p.items.every(i=>w.placements[i.id])&&el('p',null,'全部已归类')),el('div',{className:'sorting-targets'},p.targets.map(t=>el('section',{className:'sorting-pocket'},B([el('strong',null,t.label),selected&&el('span',null,'放到这里')],()=>place(t.id),{disabled:!selected,'data-target':t.id}),el('div',null,p.items.filter(i=>w.placements[i.id]===t.id).map(paper))))));
  }else if(p.kind==='order'){
   task=el('ol',{className:'sequence-papers'},w.order.map((id,index)=>{const i=p.items.find(x=>x.id===id);const move=dir=>{const order=[...w.order];[order[index],order[index+dir]]=[order[index+dir],order[index]];v.dispatch({type:'order',order});};return el('li',{'data-order-item':id},el('span',{className:'sequence-number'},index+1),paper(i),el('div',{className:'order-tools'},B('上移',()=>move(-1),{disabled:index===0,'aria-label':'上移'+i.text}),B('下移',()=>move(1),{disabled:index===w.order.length-1,'aria-label':'下移'+i.text}),selected&&selected!==id&&B('放到此处',()=>{const order=[...w.order],from=order.indexOf(selected);[order[from],order[index]]=[order[index],order[from]];v.dispatch({type:'order',order});v.set({selectedItem:null});})));}));
  }else{
   task=Comparison(v,p,w);
  }
  const firstUse=!g.puzzleWork[p.id]&&!v.ui.guidesDone.has(p.kind)&&!g.solved.some(id=>M.puzzles[id].kind===p.kind);
  const guide=firstUse&&{match:'选一张纸签，再选归属。',order:'用上移、下移调整先后。'}[p.kind];
  const left=p.kind==='match'?p.items.filter(i=>!w.placements[i.id]).length:p.kind==='compare'?w.pair.filter(x=>x===null).length:0;
  const comparison=p.kind==='compare',note=g.feedback?.text||(comparison&&v.ui.lastComparison);
  const cue=comparison?(left===2?'左右各选一项':left?(w.pair[0]===null?'再选左边一项':'再选右边一项'):'已选齐，可改选'):left?`还有${left}张未归位`:'已选齐';
  return el('section',{className:`puzzle-page puzzle-${p.kind}`},el('div',{className:'puzzle-heading'},el('span',{className:'location-label'},'案头整理'),el('h1',null,p.title),el('p',null,p.instruction)),
   el('div',{className:'puzzle-reading folio-reading','data-scroll-key':`puzzle-${p.id}`,tabIndex:0},Sources(v,p),guide&&el('p',{className:'operation-cue',role:'status'},guide),p.mapRoute&&el('details',{className:'route-reference'},el('summary',null,'展开舆图，对照水路'),Atlas({...v,ui:{...v.ui,routeMap:true}},{compact:true})),task,
    note&&el('p',{className:'puzzle-feedback'+(g.feedback?'':' previous-comparison'),role:'status',tabIndex:0},comparison&&el('strong',null,'上次核对　'),note)),
   el('footer',{className:`puzzle-footer ${p.kind==='match'&&selected?'has-placement':''}`},p.kind==='match'&&selected&&el('div',{className:'placement-controls','aria-label':'选择纸签归属'},el('span',null,'归到'),p.targets.map(t=>B(t.label,()=>place(t.id),{'data-quick-target':t.id})),B('取消',()=>select(selected))),p.kind!=='order'&&el('p',{role:'status',className:comparison?(firstUse?'operation-cue':'comparison-cue'):null},cue),p.trialRound!==undefined&&B('按现有范围裁定',()=>v.push('limited')),action('出示整理结果',()=>v.dispatch({type:'submitPuzzle'}),{disabled:left>0,'data-submit-puzzle':p.id})));
 }
 function Speaker(v,speaker){return speaker==='narrator'?el('span',{className:'speaker-label'},'净水'):B([el('strong',null,M.people[speaker]?.name??speaker),el('span',{className:'speaker-role'},M.people[speaker]?.role??''),el('span',{className:'speaker-info'},'人物资料',el(M.InkIcon,{kind:'fold'}))],()=>v.push('person',{id:speaker}),{className:'speaker-label speaker-button','aria-label':'查看'+(M.personCaption(speaker)||speaker)+'的人物资料','data-person':speaker});}
 function SceneView(v){
  const g=v.game,n=M.currentNode(g),list=M.sceneBeats(g),b=list[g.beat],result=g.phase==='result',p=result?M.puzzles[n.puzzle]:null,choosing=n.type==='choice'&&g.beat===n.beats.length-1&&g.answers[n.id]===undefined;
  const speaker=result?(g.feedback.kind==='limited'?'censor':p.resultSpeaker??'narrator'):b?.speaker??'narrator',text=result?g.feedback.text:b?.text,reaction=result?g.feedback.reaction:null;
  const first=n.id==='arrival'&&!g.firstInquiry&&g.beat===0;
  let label='继续';if(result)label=n.id==='trial-duty'?'查看裁定与执行':'继续';else if(g.beat===list.length-1){const next=M.sceneNodes[(M.sceneById[g.node]?.index??0)+1];label=n.type==='visit'?'返回舆图':next?.type==='puzzle'?'整理材料':next?.type==='map'?'前往舆图':'继续';}
  return el('section',{className:`story-stage ${result?'story-result':''}`},el(M.SceneArt,{kind:b?.art??n.art}),
   el('div',{className:'scene-location'},n.place&&el('span',null,M.places[n.place]?.name??n.place),el('h1',null,result?(g.feedback.kind==='limited'?'本轮有限裁定':'这件事核明了'):n.title)),
   el('div',{className:'scene-quick'},B('打开舆图',()=>v.push('map')),B('回看前文',()=>v.push('recap',{scene:n.id}))),
   el('article',{className:'dialogue-panel'},el('header',null,reaction?el('span',{className:'result-heading'},p?.trialRound!==undefined?'堂上回应与裁定':'人物回应与结果'):Speaker(v,speaker),result&&el(M.Seal,{label:g.feedback.kind==='limited'?'留缺':'已核'})),
    el('div',{className:'dialogue-reading folio-reading','data-scroll-key':`dialogue-${n.id}-${result?'result':g.beat}`,tabIndex:0},reaction&&el('section',{className:'result-reaction','data-result-reaction':reaction.speaker},Speaker(v,reaction.speaker),el(M.Prose,{text:reaction.text,onTerm:term=>v.push('term',{term}),readingKey:`dialogue-${n.id}-reaction`})),reaction&&el('div',{className:'result-conclusion-label'},Speaker(v,speaker)),el(M.Prose,{text,onTerm:term=>v.push('term',{term}),readingKey:`dialogue-${n.id}-${result?'result':g.beat}`}), choosing&&el('div',{className:'story-choices'},n.options.map(o=>action(o.label,()=>n.id==='settlement'&&o.value==='trade'?v.push('trade'):v.dispatch({type:'choose',value:o.value}),{'data-choice-value':o.value,className:'paper-choice'})))),
    first?el('footer',{className:'dialogue-footer first-inquiry'},Object.entries(M.firstInquiries).map(([id,o])=>action(o.label,()=>v.dispatch({type:'advance',inquiry:id}),{'data-inquiry':id,'data-advance':id==='child'?'true':null}))):
    el('footer',{className:'dialogue-footer'},!result&&B('上一段',()=>v.dispatch({type:'previousBeat'}),{disabled:g.beat===0}),!result&&el('span',{className:'reading-progress'},`${g.beat+1} / ${list.length}`),choosing?action('查看选项',()=>{const first=document.querySelector('.story-choices button');first?.scrollIntoView({block:'start',behavior:'instant'});first?.focus({preventScroll:true});},{'data-show-choices':'true'}):action(label,()=>v.dispatch({type:'advance'}),{'data-advance':'true'}))));
 }
 function MapPage(v){const n=M.currentNode(v.game),explore=n.type==='explore';return el('section',{className:'map-page'},el('header',null,el('h1',null,n.title)),Atlas(v,{target:explore?null:n.target,explore}),explore&&el('footer',{className:'exploration-footer'},el('p',null,M.exploreReady(v.game)?'材料已齐，可回案头整理。':'还缺清单草稿，可去许家账房查找。'),B('随手记',()=>v.push('notes')),action('回案头整理',()=>v.dispatch({type:'finishExplore'}),{disabled:!M.exploreReady(v.game)})));}
 function Ending(v){const story=M.endingStory(v.game),index=v.ui.endingAct??0,act=story.acts[index];return el('section',{className:'story-stage ending-stage'},el(M.SceneArt,{kind:act.art}),el('div',{className:'scene-location'},el('span',null,act.date),el('h1',null,act.title)),el('article',{className:'ending-panel'},el(M.Reader,{blocks:act.text,onTerm:term=>v.push('term',{term}),readingKey:`ending-${story.type}-${story.route}-${index}`}),el('footer',null,B('上一幕',()=>v.set({endingAct:index-1}),{disabled:index===0}),el('span',null,`${index+1} / ${story.acts.length}`),index<story.acts.length-1?action('下一幕',()=>v.set({endingAct:index+1})):el('div',null,B('回看本局',()=>v.push('recap')),B('重新开始',()=>v.push('restart'))))));}
 function Title(v){
  const town=v.townSaved, saved=v.saved;
  const start=()=>saved||v.replaceRequired?v.push('restart'):v.restart();
  const entry=(name,detail,fn,props={})=>action([name,el('small',null,detail)],fn,{'aria-label':name,'aria-description':detail,...props});
  const chapter=!saved?'从一张催粮单查起，追查四案':saved.phase==='ending'?'四案已毕 · 回看结局':
    (saved.chapter<4?'第'+'一二三四'[saved.chapter]+'案':'复审')+' · '+M.currentNode(saved).title;
  const ledger=town?(town.screen==='ending'?'岁暮 · 回顾半年判词':M.Town.chapter(town).date+' · '+M.Town.chapter(town).title):'走访质证，判词改变下月县情';
  return el('main',{className:'title-screen'},el(M.SceneArt,{kind:'county'}),
    el('section',{className:'title-copy'},
      el('p',null,'浙江 · 净水县'),el('h1',null,'大明县令'),
      el('span',{className:'game-version','data-game-version':'ming_magistrate'},'v'+globalThis.GAME_VERSION),
      entry(saved?'继续游戏':'开始游戏',chapter,saved?v.resume:start),
      entry(town?'活县城 · 继续':'活县城 · 一河灯火',ledger,v.enterTown,{id:'town-start',className:'town-entry'}),
      el('div',{className:'title-tools'},saved&&B('重开四案',start),
        B('帮助与设置',()=>v.push('help')),B('字体大小',()=>v.push('font')))),
    (v.error||v.townError)&&el('p',{className:'save-error',role:'alert'},[v.error,v.townError].filter(Boolean).join(' ')));
 }
 function GameView(v){if(v.town)return M.TownUI.game(v);if(!v.game)return Title(v);const g=v.game,n=M.currentNode(g),teaching=M.sceneById[g.node].index<=M.sceneById['tutorial-order'].index;
  return el('div',{className:'game-shell'},el('header',{className:'game-top'},el('div',{className:'chapter-heading'},el('strong',null,teaching?'初到净水':M.chapters[g.chapter]),el('span',null,n.date)),el('nav',{'aria-label':'案卷与设置'},B('案卷',()=>v.push('records')),g.phase==='node'&&n.type==='puzzle'&&B('请求提示',()=>v.push('hint')),B('字体大小',()=>v.push('font')),B('帮助与设置',()=>v.push('help')))),v.replay&&el('div',{className:'replay-bar'},el('span',null,'教学回放'),B('退出教学回放',v.endReplay)),v.error&&el('p',{className:'save-error',role:'alert'},v.error),el('main',{className:'play-area'},g.phase==='ending'?Ending(v):g.phase==='result'?SceneView(v):['map','explore'].includes(n.type)?MapPage(v):n.type==='puzzle'?PuzzleView(v):SceneView(v)));
 }
 Object.assign(M,{Atlas,GameView});
})();
