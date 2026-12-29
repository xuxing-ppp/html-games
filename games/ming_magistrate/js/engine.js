/* Deterministic scene and puzzle rules. No clock, budget, text grading or old-save branch. */
(() => {
 'use strict';const M=globalThis.Ming,copy=x=>structuredClone(x);
 const own=(g,id)=>Object.hasOwn(g.documents,id);
 const current=g=>M.sceneById[g.node];
 const visit=g=>g.explorationFocus?M.explorationVisits[g.explorationFocus]:null;
 function node(g){const v=visit(g);return v?{...v,id:`visit-${g.explorationFocus}`,type:'visit',chapter:3,date:'九月',goal:'听完原话，再回舆图选择下一步'}:current(g);}
 function beats(g){
  const n=node(g),lead=M.firstInquiries[g.firstInquiry];
  if(lead&&n.id==='arrival')return [n.beats[0],{speaker:'narrator',text:lead.arrival}];
  if(lead&&n.id==='yamen')return [{speaker:'narrator',text:lead.yamen}];
  const reply=n.options?.find(o=>o.value===g.answers[n.id])?.reply??[];return [...(n.beats??[]),...reply.map(b=>({speaker:b[0],text:b[1]}))].map(b=>({...b,text:b.variable==='receipt'?M.receiptReplies[g.choices.receipt]:b.choiceEcho?M.sideConsequences[b.choiceEcho][g.choices[b.choiceEcho]]:b.text}));}
 function record(g){const n=node(g),b=beats(g)[g.beat];if(!b)return;g.read[n.id]=Math.max(g.read[n.id]??0,g.beat+1);if(b.speaker&&b.speaker!=='narrator'&&!g.people.includes(b.speaker))g.people.push(b.speaker);}
 function grant(g,ids=[],via){for(const id of ids)if(!own(g,id))g.documents[id]={chapter:g.chapter,via,acquired:node(g).date};}
 function enter(g,id){
  const n=M.sceneById[id];if(!n)return false;g.node=id;g.chapter=n.chapter;g.beat=0;g.phase='node';g.feedback=null;g.explorationFocus=null;
  if(!g.seenNodes.includes(id))g.seenNodes.push(id);grant(g,n.grant,n.title);
  for(const place of n.places??[])if(!g.knownPlaces.includes(place))g.knownPlaces.push(place);
  for(const place of n.visitPlaces??[])if(!g.visitedPlaces.includes(place))g.visitedPlaces.push(place);
  for(const p of n.people??[])if(!g.people.includes(p))g.people.push(p);
  for(const t of n.terms??[])if(!g.terms.includes(t))g.terms.push(t);
  for(const c of n.completed??[])if(!g.completed.includes(c))g.completed.push(c);
  if(n.target&&!g.knownPlaces.includes(n.target))g.knownPlaces.push(n.target);
  if(n.type==='explore')for(const p of Object.keys(M.explorationVisits))if(!g.knownPlaces.includes(p))g.knownPlaces.push(p);
  record(g);return true;
 }
 function initial(){const g={version:3,contentRevision:'mystery-expanded.2',ruleset:'scene-mystery',node:'arrival',chapter:0,phase:'node',beat:0,documents:{},facts:{},puzzleWork:{},solved:[],hints:{},answers:{},choices:{},life:[],trial:[],outcomes:[],completed:[],history:[],read:{},seenNodes:[],people:['you','shen'],terms:[],knownPlaces:['county','yamen','warehouse'],visitedPlaces:[],explored:[],explorationFocus:null,map:{zoom:1,x:0,y:0,selected:'county'},notes:[],nextNote:1,feedback:null,verdict:null};enter(g,'arrival');return g;}
 function sources(g,p){const ids=p.sources.filter(id=>own(g,id));if(p.id==='document-order'&&!own(g,'courier_register'))for(const id of ['scribe_statement','clerk_alibi'])if(own(g,id))ids.push(id);return [...new Set(ids)];}
 function work(g,p){return g.puzzleWork[p.id]??(p.kind==='order'?{order:p.items.map(i=>i.id)}:p.kind==='match'?{placements:{}}:{pair:[null,null]});}
 function grade(p,w){if(p.kind==='order')return Array.isArray(w.order)&&p.answer.length===w.order.length&&p.answer.every((x,i)=>x===w.order[i]);if(p.kind==='compare')return Array.isArray(w.pair)&&p.answer.every((x,i)=>x===w.pair[i]);return p.items.every(i=>w.placements?.[i.id]===p.answer[i.id]);}
 function exploreReady(g){return M.puzzles['document-order'].requiresAny.some(b=>b.every(id=>own(g,id)));}
 function log(g,title,text){g.history.push({chapter:g.chapter,date:node(g).date,title,text});}
 function end(g,type){g.verdict=type;g.phase='ending';g.feedback=null;log(g,'复审裁定',type==='complete'?'三轮事实相接，撤销相关指控，分别审办追缴。':type==='partial'?'按已证范围部分昭雪，未证责任留缺。':type==='settlement'?'接受限定责任的退补契，补粮赔偿与调任按契执行。':'三轮均未完整证明，交印离任，材料留待后查。');}
 function advance(g){const n=current(g);
  if(n.caseClose!==undefined&&!g.outcomes.some(o=>o.chapter===n.caseClose)){g.outcomes.push({chapter:n.caseClose,level:'full'});log(g,n.title,'已按原据办理，更正、收领和补给分别落实。');}
  if(n.index===M.sceneNodes.length-1){end(g,g.trial.every(r=>r.supported)?'complete':g.trial.some(r=>r.supported)?'partial':'dismissed');return;}
  enter(g,M.sceneNodes[n.index+1].id);
 }
 function saveWork(g,p){g.puzzleWork[p.id]??=copy(work(g,p));return g.puzzleWork[p.id];}
 function trialRecord(g,p,supported){g.trial.push({round:['old','delivery','responsibility'][p.trialRound],supported,evidence:supported?sources(g,p):[]});}
 function reduce(g,a){
  if(!g||typeof a?.type!=='string'||g.phase==='ending')return g;
  const n=node(g),p=n.type==='puzzle'?M.puzzles[n.puzzle]:null;
  if(a.type==='previousBeat'&&['scene','choice','visit'].includes(n.type)&&g.beat>0&&g.phase==='node'){const h=copy(g);h.beat--;return h;}
  if(a.type==='advance'){
   const h=copy(g);
   if(g.phase==='result'){advance(h);return h;}
   if(n.id==='arrival'&&g.beat===0&&!g.firstInquiry&&a.inquiry){
    if(!Object.hasOwn(M.firstInquiries,a.inquiry))return g;
    h.firstInquiry=a.inquiry;
    log(h,n.title,M.firstInquiries[a.inquiry].label);
   }
   if(n.type==='map'){if(!h.visitedPlaces.includes(n.target))h.visitedPlaces.push(n.target);advance(h);return h;}
   if(!['scene','choice','visit'].includes(n.type))return g;
   if(g.beat<beats(g).length-1){h.beat++;record(h);return h;}
   if(n.type==='choice'&&g.answers[n.id]===undefined)return g;
   if(n.type==='visit'){h.explorationFocus=null;h.beat=0;h.feedback=null;return h;}
   advance(h);return h;
  }
  if(a.type==='choose'&&n.type==='choice'&&g.phase==='node'&&g.beat===n.beats.length-1&&g.answers[n.id]===undefined){
   const o=n.options.find(o=>o.value===a.value);if(!o)return g;if(n.id==='settlement'&&o.value==='trade'&&!a.confirmed)return g;
   const h=copy(g);h.answers[n.id]=o.value;h.choices[n.key]=o.value;grant(h,o.grant,`${n.title}：${o.label}`);
   if(n.life!==undefined){if(h.life.length!==n.life)return g;h.life.push(o.value);}
   log(h,n.title,o.label);
   if(n.id==='settlement'&&o.value==='trade'){h.choices.trade=true;end(h,'settlement');return h;}
   if(o.reply.length){h.beat=n.beats.length;record(h);}else advance(h);return h;
  }
  if(a.type==='visit'&&n.type==='explore'&&!g.explorationFocus&&Object.hasOwn(M.explorationVisits,a.place)){
   const h=copy(g),v=M.explorationVisits[a.place];h.explorationFocus=a.place;h.beat=0;h.map.selected=a.place;h.feedback=null;
   if(!h.explored.includes(a.place))h.explored.push(a.place);if(!h.visitedPlaces.includes(a.place))h.visitedPlaces.push(a.place);
   grant(h,v.grant,v.title);for(const p of v.people)if(!h.people.includes(p))h.people.push(p);record(h);return h;
  }
  if(a.type==='finishExplore'&&n.type==='explore'&&!g.explorationFocus){if(!exploreReady(g))return g;const h=copy(g);advance(h);return h;}
  if(a.type==='mapView'){const v=a.viewport;if(!v||!['x','y','zoom'].every(k=>Number.isFinite(v[k]))||v.zoom<1||v.zoom>3||Math.abs(v.x)>1500||Math.abs(v.y)>1500)return g;const h=copy(g);h.map={...h.map,...v};return h;}
  if(a.type==='mapSelect'&&g.knownPlaces.includes(a.place)){const h=copy(g);h.map.selected=a.place;return h;}
  if(a.type==='note'&&g.chapter>=3&&typeof a.text==='string'&&a.text.trim()&&a.text.length<=2000&&g.notes.length<120){const h=copy(g);h.notes.push({id:h.nextNote++,text:a.text,document:a.document&&own(g,a.document)?a.document:null});return h;}
  if(a.type==='editNote'&&g.chapter>=3&&typeof a.text==='string'&&a.text.length<=2000){const h=copy(g),x=h.notes.find(x=>x.id===a.id);if(!x)return g;x.text=a.text;return h;}
  if(a.type==='removeNote'&&g.chapter>=3){if(!g.notes.some(x=>x.id===a.id))return g;const h=copy(g);h.notes=h.notes.filter(x=>x.id!==a.id);return h;}
  if(!p||g.phase!=='node')return g;
  if(a.type==='hint'){const h=copy(g);h.hints[p.id]=Math.min(3,(h.hints[p.id]??0)+1);return h;}
  if(a.type==='place'&&p.kind==='match'&&p.items.some(i=>i.id===a.item)&&p.targets.some(t=>t.id===a.target)){const h=copy(g);saveWork(h,p).placements[a.item]=a.target;h.feedback=null;return h;}
  if(a.type==='pair'&&p.kind==='compare'&&[0,1].includes(a.side)&&p.panels[a.side].fields.some(f=>f.id===a.field)){const h=copy(g);saveWork(h,p).pair[a.side]=a.field;h.feedback=null;return h;}
  if(a.type==='order'&&p.kind==='order'&&Array.isArray(a.order)&&a.order.length===p.items.length&&new Set(a.order).size===p.items.length&&a.order.every(id=>p.items.some(i=>i.id===id))){const h=copy(g);saveWork(h,p).order=[...a.order];h.feedback=null;return h;}
  if(a.type==='submitPuzzle'){
   const h=copy(g),w=saveWork(h,p),valid=grade(p,w);
   if(!valid){h.feedback={kind:'wrong',text:p.wrong};return h;}
   if(!h.solved.includes(p.id))h.solved.push(p.id);
   for(const f of p.facts)h.facts[f]={sources:sources(h,p),via:p.id};
   if(p.trialRound!==undefined)trialRecord(h,p,true);
   log(h,p.title,p.factText);h.phase='result';h.feedback={kind:'correct',text:p.trialRound===2&&h.trial.some(r=>!r.supported)?'本轮各人的行为与责任得到核明。前两轮已经留下的证明缺口仍然保留，主审将分别说明哪些指控撤销、哪些事项继续补办，不把本轮采信当成全案完整翻案。':p.success,...(p.resultReaction?{reaction:copy(p.resultReaction)}:{})};for(const speaker of [p.resultSpeaker,p.resultReaction?.speaker])if(speaker&&speaker!=='narrator'&&!h.people.includes(speaker))h.people.push(speaker);return h;
  }
  if(a.type==='limitRound'&&p.trialRound!==undefined&&a.confirmed){const h=copy(g);trialRecord(h,p,false);log(h,p.title,'主动结束本轮补证，按现有范围裁定。');h.phase='result';h.feedback={kind:'limited',text:'本轮未形成完整证明，主审只采能核实的部分。你已明确选择结束本轮补证；后续轮次仍可分别说明。'};return h;}
  return g;
 }
 Object.assign(M,{initial,reduce,currentNode:node,sceneBeats:beats,puzzleWork:work,gradePuzzle:grade,puzzleSources:sources,exploreReady,lifeRoute:g=>g.life.filter(x=>x==='office').length>=3?'office':'letters',caseDate:g=>node(g).date});
})();

