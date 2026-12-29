/* One in-game reader with a navigation stack, shared originals and no duplicate help catalog. */
(() => {
 'use strict';const M=globalThis.Ming,{el}=M;
 const B=(t,fn,p={})=>el('button',{onClick:fn,...p},t);
 const prose=(...p)=>el('div',{className:'reader-prose'},p.map(t=>el('p',null,t)));
 const labels={records:'案卷',dossier:'案情与材料',people:'人物与往来',recap:'剧情回顾',sources:'史料笺',bibliography:'完整书目',creation:'创作说明',help:'帮助与设置',instructions:'操作说明',motion:'动态效果',sound:'声音',saveInfo:'当前存档说明',font:'字体大小',map:'净水县境',notes:'随手记',hint:'当前谜题提示',restart:'重新开始游戏？',limited:'结束本轮补证？',trade:'接受限定责任的交易？'};
 function title(page){return page.type==='document'?M.mysteryDocuments[page.id]?.title:page.type==='person'?M.people[page.id]?.name:page.type==='source'?M.sources[page.id]?.title:page.type==='place'?M.places[page.id]?.name:page.type==='term'?page.term:labels[page.type]??M.TownUI?.labels[page.type]??'查阅';}
 function Document(v,id){const d=M.mysteryDocuments[id];if(!d||!v.game?.documents[id])return prose('这份材料尚未获得。');const meta=v.game.documents[id];return el('article',{className:'original-document'},el('div',{className:'document-origin'},el('p',null,d.kind,' · 相关人物：',M.people[d.person]&&B(M.personCaption(d.person),()=>v.push('person',{id:d.person}),{className:'document-person','data-focus-key':'person-link-'+d.person,'aria-label':'人物资料：'+M.personCaption(d.person)})),el('p',null,'事情发生：',d.eventDate),el('p',null,'文书写于：',d.written==='查访当日'?meta.acquired:d.written),el('p',null,'材料来自：',meta.via)),d.text.map((p,index)=>el('section',null,el(M.Prose,{text:p,onTerm:term=>v.push('term',{term}),readingKey:`document-${id}-${index}`}),v.game.chapter>=3&&B('摘入随手记',()=>{v.dispatch({type:'note',text:p,document:id});v.toast('已摘入随手记');}))));}
 function Dossier(v){const g=v.game,chapter=v.ui.recordChapter??g.chapter;return el('div',null,el('nav',{className:'record-tabs'},M.chapters.slice(0,g.chapter+1).map((label,i)=>B(label,()=>v.set({recordChapter:i}),{'aria-pressed':i===chapter}))),el('h3',null,'已证事实'),Object.entries(g.facts).filter(([id])=>M.factDefinitions[id].chapter===chapter).map(([id,f])=>el('article',{className:'fact-entry'},el('p',null,M.factDefinitions[id].text),f.sources.map(id=>B(M.mysteryDocuments[id].title,()=>v.push('document',{id}))))),!Object.keys(g.facts).some(id=>M.factDefinitions[id].chapter===chapter)&&prose('暂无已证事实。'),el('h3',null,'已得材料'),el('div',{className:'record-list'},Object.keys(g.documents).filter(id=>g.documents[id].chapter===chapter).map(id=>B([el('strong',null,M.mysteryDocuments[id].title),el('span',null,M.mysteryDocuments[id].kind,' · ',M.mysteryDocuments[id].eventDate)],()=>v.push('document',{id}),{'data-document-id':id}))));}
 function Recap(v,scene){const g=v.game;if(scene){let temp={...g,node:scene,explorationFocus:null};if(scene.startsWith('visit-'))temp={...g,node:'autumn-explore',explorationFocus:scene.slice(6)};const n=M.currentNode(temp),count=g.read[scene]??0;return el('div',{className:'recap-copy'},el('h3',null,n.title),M.sceneBeats(temp).slice(0,count).map((b,index)=>el('section',null,el('strong',null,b.speaker==='narrator'?'':M.personCaption(b.speaker)),el(M.Prose,{text:b.text,onTerm:term=>v.push('term',{term}),readingKey:`recap-${scene}-${index}`}))));}
  return el('div',{className:'record-list'},[...g.seenNodes,...g.explored.map(p=>'visit-'+p)].filter(id=>g.read[id]).map(id=>B((M.sceneById[id]??M.explorationVisits[id.slice(6)]).title,()=>v.push('recap',{scene:id}))));}
 // Read the active question and the player's own record. Keep hints in their separate reader.
 function CaseBookmark(v){
  const g=v.game,n=M.currentNode(g),last=g.history.at(-1);
  const heading=g.chapter<4?'第'+'一二三四'[g.chapter]+'案 · ':'';
  const p=n.type==='puzzle'&&M.puzzles[n.puzzle];
  const questions=['这笔粮，究竟该向哪一户催收？','那夜装上船的粮食去了哪里？','名册上记的人，和领到粮的人，是同一个吗？','这份供词和原来的文书对得上吗？','哪几件事有原据，能经得起堂上追问？'];
  let next=questions[g.chapter];
  if(g.phase==='ending')next='四案已毕。可从剧情回顾重读当日的证词。';
  else if(g.phase==='result')next=g.feedback?.kind==='limited'?'本轮补证已止，回堂听取裁定。':'这一步已核清，回到案头听完下文。';
  else if(p)next=p.instruction;
  else if(n.type==='map')next=n.goal||'前往'+M.places[n.target].name+'查访。';
  else if(n.type==='explore')next=M.exploreReady(g)?'已有材料可整理。可回案头，也可继续查访。':'在舆图上挑一处查访，问清那几天发生的事。';
  else if(n.type==='visit')next='听完这处的原话，再回舆图挑下一站。';
  else if(n.type==='choice')next=g.answers[n.id]!==undefined?'已有定夺，接着看下文。':
   g.beat===n.beats.length-1?'该拿个主意了。可先重读这一段，再回去作答。':'听完这段话，再作答。';
  else if(g.outcomes.some(o=>o.chapter===g.chapter))next='本案已结。打开「案情与材料」可查当时的原据。';
  const papers=p&&g.phase==='node'?M.puzzleSources(g,p):[];
  return el('section',{className:'case-bookmark'},
   el('strong',null,heading,M.chapters[g.chapter],'　',n.title),
   el('p',null,next),
   papers.length?el('nav',{'aria-label':'眼下可查的原文'},papers.map(id=>B(M.mysteryDocuments[id].title,()=>v.push('document',{id}),{'data-focus-key':'paper-'+id}))):
    last?.chapter===g.chapter&&el('p',{className:'case-last'},'上记 · ',last.title,'　',last.text),
   g.phase==='node'&&!!g.read[n.id]&&(n.type==='choice'||g.read[n.id]>1)&&
    B('重读这一段',()=>v.push('recap',{scene:n.id}),{'data-focus-key':'reread-scene'}));
 }
 function Library(v){
  const page=v.ui.pages.at(-1);if(!page)return null;const g=v.game;let content,footer,wide=false;
  const menu=items=>el('nav',{className:'reader-menu'},items.map(([label,type,args])=>B(label,()=>v.push(type,args))));
  if(page.type==='records')content=el('div',null,CaseBookmark(v),menu([['案情与材料','dossier'],['人物与往来','people'],['剧情回顾','recap'],['史料笺','sources']]));
  if(page.type==='dossier')content=Dossier(v);
  if(page.type==='document')content=Document(v,page.id);
  if(page.type==='people')content=el('div',null,el('div',{className:'people-index'},g.people.filter(id=>id!=='you').map(id=>B([el(M.Portrait,{person:id,older:M.personBiography(id,g,{endingActRead:v.ui.endingActRead}).portraitAge==='older'}),el('strong',null,M.people[id].name),el('span',null,M.personBiography(id,g,{endingActRead:v.ui.endingActRead}).role)],()=>v.push('person',{id}),{'data-person-id':id,'data-focus-key':'person-index-'+id}))),el('h3',null,'收到的往来'),el('div',{className:'record-list'},Object.keys(g.documents).filter(id=>M.mysteryDocuments[id].kind==='往来').map(id=>B(M.mysteryDocuments[id].title,()=>v.push('document',{id})))));
  if(page.type==='person'){const p=M.personBiography(page.id,g,{endingActRead:v.ui.endingActRead});content=el('article',{className:'person-reading'},el('div',{className:'person-intro'},el(M.Portrait,{person:page.id,older:p.portraitAge==='older'}),el('div',null,el('p',{className:'person-role'},p.role),prose(...p.paragraphs))),g&&el('div',{className:'record-list'},Object.keys(g.documents).filter(id=>M.mysteryDocuments[id].person===page.id).map(id=>B(M.mysteryDocuments[id].title,()=>v.push('document',{id})))));}
  if(page.type==='recap')content=Recap(v,page.scene);
  if(page.type==='sources')content=el('div',null,menu([['创作说明','creation'],['完整书目','bibliography']]),M.sourceTopics.map(t=>el('section',{className:'source-topic'},el('h3',null,t.title),el('p',null,t.intro),t.notes.map(id=>B(M.sources[id].title,()=>v.push('source',{id}))))));
  if(page.type==='source'){const s=M.sources[page.id];content=el('div',null,prose(...s.paragraphs),s.connection&&el('section',{className:'source-connection'},el('h3',null,'与本案的关系'),el('p',null,s.connection)),s.quote&&el('blockquote',null,s.quote),el('h3',null,'出处'),s.references.map(r=>el('p',null,M.bibliography.find(b=>b.id===r.book).title,' · ',r.locator,r.url&&el('a',{href:r.url,target:'_blank',rel:'noopener noreferrer'},'完整出处（需联网）'))));}
  if(page.type==='bibliography')content=el('div',null,M.bibliography.map(b=>el('article',{className:'source-topic'},el('h3',null,b.title),prose(b.edition,b.locator),el('a',{href:b.url,target:'_blank',rel:'noopener noreferrer'},'完整出处（需联网）'))));
  if(page.type==='creation')content=prose('故事发生在嘉靖四十年的浙江。净水县、主角与地方案件为创作；海瑞、戚继光、胡宗宪等真实人物的会面及书信，依时代背景编写。');
  if(page.type==='help')content=el('div',null,menu([['操作说明','instructions'],['减少动态效果','motion'],['声音','sound'],['当前存档说明','saveInfo']]),B('重看教学',v.startReplay),g&&B('返回标题',()=>{v.close();v.home();}),g&&B('重新开始',()=>v.push('restart')));
  if(page.type==='instructions')content=el('div',{className:'instructions-copy'},el('dl',{className:'operation-reference'},[['归类','选纸签 → 选归属'],['排序','上移／下移'],['对照','两边各选一项']].map(([name,method])=>el('div',null,el('dt',null,name),el('dd',null,method)))),prose('整理好后，点“出示整理结果”。'),el('details',{'data-disclosure-key':'keyboard'},el('summary',null,'键盘操作'),prose('Tab 选择控件，回车或空格确认，Esc 返回。')));
  if(page.type==='sound')content=el('div',{className:'sound-controls'},[['music','背景音乐'],['effects','音效']].map(([key,label])=>{
   const volume=M.sound.get(key),id='sound-'+key;
   const value=el('span',{className:'sound-value','aria-hidden':'true'},volume+'%');
   return el('div',{className:'sound-control'},el('label',{for:id},label),value,
    el('input',{id,type:'range',min:0,max:100,value:volume,'aria-valuetext':volume+'%','data-focus-key':id,onInput:event=>{
     const slider=event.currentTarget,level=slider.valueAsNumber;
     M.sound.set(key,level);
     value.textContent=level+'%';
     slider.setAttribute('aria-valuetext',level+'%');
    }}));
  }));
  if(page.type==='motion')content=el('div',null,v.systemReduced&&prose('已跟随系统减少动态效果。'),B(v.reduced?'减少动态效果：开':'减少动态效果：关',()=>v.setReduced(!v.reduced),{'aria-pressed':v.reduced,disabled:v.systemReduced}));
  if(page.type==='saveInfo')content=prose('进度自动保存在当前浏览器。换浏览器、换文件地址或清理浏览数据后，可能无法继续。','若出现保存失败提醒，请暂时保留页面。');
  if(page.type==='font')content=el('div',null,el('div',{className:'font-choices'},[[18,'小'],[20,'中'],[22,'大']].map(([size,label])=>B([el('span',{style:{'font-size':size+'px'}},'净水一页'),el('strong',null,label,v.font===size?' · 当前':'')],()=>v.setFont(size),{'aria-pressed':v.font===size,'data-font-size':size,'data-focus-key':'font-'+size}))));
  if(page.type==='term')content=el('div',{className:'term-definition'},prose(M.terms[page.term]));
  if(page.type==='place'){const p=M.places[page.id];content=prose(p.description);}
  if(page.type==='map'){wide=true;content=M.Atlas(v);}
  if(page.type==='notes'){let note=v.ui.noteDraft??'';content=el('div',null,prose('记下你的想法。'),el('form',{onSubmit:e=>{e.preventDefault();if(note.trim()){v.ui.noteDraft='';v.dispatch({type:'note',text:note});}}},el('textarea',{rows:3,maxlength:2000,'aria-label':'写一条随手记',value:note,'data-focus-key':'note-draft',onInput:e=>{note=e.target.value;v.ui.noteDraft=note;}}),el(M.Action,{label:'留下这条笔记',type:'submit'})),g.notes.map(x=>el('article',{className:'note-entry'},x.document&&B('原文：'+M.mysteryDocuments[x.document].title,()=>v.push('document',{id:x.document})),el('textarea',{value:x.text,rows:3,maxlength:2000,'aria-label':'编辑笔记'+x.id,'data-focus-key':'note-'+x.id,onInput:e=>v.dispatch({type:'editNote',id:x.id,text:e.target.value},false)}),B('删除此条',()=>v.dispatch({type:'removeNote',id:x.id})))));}
  if(page.type==='hint'){const p=M.puzzles[M.currentNode(g).puzzle],level=g.hints[p.id]??0;content=el('div',null,p.hints.slice(0,level).map((text,i)=>el('section',{className:'hint-step'},el('h3',null,['先看哪里','对照哪些材料','逐步做法'][i]),el('p',null,text))));footer=level<3?B(['先给一点方向','再指出相关材料','看逐步做法'][level],()=>v.dispatch({type:'hint'})):B('返回这道题',v.close);}
  if(page.type==='restart'){content=prose('重新开始会替换当前游戏进度，从到任场景开始。');footer=[B('保留当前进度',v.back),B('确认重新开始',v.restart,{className:'primary'})];}
  if(page.type==='trade'){content=prose('陆、许今冬另交四百石，已核灾户今冬拿到赔偿，你获得调任。代价是呈文只报县内错账：顾廷章保住职位，许家设单不再获完整追究，陶承简仍因改账受处分。','若继续复审，已有冬赈照常；额外追偿等明年春按裁定执行，不保证与本契同等赔付。确认接受后按交易结案，不再进行本次完整复审。');footer=[B('返回，继续复审',v.back),B('接受退补交易',()=>{v.close();v.dispatch({type:'choose',value:'trade',confirmed:true});},{className:'primary'})];}
  if(page.type==='limited'){content=prose('确认后，本轮不再继续补证，主审只按眼前能够核实的部分作出裁定。本轮若未完整证明，将影响最终翻案的范围。','尚未理清时，可返回整理或请求提示。');footer=[B('返回，继续整理',v.back),B('自愿结束本轮补证',()=>{v.close();v.dispatch({type:'limitRound',confirmed:true});},{className:'primary'})];}
  if(page.type.startsWith('town'))({content,footer}=M.TownUI.read(v,page));
  const previous=v.ui.pages.at(-2),parentName=previous?({source:'史料文章',document:'材料原文',person:'人物资料',recap:'剧情回顾'}[previous.type]??title(previous)):'游戏',backLabel='返回'+parentName;
  return el('dialog',{className:`library ${wide?'library-wide':''} library-${page.type}`,'aria-labelledby':'library-title',onCancel:e=>{e.preventDefault();v.back();}},el('header',{className:'library-header'},B('← '+backLabel,v.back,{className:'reader-back'}),el('h2',{id:'library-title'},title(page)),page.type!=='font'&&B('字体大小',()=>v.push('font')),B('关闭',v.close,{'aria-label':'关闭查阅，回到游戏'})),el('div',{className:`library-body folio-reading ${wide?'map-reader':''}`,'data-scroll-key':`page-${page.type}-${page.id??page.scene??page.term??''}`,tabIndex:0},content),footer&&el('footer',{className:'library-footer'},footer));
 }
 Object.assign(M,{Library,pageTitle:title});
})();
