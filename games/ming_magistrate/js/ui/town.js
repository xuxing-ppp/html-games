/* County atlas, conversations and court. Only the engine decides what counts. */
(() => {
  'use strict';
  const M = globalThis.Ming, T = M.Town, {places} = M.townBook, {el} = M;
  const button = (label, onClick, attrs = {}) => el('button', {onClick, ...attrs}, label);
  const action = (label, onClick, primary = false, extra = {}) =>
    el(M.Action, {label, onClick, className: primary ? 'primary' : 'town-soft', ...extra});
  const p = (text, className) => el('p', {className}, text);
  const reading = (key, ...children) => el('article', {
    className: 'town-reading folio-reading', 'data-scroll-key': 'town-' + key, tabIndex: 0
  }, children);
  const portrait = person => el('span', {className: 'town-face'}, el(M.Portrait, {person}));
  const named = person => M.personCaption(person);
  const itemLine = item => el('div', {className: 'town-document'}, el('strong', null, item.name), p(item.text));
  const labels = {
    townMenu: '县城与设置', townHow: '怎样办案', townRestart: '从四月重来？',
    townOrders: '拟判', townConfirm: '落印前', townErrand: '应下这件事？',
    townProof: '当堂出示', townItems: '本月证物', townLog: '县中手札', townHint: '再想一想'
  };
  const pin = {village:[20,30], inn:[37,50], market:[56,42], dock:[28,75], store:[79,60], court:[68,24]};
  const colors = ['#b45135', '#913d29', '#bf6931'];
  const path = (d, fill, attrs) => el('path', {d, fill, ...attrs});
  function light(x,y,n) {
    return el('g', {transform:'translate(' + x + ' ' + y + ')'},
      el('g', {className:'town-lantern',style:{'animation-delay':(-n*.35)+'s'}},
        path('M-11 0L10 0M0 0V8M0 31L1 44', 'none', {stroke:'#4f4534',strokeWidth:2}),
        el('circle',{cx:0,cy:20,r:35,fill:'#ffca75',opacity:.18}),
        el('ellipse',{cx:0,cy:20,rx:13,ry:14,fill:colors[n%3],stroke:'#793923',strokeWidth:1.6}),
        path('M-6 8Q-11 21 -5 31L7 31Q11 21 5 8Z','#ee9350'),
        path('M-6 7H6M-6 33H6','none',{stroke:'#643722',strokeWidth:3})));
  }
  // The overlays share the painting's 1536 × 1024 coordinates. Nothing moves
  // the buttons or changes their hit targets while boats and rain move.
  function landscape(g) {
    const h = T.past(g), i = T.month(g);
    const boat = el('g', {className:'town-ferry'},
      path('M0 24Q65 30 124 17L109 30Q54 42 13 33Z','#5c4731',{stroke:'#403f31',strokeWidth:2}),
      path('M29 24L37 9Q40 -2 48 1L78 3Q90 5 91 23Z','#b99965',{stroke:'#54432c',strokeWidth:2}),
      path('M39 24Q48 -7 54 2M63 23Q69 -4 78 3M97 25L99 6L105 6L109 24M99 1L102 -2 106 3 99 4M86 3L146 41',
        '#464b40',{stroke:'#403b2c',strokeWidth:2}),
      path('M18 38L95 36M-20 42L35 42M97 38L122 35','none',{stroke:'#fffced',strokeWidth:2,opacity:.8}));
    return el('svg', {viewBox:'0 0 1536 1024',className:'town-river', 'aria-hidden':'true'},
      h.flood && path('M45 497Q190 458 298 442L516 510 451 620 171 588 20 560Z','#79999e',{opacity:.42}),
      i === 4 && [278,312,387,701,883,1055,1286].map((x,n)=>light(x,[369,344,373,558,451,395,580][n],n)),
      i!==4 && h.may && !h.flood && path('M51 503L353 449 486 507 407 603 270 587 55 550Z','#c7b04f',{opacity:.32}),
      h.gate && path('M537 695L641 654M543 705L646 664M556 701L550 683M598 682L592 666M632 669L622 645',
        'none',{stroke:'#6a4c34',strokeWidth:7}),
      i !== 4 && h.august !== 'ban' && boat,
      [0,1,2].map(n=>el('g',{transform:'translate('+(805+n*47)+' '+(169-Math.abs(n-1)*21)+')'},
        path('M-21 4Q-6 0 0 11Q7 -1 19 1Q6 5 0 17Z','#414e49',{className:'town-bird'}))),
      (h.fed || i>1) && [236,314,407].map(x=>path('M'+x+' 352q-31 -25 0 -44t-16 -53',
        'none',{stroke:'#fcf7ed',strokeWidth:10,strokeLinecap:'round',className:'town-smoke'})),
      h.light && light(477,755,1),
      (h.lessons || i===5) && [567,617,675].map((x,n)=>light(x,514,n)),
      (h.august==='lamps' || h.august==='watch') && [672,747,814].map((x,n)=>light(x,607+9*n,n)),
      i===1 && el('g',{className:'town-rain'},Array.from({length:125},(_,n)=>{
        const x=n*941%1660, y=n*79%1150-150;
        return path('M'+x+' '+y+'l-13 36','none',{stroke:'#feffff',strokeWidth:2});
      })));
  }

  function map(v, book, r, month) {
    const g = v.town, status = T.status(g), placesLeft = Object.keys(places).filter(id=>!r.asked.includes(id));
    const fresh = !r.asked.length, done = r.proof.filter(Boolean).length;
    const head = fresh ? '点图走访，可先去' + places[book.lead] :
      done===2 ? '两句都已核清，可回堂拟判' :
      done===1 ? '已核一句，可再走访或回堂核对另一句' :
      !placesLeft.length ? '五处都问过了，回堂亮证吧' : '点图再问，或回堂出示证物';
    function marker(id) {
      const [x,y] = pin[id], site = book.visits[id], court = id === 'court';
      const heard = r.asked.includes(id), extra = site?.favor, current = fresh && book.lead === id;
      const name = court ? '县衙' : places[id];
      const sub = court ? '升堂质证' : heard ? extra ? r.helped ? '已应下' : '托你一事' : '已取证' : status[id];
      return button([
        portrait(court ? 'you' : site.person),
        el('span',{className:'town-sign'},el('strong',null,name),el('small',null,sub)),
        !court && extra && !heard && el('span',{className:'town-aside','aria-hidden':'true'},'托')
      ], () => court ? v.townAct('court') : v.townAct('visit',id), {
        className:'town-pin'+(court?' seat':'')+(heard?' heard':'')+(current?' lead':''),
        'data-town-site':id, style:{left:x+'%',top:y+'%'},
        'aria-label':court?'县衙升堂':name+' · '+named(site.person)+' · '+sub+(extra&&!heard?' · 托付':'')
      });
    }
    return el('main',{className:'town-map', 'data-season':month},
      el('div',{className:'town-field'},
        el('div',{className:'atlas-viewport town-atlas'},
          el('div',{className:'atlas-world'},
            el('img',{src:M.imagePath('county-atlas'),alt:'净水县水陆图',draggable:'false'}),
            landscape(g), Object.keys(pin).map(marker)))),
      el('section',{className:'town-paper town-brief'},
        reading('map-'+month+'-'+r.asked.length,
          el('header',null,el('div',null,p(book.date+' · '+book.weather, 'town-over'),el('h1',null,book.title)),
            el(M.Seal,{label:'净水'})),
          el('div',{className:'town-voice'},portrait(book.speaker),
            el('div',null,el('b',null,named(book.speaker)),p(book.words))),
          book.echo && p(book.echo,'town-echo'),
          p(book.brief,'town-task')),
        el('footer',{className:'town-actions town-direction'},
          el('span',null,head),
          action(done===2?'回堂拟判':'升堂',()=>v.townAct('court'),!fresh,{'data-town-court':true}))));
  }

  function stage(v, {art, where, person, title, copy, footer, tag, mark, key}) {
    return el('main',{className:'town-stage'},
      el('section',{className:'town-painting'},el(M.SceneArt,{kind:art}),
        el('div',{className:'town-plaque'},el('span',null,where),el('h1',null,title))),
      el('section',{className:'town-paper town-conversation'},
        el('div',{className:'town-center'},
          el('header',{className:'town-byline'},
            person&&portrait(person),person&&el('b',null,named(person)),tag,mark&&el(M.Seal,{label:mark})),
          reading(key,copy),
          el('footer',{className:'town-actions'},footer))));
  }
  const toMap = v => button('回县城',()=>v.townAct('map'),{'data-town-map':true});
  const toCourt = v => action('升堂',()=>v.townAct('court'),false,{'data-town-court':true});
  function aside(site,key){
    if(!site.talk)return null;
    const [question,reply]=site.talk;
    return el('details',{className:'town-aside','data-disclosure-key':key},el('summary',null,question),p(reply));
  }
  function visit(v, book, r, month) {
    const id = v.town.location, site = book.visits[id], asked = r.asked.includes(id);
    const favor = !!site.favor, helped = favor && r.helped;
    const reward = favor ? helped && p(site.favor.effect,'town-echo') : itemLine(site.item);
    return stage(v,{
      art:site.art, where:'走访 · '+book.date, title:places[id], person:site.person,
      tag:el('span',null, asked ? favor ? helped?'此事已应':'一桩托付' : '证物已收' : T.status(v.town)[id]),
      key:[month,id,asked,helped].join('-'),
      copy:asked ? [p(site.answer),reward,aside(site,'aside-'+month+'-'+id)] : p(site.words),
      footer:[toMap(v), !asked ? action(site.ask,()=>v.townAct('ask'),true,{'data-town-ask':true}) :
        favor&&!helped ? action(site.favor.name,()=>v.push('townErrand',{id}),true,{'data-town-aid':true}) :
        toCourt(v)]
    });
  }
  function court(v, book, r, month) {
    const g = v.town, i = g.claim, line = book.claims[i], proof = r.proof[i], other = 1-i;
    const items = T.items(g), canPresent = items.length && !proof;
    const tabs = el('nav',{className:'town-lines','aria-label':'选择要质证的话'},
      book.claims.map((c,n)=>button([c.subject,r.proof[n]&&el('span',null,' ✓')],()=>v.townAct('speak',n),
        {'aria-pressed':i===n,'data-town-line':n})));
    const witness = proof && M.townBook.witness(month,i,proof,T.past(g));
    const prompt = !items.length ? '先回县城走访，问出证物再来。' :
      r.proof[other] ? '还差这一句。手里没有相应的证物，可以回城再问。' :
      '上方两句口供可切换。找出与口供相悖的证物，逐句核清再拟判。';
    const response = proof ? [p('你出示了「'+book.visits[proof].item.name+'」','town-reply'),
      witness && p(witness.words),p((witness?named(line.person)+'答：“':'')+line.reply+(witness?'”':''))] :
      [p(line.words),g.rejected ? p(T.objection(g),'town-reject') : month===0 && p(prompt,'town-briefing')];
    return stage(v,{
      art:witness?.art??line.art, where:witness?'当堂作证':month===3?'府堂答辩':month===5?'重阳会审':line.art==='estate-dock'?'堂上 · 西埠口供':'堂上 · 问供', title:book.title,
      person:witness?.person??line.person, tag:tabs, key:['court',month,i,proof,g.rejected].join('-'), copy:response,
      footer:[
        toMap(v),
        !proof&&button('提示',()=>v.push('townHint',{id:month+'-'+i})),
        proof&&!r.proof[other]&&action('再问一句',()=>v.townAct('speak',other),true,{'data-town-other':true}),
        canPresent ? action('出示证物',()=>v.push('townProof',{id:month+'-'+i}),true,{'data-town-present':true}) :
          !proof&&el('span',{className:'town-muted'},'先去城里取证'),
        !!items.length && action('拟判',()=>v.push('townOrders',{id:month}),!!proof&&!!r.proof[other],{'data-town-rule':true})
      ]
    });
  }
  function result(v, book, r, month) {
    const order = book.orders.find(o=>o.id===r.order);
    const art = {open:'enforcement-grain',borrow:'estate-dock',recover:'north-repair',toll:'estate-dock',
      public:'review-hearing',private:'review-hearing',ban:'river-night',lamps:'river-night',
      appeal:'review-hearing',return:'lin-hearing',accept:'review-hearing',resign:'desk'}[order.id] ||
      ['river-rain','river-rain','market','desk-night','river-night','desk'][month];
    return stage(v,{
      art,where:book.date+' · '+book.title,title:order.name,mark:'已判',
      tag:el('b',null,order.injury?'迟来的一句话':'落印以后'),key:'result-'+month,
      copy:[p(order.after), r.helped && p(Object.values(book.visits).find(s=>s.favor).favor.effect,'town-echo')],
      footer:[button('翻手札',()=>v.push('townLog',{id:month})),
        action(month===5?'入冬以后':'去'+M.townBook.months[month+1](T.past(v.town)).date,
          ()=>v.townAct('next'),true,{'data-town-next':true})]
    });
  }
  function ending(v) {
    const {act:i} = v.town, {acts} = T.ending(v.town), end = acts[i];
    return stage(v,{
      art:end.art,where:'岁暮 · '+(i+1)+' / '+acts.length,title:end.title,tag:el('b',null,end.name),mark:i===2?'终':null,
      copy:end.lines.map(text=>p(text)), key:'ending-'+i,
      footer:[i>0 ? button('上一幕',()=>v.townAct('previous')) : button('看手札',()=>v.push('townLog')),
        i===2 ? [button('回标题',v.leaveTown),action('再任一回',()=>v.push('townRestart'),true)] :
          action(acts[i+1].title,()=>v.townAct('next'),true,{'data-town-next':true})]
    });
  }
  function game(v) {
    const g = v.town, book = T.chapter(g), r = T.current(g), i = T.month(g);
    const free = g.screen!=='result' && g.screen!=='ending';
    const screen = {map,visit,court,result,ending}[g.screen];
    return el('div',{className:'game-shell town', 'data-town-screen':g.screen},
      el('header',{className:'town-top'},
        el('div',null,el('strong',null,'一河灯火'),el('span',null,g.screen==='ending'?'岁暮':g.screen==='map'?'净水县 · 四月至九月':book.date+' · '+book.weather)),
        el('nav',{'aria-label':'县城与设置'},
          free && button('证物 '+T.items(g).length,()=>v.push('townItems',{id:i})),
          button('手札',()=>v.push('townLog',{id:i})),button('设置',()=>v.push('townMenu')))),
      v.townError && p(v.townError,'save-error'),screen(v,book,r,i));
  }

  function log(v) {
    const g = v.town, book = T.chapter(g), done = T.current(g).proof.filter(Boolean).length;
    const ending = g.screen==='ending', closed = g.screen==='result';
    const next = ending ? '半年判词都在这里。翻开各月，可看原话和落印的裁断。' :
      closed ? '本月已落印。回到县城，看看判词给街坊带来了什么。' :
      done===2 ? '两句都已核清，回堂拟判。' :
      !T.items(g).length ? '去街巷里找人问话，带回第一件证物。' :
      '升堂选一句口供，拿证物追问。也可回街巷再访，或按现有证据拟判。';
    return el('div',{className:'town-log'},
      el('section',{className:'case-bookmark'},
        el('strong',null,ending?'岁暮 · 一河灯火':book.date+' · '+book.title),
        !ending && !closed && p('已得证物 '+T.items(g).length+' 件　核清口供 '+done+' / 2 句','case-last'),
        p(next)),
      el('dl',{className:'town-streets'},Object.entries(T.status(g)).map(([id,word])=>
        el('div',null,el('dt',null,places[id]),el('dd',null,word)))),
      g.records.map((r,i)=>{
        const b = T.chapter(g,i), order = b.orders.find(o=>o.id===r.order);
        const favor = Object.values(b.visits).find(s=>s.favor).favor;
        const details = [
          p(b.words), b.echo&&p(b.echo,'town-echo'),
          r.helped&&p(favor.effect),
          r.proof.map((id,n)=>{
            if(!id)return null;
            const c=b.claims[n], witness=M.townBook.witness(i,n,id,T.past(g,i));
            return el('details',{'data-disclosure-key':'town-proof-'+i+'-'+n},
              el('summary',null,'以「'+b.visits[id].item.name+'」质证「'+c.subject+'」'),
              p(named(c.person)+'说：“'+c.words+'”'),
              witness&&p(named(witness.person)+'作证：“'+witness.words+'”'),
              p(named(c.person)+'答：“'+c.reply+'”'));
          }),
          order&&p(order.after,'town-task'),
          r.asked.map(id=>{
            const site=b.visits[id];
            return el('details',{'data-disclosure-key':'town-talk-'+i+'-'+id},
              el('summary',null,places[id]+' · '+named(site.person)+'　'+(site.item?.name??'托付')),
              p(site.words),p('你追问 · '+site.ask,'town-reply'),p(site.answer),
              site.item && itemLine(site.item),aside(site,'aside-log-'+i+'-'+id));
          })
        ];
        return el('details',{'data-disclosure-key':'town-log-'+i,open:i===T.month(g)?'':null},
          el('summary',null,b.date+' · '+b.title+'　'+(order?.name??'未判')),details);
      }).reverse());
  }
  function read(v,page) {
    const g = v.town, b = g && T.chapter(g), r = g && T.current(g);
    const cancel = button('再想想',v.back);
    let content, footer;
    switch(page.type) {
      case 'townMenu':
        content = el('nav',{className:'reader-menu'},
          button('怎样办案',()=>v.push('townHow')),
          button('声音',()=>v.push('sound')),button('动态效果',()=>v.push('motion')),
          button('回到标题',v.leaveTown),button('从四月重新开始',()=>v.push('townRestart')));
        break;
      case 'townHow':
        content = el('div',null,p('你任净水知县。四月到九月，每月一桩事，落印才过月。点图去见人，追问可收证物。有“托”字的人想请你帮个忙，随你应不应。'),
          p('升堂后，挑一句话，选能驳倒它的证物。出示错了可以换，也能随时回城再问。拟判里能看每条路的代价，证据不足也能结案，当心冤枉人。'),
          p('手札记下你做过的事。进度自动存在本机浏览器，与原四案分别保存。换设备或清理浏览数据后可能丢失。'),
          p('一河灯火是借净水县人物另写的虚构故事。堂审、钱粮和时序为游戏所作的简化。'));
        break;
      case 'townRestart':
        content = p('从四月的春汛重新开始，将替换活县城的进度。原有四案不受影响。');
        footer = [cancel,action('确认重来',v.startTown,true)];
        break;
      case 'townHint': {
        const c = b.claims[g.claim];
        content = el('div',null,p(c.hint),el('details',{'data-disclosure-key':'town-hint-'+page.id},
          el('summary',null,'还想知道该去哪里'),p('去'+places[c.proof]+'追问'+named(b.visits[c.proof].person)+'。')));
        break;
      }
      case 'townItems':
      case 'townProof': {
        const present = page.type==='townProof', items = T.items(g);
        content = el('div',{className:'town-evidence'},
          present ? p(named(b.claims[g.claim].person)+'说：“'+b.claims[g.claim].words+'”') : p(b.brief),
          !items.length&&p('还没有证物。去图上走访，点一句话追问。'),
          items.map(id=>{
            const visit = b.visits[id];
            return el('section',null,
              el('h3',null,visit.item.name,el('small',null,places[id]+' · '+named(visit.person))),
              p(visit.item.text),present&&action('出示此物',()=>v.townAct('present',id),true,{'data-town-proof':id}));
          }));
        break;
      }
      case 'townLog': content = log(v); break;
      case 'townErrand':
        content = p(b.visits[g.location].words);
        footer = [cancel,action(b.visits[g.location].favor.name,()=>v.townAct('aid',null,true),true,{'data-town-yes':true})];
        break;
      case 'townOrders':
        content = el('div',{className:'town-orders'},
          p('已核清 '+r.proof.filter(Boolean).length+' / 2 句。'+(r.proof.every(Boolean)?'选一条看过再落印。':'可回堂继续质证，也可据现有材料判。')),
          b.orders.map(o=>{
            const reason = T.blocked(g,o);
            return button([el('strong',null,o.name),p(o.cost),reason&&el('span',null,reason)],
              ()=>v.push('townConfirm',{id:o.id}),{disabled:!!reason,'data-town-order':o.id});
          }));
        break;
      case 'townConfirm': {
        const order = b.orders.find(o=>o.id===page.id);
        content = el('div',null,el('h3',null,order.name),p(order.cost), p(
          (order.injury?'证据未齐，可能冤枉'+order.injury+'。':'')+
          (T.month(g)===5?'这是最后一次裁决。':'')+'落印后本月结案，不能再改。','town-reject'));
        footer = [cancel,action('落印',()=>v.townAct('rule',page.id,true),true,{'data-town-sign':true})];
        break;
      }
    }
    return {content,footer};
  }
  function ambience(g) {
    if (g.screen==='ending') return null;
    if (g.screen==='court'||g.location==='store') return null;
    return ['river','rain','river',null,'river-night','river'][T.month(g)];
  }
  // An explicit scroll button makes long testimony reachable on short screens and
  // touch devices where the platform does not draw a permanent scrollbar.
  function mount(surface) {
    const slot = surface.querySelector('.town-reading');
    if (!slot) return () => {};
    const cue = button('向下读 ↓',()=>{
      slot.focus({preventScroll:true});
      slot.scrollBy({top:Math.max(slot.clientHeight-34,40)});
    },{className:'town-scroll', 'aria-label':'向下阅读'});
    slot.nextElementSibling.append(cue);
    const update = () => {
      cue.hidden = slot.scrollHeight-slot.clientHeight-slot.scrollTop<=4;
      slot.classList.toggle('town-more',!cue.hidden);
    };
    const observer = new ResizeObserver(update);
    observer.observe(slot);
    slot.addEventListener('scroll',update);
    update();
    return () => {observer.disconnect();slot.removeEventListener('scroll',update);cue.remove();};
  }
  M.TownUI = {game, read, labels, ambience, mount};
})();