/* The town is a separate, bounded campaign. The monthly record is the only
   source of truth for later visits, available proof, and the winter coda. */
(() => {
  'use strict';
  const M = globalThis.Ming;
  const blank = () => ({asked: [], helped: false, proof: [null, null], order: null});
  function initial() {
    return {version: 1, ruleset: 'river-lanterns', records: [blank()],
      screen: 'map', location: null, claim: 0, rejected: null, act: 0};
  }
  const current = g => g.records.at(-1);
  const month = g => g.records.length - 1;
  function past(g, count = g.records.length) {
    const records = g.records.slice(0, count);
    const [april, may, june, july, august, september] = records.map(r => r.order);
    const [light, swim, lessons, packet, herb, review] = records.map(r => r.helped);
    const hurt = records.map(r => M.townBook.injuries[r.order]).filter(Boolean);
    return {april, may, june, july, august, september, light, swim, lessons, packet, herb, review, hurt,
      fed: ['open', 'borrow'].includes(april), monopoly: april === 'borrow' && june !== 'bargain',
      flood: ['blame', 'sand'].includes(may), gate: may === 'toll' && june !== 'bargain',
      taxLate: june === 'delay' || (june === 'report' && ['blame', 'sand'].includes(may))};
  }
  function chapter(g, index = month(g)) {
    const h = past(g, index);
    const book = M.townBook.months[index](h);
    if(index>0&&g.records[0].asked.includes('dock'))book.visits.dock.talk=M.townBook.dockTalk(index,h);
    // A light and a night school make new, independent evidence possible.
    if (index === 3 && h.light && h.april === 'open') {
      book.visits.village = {
        person: 'family', art: 'relief-doorway',
        words: '那盏借来的大红灯，夜里挂在树上。接粮的人每来一家，林姑娘就往灯纸上添一笔。',
        ask: '请她把灯纸揭下来', answer: '十二家，每家几斗，都写在上头。船工藏着收条，我们留着灯罩。',
        item: {name: '北渡红灯罩', text: '四月初九县仓来米，村口红灯纸上十二户各押实收，共计三十石。'}
      };
      book.claims[0].also = 'village';
    }
    if (index === 4 && h.lessons) {
      book.visits.village = {
        person: 'widow', art: 'relief-doorway',
        words: '孩子在夜课上认得“许”字。送油那会儿，偏要送货人也留个名。',
        ask: '取出夜课的习字本', answer: '这行歪歪扭扭的是我儿子写的。底下这个，可是送油人自己签的名。',
        item: {name: '习字本上的签收', text: '许慎行亲签，送到六壶灯油，官封完整。页边还抄着一整行“清”字。'}
      };
      book.claims[1].also = 'village';
    }
    return book;
  }
  const items = (g, i = month(g)) => {
    const book = chapter(g, i);
    return g.records[i].asked.filter(id => book.visits[id].item);
  };
  function objection(g) {
    if (!g.rejected) return '';
    const book = chapter(g), site = book.visits[g.rejected];
    const relevant = book.claims.some(c => c.proof === g.rejected || c.also === g.rejected);
    const reason = relevant ? '这份材料说的是另一件事。' : M.townBook.objections[month(g)][g.rejected];
    return '「' + site.item.name + '」' + reason + ' 还可换证或再访。';
  }
  function blocked(g, order) {
    const r = current(g), book = chapter(g);
    if (!items(g).length) return '先在城里追问一件证物';
    // The messenger is accused in the second statement. The other wrongful
    // verdicts concern the first one, regardless of which was heard first.
    if (order.injury && r.proof[order.id === 'scapegoat' ? 1 : 0]) return '已查明这项指控不实';
    const missing = r.proof.findIndex((proof, i) => i < order.need && !proof);
    if (missing >= 0) return '须先质证「' + book.claims[missing].subject + '」';
    return '';
  }
  function reduce(g, {type, id, confirmed}) {
    const r = current(g), book = chapter(g), view = g.screen;
    const update = (record, changes = {}) =>
      ({...g, ...changes, records: [...g.records.slice(0, -1), {...r, ...record}]});
    const move = (screen, location = null) => ({...g, screen, location, rejected: null});
    if (view === 'ending') {
      if (type === 'next' && g.act < ending(g).acts.length - 1) return {...g, act: g.act + 1};
      if (type === 'previous' && g.act > 0) return {...g, act: g.act - 1};
      return g;
    }
    if (view === 'result') {
      if (type !== 'next') return g;
      if (g.records.length === M.townBook.months.length) return move('ending');
      return {...initial(), records: [...g.records, blank()]};
    }
    const place = book.visits[g.location];
    switch (type) {
      case 'map': return move('map');
      case 'visit':
        if (typeof id === 'string' && Object.hasOwn(book.visits, id)) return move('visit', id);
        break;
      case 'ask':
        if (view === 'visit' && !r.asked.includes(g.location))
          return update({asked: [...r.asked, g.location]});
        break;
      case 'aid':
        if (view === 'visit' && place.favor && r.asked.includes(g.location) && !r.helped && confirmed === true)
          return update({helped: true});
        break;
      case 'court': return move('court');
      case 'speak':
        if (view === 'court' && (id === 0 || id === 1)) return {...g, claim: id, rejected: null};
        break;
      case 'present': {
        if (view !== 'court' || r.proof[g.claim] || !items(g).includes(id)) break;
        const c = book.claims[g.claim];
        if (id !== c.proof && id !== c.also) return {...g, rejected: id};
        const proof = [...r.proof];
        proof[g.claim] = id;
        return update({proof}, {rejected: null});
      }
      case 'rule': {
        if (view !== 'court' || confirmed !== true) break;
        const order = book.orders.find(o => o.id === id);
        if (order && !blocked(g, order)) return update({order: id}, {screen: 'result', rejected: null});
        break;
      }
    }
    return g;
  }

  function status(g) {
    const h = past(g);
    return {
      village: !h.may ? h.april ? h.fed ? '炊烟又起' : '借米度日' : '屋脊待救' :
        h.flood ? '低田积水' : h.gate ? '禾苗齐整' : '补种秋豆',
      dock: !h.august ? h.monopoly ? (month(g) >= 3 ? '陆家独渡' : '秋渡已许') : h.gate ? '设栅收钱' : h.light ? '灯下接渡' :
        h.april ? '渡船复行' : '缆绳未解' :
        ({lamps: '两岸长明', rescue:'护船值夜', watch: '各铺值夜', ban: '夜渡停航', expel: '灯火又灭'})[h.august],
      market: !h.june ? h.gate ? '米价上涨' : '早市开张' :
        ({bargain: '撤栅还渡', report: h.flood ? '灾田请缓' : '按亩催租', split: '铺户垫税', delay: '钱铺惜贷', seize: '织机已卖'})[h.june],
      inn: h.packet ? '梁上藏证' : h.lessons ? '打烊夜课' : h.swim ? '棚里教水' : h.light ? '缺了一灯' : '街坊闲话',
      store: h.herb ? '满廊药香' : !h.april ? '三十石米' :
        h.april === 'open' ? '开仓见底' : h.monopoly ? '官米未动' : '赈米已发'
    };
  }

  function ending(g) {
    const h = past(g);
    const appeal = h.september === 'appeal', promoted = h.september === 'accept';
    const reopened = appeal && h.packet, redress = h.review && !promoted;
    const unresolved = h.hurt.length && !redress;
    const pending = h.july === 'defer' && !reopened;
    // 查清府衙拦状，和核定县令自己经手的错案，分别落笔。
    const suspended = h.hurt.length > 1 || h.july === 'scapegoat';
    const outcome = promoted ? ['伞下新官', 'mystery-governor', '任命果然下来了。赴任那天，沈砚把伞留在旧衙后门。他说新地方雨小，用不着。'] :
      pending ? ['印匣未归', 'ending-exile', '七月旧案仍缺原据。府里收回县印，令你到府城听候再勘。沈砚租了间小屋，窗外也有一条河。'] :
      h.september === 'resign' ? ['一舟归去', 'ending-town', '接印的后任问你，县里最难办的是什么。你指了指门外那排等着喊冤的人，把板凳让给了他。'] :
      unresolved ? ['尚欠一纸', 'ending-town', reopened ?
        '府衙的案子查明了，你的差事却还停着。主官翻完送来的旧状，问：“你自己判下的那几件，可曾具名请查？”' :
        '年关，衙门收到一封没署名的信。里头只问：“轮到我们了么？”'] :
      reopened && suspended ? ['印匣未归', 'ending-exile', h.july === 'scapegoat' ?
        '主官把当日那张拟供推回你面前。蒋得顺压信一款已经勾去，底下推责的签押却是你的。你仍须停职听勘。' :
        '几宗错案并排摆在案上，每一张都有你的印。主官收下了自劾书，命你停职听勘，印匣暂交旁人。'] :
      reopened && h.hurt.length ? ['县门常开', 'ending-town', '自劾书随卷呈上，处分也记在了你的官册里。领回印匣那天，你去堂下等那位受了冤的人。'] :
      reopened ? ['一河灯火', 'ending-justice', h.flood ?
        '复核过后，你领回了印匣。主官随匣送回一张北渡堤图，低田那二十亩，朱笔圈着，等你具报来春怎么补种。' :
        '复核过后，你领回了印匣。沈砚已经在堂下摆好长凳，来递状的人坐了满满一排。'] :
      appeal ? ['桥边候审', 'ending-town', '差役认了拦状。府里仍在查是谁授意。你在桥边租了一间屋，每日都能听见堂鼓。'] :
      ['县门常开', 'ending-town', '县门前搭起了棚。下雪那天，天还没亮，你就看见棚里亮着一盏读状的小油灯。'];
    const lines = [outcome[2]];
    if (reopened) lines.push('封存的底稿与七月旧卷相合。签押房拦状一事查到顾廷章名下，他被停职。');
    if (h.hurt.length) lines.push(h.hurt.join('、') + (redress ?
      '的旧案逐一重查，错押和错罚撤销。卷里多了你的自劾，耽误的生计却没法一笔勾回。' : '的名字还在旧卷上。送走旧年，他们仍等着一纸更正。'));
    if (h.july === 'defer' && reopened) lines.push('主官调回原证复查，撤了七月换状后压在你名下的指控。');
    if (h.july === 'private') lines.push('官册里那笔迟报的处分，跟着你的名字过了年。');
    const townStart = lines.length;
    if (h.june === 'bargain') lines.push('两处收费口撤了，河上又有小生意。隐田那一页却被陆家当成了人情，年末送礼的轿子抬了三回来。');
    if (h.monopoly || h.gate) lines.push(h.monopoly && h.gate ? '陆家的渡牌和木栅只隔三丈。百姓过一趟河，交两遍钱。' :
      h.gate ? '木栅护住了堤，也挡住小本生意。如今几个村子合租一条船，轮着去赶集。' : '三个月的独渡契满了。旧船回埠时，先把陆家的价牌翻过去，写上“今日不收钱”。');
    lines.push(h.flood ? '漫过水的二十亩没收到粮。来春补种的种子，是各家一把一把匀出来的。' :
      h.june === 'report' ? '田亩终于归回原户。吴秋娘开春翻土，再没见过那张多出二十亩的税单。' : '北渡的堤挡住了秋潮。冬日暖时，吴长生坐在堤顶晒他的刨子。');
    lines.push((h.august === 'rescue' ? '许家赔来的药赶上了八月末那场秋寒。' : h.herb ? '八月晾的草药救了好几家人的急。' : '药船沉掉的那批药，入冬才补回来。') +
      (h.august === 'lamps' ? '王家的小儿长高了半个头。点灯时，他已经不用踮脚。' :
      h.august === 'rescue' ? '孩子们天天去问，明年春天，老爷子还肯来教凫水么？' :
      h.august === 'watch' ? '轮到酒楼守灯的晚上，船客还能喝上一口热汤。' : '最后一班摆渡改在黄昏。天一黑，河上就静了。'));
    lines.push(h.light ? '除夕，酒楼那盏旧灯送了回来。掌柜摇摇头，又托人挂回北渡。他说，还是在那里好看。' :
      h.april === 'open' ? '除夕，船工送来一小袋新米。十二家人各抓了一把，请你也尝尝北渡的饭。' : '年三十，河面飘来一盏孩子糊的纸灯。船工收了桨，等它漂过去。');
    return {title: outcome[0], lines, acts: [
      {title: outcome[0], art: outcome[1], name: '年关的公文', lines:lines.slice(0,townStart)},
      {title: '过冬的生计', art:h.flood?'winter-relief':'market', name:'街坊传来的话', lines:lines.slice(townStart,-1)},
      {title: '除夕', art: 'river-night', name: '最后一趟渡船', lines:lines.slice(-1)}
    ]};
  }
  M.Town = {initial, current, month, chapter, items, past, objection, blocked, reduce, status, ending};
})();
