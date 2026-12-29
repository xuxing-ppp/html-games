(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const {rules, levels, simulate} = GardenLevels;
  const {cols, rows} = rules;
  const {ellipse, leaf, flower, glow} = Pond;
  const field=$('field'), ctx=field.getContext('2d');
  const still=matchMedia('(prefers-reduced-motion: reduce)');
  const key='life-firefly-garden-v1';
  const TAU=Math.PI*2;
  let audio, sound=true, cleared=0;
  try {
    const saved=JSON.parse(localStorage.getItem(key));
    if (Number.isInteger(saved?.cleared) && saved.cleared>=0 && saved.cleared<=levels.length) cleared=saved.cleared;
    sound=saved?.sound!==false;
  } catch {}
  function save() {
    try { localStorage.setItem(key,JSON.stringify({cleared,sound})); } catch {}
  }

  // A short, plucked note for a seed, rising fifths when a flower opens.
  function notes(...frequencies) {
    if (!sound || !window.AudioContext) return;
    try {
      audio ??= new AudioContext();
      if (audio.state==='suspended') audio.resume().catch(()=>{});
      frequencies.forEach((f,i) => {
        const wave=audio.createOscillator(), gain=audio.createGain(), t=audio.currentTime+.105*i;
        wave.frequency.value=f;
        gain.gain.setValueAtTime(.0001,t);
        gain.gain.exponentialRampToValueAtTime(.082,t+.016);
        gain.gain.exponentialRampToValueAtTime(.0001,t+.62);
        wave.connect(gain); gain.connect(audio.destination);
        wave.start(t); wave.stop(t+.64);
      });
    } catch {}
  }
  function refreshSound() {
    for (const b of document.querySelectorAll('.sound')) {
      b.querySelector('use').setAttribute('href',sound?'#s-sound':'#s-mute');
      b.title=sound?'关闭声音':'打开声音';
      b.setAttribute('aria-label',b.title);
      b.onclick=()=>{
        sound=!sound;
        if (!sound && audio) {audio.close().catch(()=>{});audio=null;}
        save(); refreshSound(); notes(523,784);
      };
    }
  }
  refreshSound();
  let index=Math.min(cleared,levels.length-1), level=levels[index], seeds=[], frames;
  let turn=0, furthest=0, timer=null, hint=0, review=null, cursor=-1, focus=-1;
  let transposed=false, motion, startTime=0;
  const visible=()=>!$('garden').hidden;
  const won=()=>frames[turn].thorn===null && frames[turn].flowers.length===level.buds.length;
  const ended=()=>turn===frames.length-1;
  const guiding=()=>turn===0 && !timer && (hint===2 || index===0 && !seeds.length);
  const failed=()=>ended()&&!won();
  function clearHint(){hint=0;review=null;}
  function pause() {clearTimeout(timer);timer=null;}

  // Only the player's unfinished moves are persisted. The old completion
  // and sound record never depends on a valid draft or on a stored board.
  const draftKey='life-garden-draft-v1';
  function keepDraft(){
    if(!visible())return;
    try {
      if(seeds.length&&!won()) {
        localStorage.setItem(draftKey,JSON.stringify({index,seeds,turn,furthest,cleared}));
      } else localStorage.removeItem(draftKey);
    } catch {}
  }
  function resume(){
    enter(index);
    let d;
    try {d=JSON.parse(localStorage.getItem(draftKey));} catch {return;}
    if(!d||d.cleared!==cleared||!Number.isInteger(d.index)||d.index<0||
       d.index>cleared||d.index>=levels.length||!Array.isArray(d.seeds)||
       !d.seeds.length||d.seeds.length>levels[d.index].seeds.length||
       new Set(d.seeds).size!==d.seeds.length)return;
    const target=levels[d.index];
    const fixedCells=[...target.plants,...target.buds,...(target.thorns||[])];
    if(d.seeds.some(i=>!Number.isInteger(i)||i<0||i>=cols*rows||fixedCells.includes(i)))return;
    const replay=simulate(target,d.seeds);
    if(!Number.isInteger(d.turn)||!Number.isInteger(d.furthest)||
       d.turn<0||d.furthest<d.turn||d.furthest>=replay.length)return;
    index=d.index;level=target;frames=replay;seeds=d.seeds;
    turn=d.turn;furthest=d.furthest;
    $('select-level').querySelector('span').textContent='第 '+(index+1)+' 关 · '+level.name;
  }
  window.addEventListener('pagehide',keepDraft);
  function leave() {
    pause();keepDraft();
    cancelAnimationFrame(motion);
    $('wilds').hidden=$('garden').hidden=true;
  }
  function open() {
    $('app').hidden=true;
    $('wilds').hidden=$('garden').hidden=false;
    document.body.dataset.scene='garden';
    $('mode-name').textContent='';
    if (!frames) enter(index);
    else {resize(); refresh();}
  }
  function pattern() {
    const points=[];
    frames[turn].cells.forEach((value,i)=>{
      if (value) points.push([Math.floor(i/cols)-3,i%cols-5]);
    });
    return points;
  }
  window.LifeGarden={
    open,leave,pattern,notes,
    get progress(){return {index,name:level.name,turn,cleared,won:won(),count:levels.length};},
    get canPlant(){return seeds.length>0;},
    get sound(){return sound;}
  };
  $('lab-back').onclick=()=>{LifeApp.leave();open();};
  $('new-bed').onclick=()=>{leave();LifeApp.setup();};
  $('extend').onclick=()=>{
    leave();
    LifeApp.extend(pattern(),level.name+' · 第 '+turn+' 代');
  };

  function enter(i) {
    index=i; level=levels[i]; seeds=[]; clearHint(); cursor=focus=-1;
    $('select-level').querySelector('span').textContent='第 '+(i+1)+' 关 · '+level.name;
    updateSeeds(); resize();
  }
  function updateSeeds() {
    pause();review=null;
    if(!index&&!seeds.length)clearHint();
    frames=simulate(level,seeds);
    turn=furthest=0;
    refresh(true);
  }
  function fixed(i) {
    return level.plants.includes(i) || level.buds.includes(i) || level.thorns?.includes(i);
  }
  function plant(i) {
    if (timer || turn || i<0 || fixed(i)) return;
    if (seeds.includes(i)) {
      seeds.splice(seeds.indexOf(i),1);
      notes(330);
    } else {
      if (seeds.length>=level.seeds.length) seeds.pop();
      seeds.push(i);
      notes([440,523,659][seeds.length-1]);
    }
    updateSeeds();
  }
  function step(single=false) {
    timer=null;
    const previous=frames[turn++];
    furthest=Math.max(furthest,turn);
    if (won()) {
      cleared=Math.max(cleared,index+1); save();
      notes(523,659,784,1047,1319);
    } else if (ended()) notes(330,247);
    else {
      if (frames[turn].flowers.length>previous.flowers.length) notes(659,988);
      if (!single) timer=setTimeout(step,415);
    }
    refresh(true);
  }
  function book() {
    pause(); refresh();
    $('chapters').replaceChildren(...levels.map((l,i)=>{
      const b=document.createElement('button');
      b.textContent=(i+1)+' '+l.name+(i<cleared?' ✓':'');
      if (i<cleared) b.className='cleared';
      if (i===index) b.setAttribute('aria-current','true');
      b.disabled=i>cleared;
      b.onclick=()=>{$('level-book').close();enter(i);notes(523);};
      return b;
    }));
    $('level-book').showModal();
  }
  $('select-level').onclick=book;
  $('garden-help').onclick=()=>{pause();refresh();$('garden-guide').showModal();};
  document.querySelectorAll('[data-dismiss]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
  $('one').onclick=()=>{
    if(ended() || timer || !seeds.length)return;
    clearHint();cursor=focus=-1;step(true);
  };
  $('grow').onclick=()=>{
    if (timer) pause();
    else if (won()) {
      if (index+1===levels.length) book();
      else {enter(index+1);notes(523,784);}
      return;
    } else if (ended()) {turn=0;clearHint();}
    else {
      clearHint();cursor=focus=-1;
      timer=setTimeout(step,415);
      notes(392);
    }
    refresh();
  };
  $('reset-garden').onclick=()=>{
    if (turn || timer) {
      pause();clearHint();turn=0;refresh();
    } else {
      seeds=[];updateSeeds();
    }
    notes(330);
  };
  $('tip').onclick=()=>{
    if(failed()) {
      review=GardenLevels.diagnose(level,frames);
      turn=review.turn;
    } else {
      review=null;
      turn=0;
      hint=(hint+1)%3;
    }
    cursor=focus=-1;
    refresh();
  };
  $('timeline').oninput=()=>{
    pause();clearHint();turn=Number($('timeline').value);
    refresh();
  };
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden && visible()) {
      if(timer){pause();refresh();}
      keepDraft();
    }
  });
  function neighbors(id,cells=frames[turn].cells) {
    const x=id%cols,y=Math.floor(id/cols);
    let n=0;
    for(let row=Math.max(0,y-1);row<=Math.min(rows-1,y+1);row++)
      for(let col=Math.max(0,x-1);col<=Math.min(cols-1,x+1);col++)
        if(row!==y||col!==x) n+=cells[row*cols+col];
    return n;
  }
  function message() {
    const frame=frames[turn];
    if(review)return review.text;
    if(hint && !turn) {
      if(level.seeds.every(i=>seeds.includes(i)))return '种好了，开始生长吧！';
      if(hint===2)return '点 ＋ 播种。种子用完了，可以点旧位置收回。';
      return transposed?level.tip.replace('一排','一列'):level.tip;
    }
    if (won()) {
      if (index===0) return '两朵都开了！点「河湾」把这三片叶种给小兔。';
      if (index===3) return '五片叶子会自己走！试试把它移栽到河湾。';
      if (index===levels.length-1) return '十二关全开花了！把这簇叶子带去河湾吧。';
      return '花开齐了！用了 '+turn+' 代。';
    }
    if (frame.thorn!==null) return '碰到红刺了。点「看原因」回到上一代。';
    if (ended()) {
      if (!frame.cells.some(Boolean)) return '叶子消失了。下次让每片叶子挨着两三片。';
      if(frame.cells.every((v,i)=>v===frames[turn-1].cells[i]))return '叶子不再变化了。重摆一颗，打破平衡。';
      return '还差 '+(level.buds.length-frame.flowers.length)+' 朵。点「看原因」回看花苞旁的叶子。';
    }
    if (timer) return '空地周围正好有三片叶子，就会发芽。';
    if (turn) return '已暂停。拖动进度条回看，或只走下一代。';
    if (index===0) {
      if(!seeds.length)return '点中间的 ＋，给两个花苞各凑三片叶子。';
      if(seeds[0]===38)return '花苞都挨着三片叶子了！点「开始生长」。';
      return '这里没让两朵同时亮起。点两片叶子中间，挪动种子。';
    }
    if (frames[1].thorn!==null) return '红刺也要发芽了，试着挪一颗种子。';
    if (frames[1].flowers.length===level.buds.length) return '花苞亮了！点「开始生长」看它们开花。';
    if (index===1) return (transposed?'上下':'左右')+'各种一颗。花苞的数字凑到 3 就能开花。';
    if (index===2) return '小绿点是下一代的新芽。试着让叶子往外传。';
    if (index===3) return '让叶子动起来，路过金色花苞。';
    if (index===levels.length-1 && seeds.length<level.seeds.length) return '种子不用全种完。试试让叶子从中间向两边散开。';
    if (seeds.length===level.seeds.length) return '点「下一代」慢慢看，或点新位置挪动最后一颗。';
    return level.thorns ? '让所有金色花苞开放，别碰到红刺。' : '点空地播种，让叶子经过每个金色花苞。';
  }
  function refresh(animate=false) {
    $('seed-count').textContent='剩 '+(level.seeds.length-seeds.length)+' 粒种子';
    $('bloom-count').textContent='开花 '+frames[turn].flowers.length+' / '+level.buds.length;
    $('garden-text').textContent=message();
    $('garden-text').classList.toggle('win',won());
    $('turn').textContent='第 '+turn+' / '+level.turns+' 代';
    $('timeline').max=furthest;
    $('timeline').value=turn;
    $('timeline').disabled=!furthest;
    $('timeline').setAttribute('aria-valuetext','第 '+turn+' 代');
    $('grow').textContent=timer?'暂停':won()?(index+1===levels.length?'回顾关卡':'下一关 →'):
      ended()?'调整种子':turn?'继续生长':'开始生长';
    $('one').disabled=!!timer || !seeds.length || ended();
    $('grow').disabled=!seeds.length;
    $('extend').disabled=!!timer;
    $('extend').querySelector('span').textContent=LifeApp.config?'带入苗床':'自由生长';
    $('eco-open').classList.toggle('ready',won());
    $('timeline').parentElement.classList.toggle('unused',!furthest);
    $('tip').disabled=!!timer || won() || index===0 && !seeds.length;
    $('tip').lastChild.textContent=failed()?'看原因':review?'看思路':hint===1?'看落点':hint?'收起':'提示';
    $('tip').setAttribute('aria-pressed',String(!!(review||hint)));
    $('reset-garden').disabled=!seeds.length;
    $('reset-garden').lastChild.textContent=turn || timer?'重摆':'清空';
    field.style.cursor=timer || turn?'default':'pointer';
    $('meadow').classList.toggle('waiting',index===0&&!seeds.length);
    if (animate && !still.matches) {
      startTime=performance.now();
      cancelAnimationFrame(motion); motion=requestAnimationFrame(transition);
    } else {cancelAnimationFrame(motion); draw(1);}
  }
  function transition(t) {
    const f=Math.min(1,Math.max(0,(t-startTime)/(won()?820:330)));
    draw(f);
    if (f<1) motion=requestAnimationFrame(transition);
  }

  function resize() {
    if (!visible()) return;
    const w=$('meadow').clientWidth, h=$('meadow').clientHeight;
    const rotated=h>w;
    const s=Math.min(w/(rotated?rows:cols),h/(rotated?cols:rows),106);
    $('meadow').style.setProperty('--seed-size',s+'px');
    const width=s*(rotated?rows:cols),height=s*(rotated?cols:rows);
    field.style.width=width+'px';field.style.height=height+'px';
    field.width=Math.round(width*devicePixelRatio);field.height=Math.round(height*devicePixelRatio);
    ctx.setTransform(s*devicePixelRatio,0,0,s*devicePixelRatio,0,0);
    transposed=rotated;
    $('garden-text').textContent=message();
    draw(1);
  }
  new ResizeObserver(resize).observe($('meadow'));
  function coordinates(i) {
    const x=i%cols, y=Math.floor(i/cols);
    return transposed?[y,x]:[x,y];
  }
  function location(x,y) {
    if (transposed) [x,y]=[y,x];
    return x>=0 && y>=0 && x<cols && y<rows?y*cols+x:-1;
  }
  function fromPointer(e) {
    const box=field.getBoundingClientRect(),scale=box.width/(transposed?rows:cols);
    return location(Math.floor((e.clientX-box.left)/scale),Math.floor((e.clientY-box.top)/scale));
  }
  field.onpointermove=e=>{
    if (turn || timer || e.pointerType==='touch') return;
    const i=fromPointer(e);
    if (cursor!==i) {cursor=i;draw(1);}
  };
  field.onpointerleave=()=>{cursor=-1;if(!turn&&!timer)draw(1);};
  field.onclick=e=>{focus=-1;plant(fromPointer(e));};
  field.onblur=()=>{focus=-1;if(visible()&&!turn&&!timer)draw(1);};
  document.addEventListener('keydown',e=>{
    if (!visible() || document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key==='Escape') {if(timer){pause();refresh();}else if(hint||review){clearHint();refresh();}else $('go-home').click();return;}
    if (e.key.toLowerCase()==='n') {$('one').click();return;}
    if (e.key.toLowerCase()==='r') {$('reset-garden').click();return;}
    if (e.key===' ') {e.preventDefault();if(!e.repeat)$('grow').click();return;}
    if (timer || turn!==0 || e.target===$('timeline')) return;
    if (e.key.startsWith('Arrow')) {
      e.preventDefault();field.focus();cursor=-1;
      let [x,y]=coordinates(focus<0?38:focus);
      if (focus>=0) {
        if (e.key==='ArrowLeft') x--;
        if (e.key==='ArrowRight') x++;
        if (e.key==='ArrowUp') y--;
        if (e.key==='ArrowDown') y++;
      }
      if (location(x,y)>=0) focus=location(x,y);
      draw(1);
    } else if (e.key==='Enter' && e.target===field) {
      e.preventDefault(); plant(focus<0?38:focus);
    }
  });

  function ring(r,color,dashed=false) {
    ctx.setLineDash(dashed?[.08,.07]:[]);
    ctx.lineWidth=.035;ctx.strokeStyle=color;
    ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.stroke();
    ctx.setLineDash([]);
  }
  function sprout(i,selected) {
    if(selected) ring(.422,'#bd712b');
    Pond.sprout(ctx,i,selected);
  }
  function bud(ready,count) {
    glow(ctx,0,0,.64,ready?'#ffdb3bdb':'#ffbe4163','#ffeb5c00');
    if(ready) ring(.413,'#d07521');
    ellipse(ctx,0,.23,.28,.083,'#8e602348');
    leaf(ctx,0,.23,.39,-2.72,'#367942');
    leaf(ctx,0,.23,.37,-.4,'#448244');
    ellipse(ctx,-.09,-.025,.151,.245,'#db731f',-.46);
    ellipse(ctx,.09,-.025,.151,.245,'#ec8c29',.46);
    ellipse(ctx,0,-.094,.139,.238,'#ffba29');
    ellipse(ctx,.025,-.17,.067,.127,'#ffdc58',.22);
    if(index<2&&!turn) {
      ellipse(ctx,.28,.27,.19,.19,ready?'#185940':'#80511d');
      ctx.fillStyle='#fff9df';ctx.font='bold .252px sans-serif';ctx.textAlign='center';
      ctx.textBaseline='middle';ctx.fillText(String(count),.28,.29);
    }
  }
  function thorn(hit) {
    if (hit) glow(ctx,0,0,.78,'#fe636a','#ff544100');
    ctx.fillStyle='#ee675d';
    ctx.beginPath();
    for(let k=0;k<14;k++){
      const r=k%2?.24:.43;
      ctx.lineTo(Math.sin(k*Math.PI/7)*r,Math.cos(k*Math.PI/7)*r);
    }
    ctx.closePath();ctx.fill();
    ellipse(ctx,0,0,.19,.19,'#862733');
    ctx.fillStyle='#fff8cf';ctx.fillRect(-.025,-.14,.05,.16);
    ellipse(ctx,0,.093,.035,.035,'#fff8cf');
  }
  function draw(f) {
    if (!frames || !visible()) return;
    const frame=frames[turn], previous=frames[turn-1], active=focus>=0?focus:cursor;
    ctx.clearRect(0,0,cols,cols);
    const blossoms=[];
    for (let i=0;i<cols*rows;i++) {
      const [x,y]=coordinates(i), hovered=active===i && !timer && !turn && !fixed(i);
      const guide=guiding() && level.seeds.includes(i) && !seeds.includes(i);
      ctx.save();ctx.translate(x+.5,y+.5);
      const around=active>=0&& !turn&& !timer&&frame.cells[i]&&
          Math.max(Math.abs(active%cols-i%cols),Math.abs(Math.floor(active/cols)-Math.floor(i/cols)))===1;
      const target=level.buds.includes(i);
      Pond.tile(ctx,hovered?'#f5dfa0':frame.cells[i]?(around?'#b2dc7a':'#d7eeb0'):
        guide?'#a2d67a':target?'#fff0ba':(x+y)%2?'#fffbe9':'#faf6e1');
      if (hovered || guide) {
        ctx.lineWidth=.035;ctx.strokeStyle=guide?'#327648':'#be853a';ctx.stroke();
      }
      if (frame.flowers.includes(i)) blossoms.push(i);
      else if (level.thorns?.includes(i)) {
        if (!turn && frames[1].thorn===i) ring(.44,'#ff7762');
        thorn(frame.thorn===i);
      }
      else if (frame.cells[i]) {
        const selected=turn===0 && seeds.includes(i);
        const k=previous?.cells[i] || !turn && !selected ? 1 : Math.min(1,f*2.4);
        ctx.scale(k,k);sprout(i,selected);
      } else if (level.buds.includes(i)) bud(turn===0 && frames[1].cells[i],neighbors(i));
      else if (guide) {
        glow(ctx,0,0,.5,'#a6fc7980','#73ef6400');
        ring(.34,'#235e3b',true);
        ctx.fillStyle='#1c5b37';ctx.fillRect(-.15,-.024,.3,.048);ctx.fillRect(-.024,-.15,.048,.3);
      } else if (previous?.cells[i] && f<1) {
        ctx.globalAlpha=.75*(1-f);ctx.scale(1-f,1-f);sprout(i,false);
      } else if (turn===0 && frames[1].cells[i]) {
        ring(.11,'#379a54');ellipse(ctx,0,0,.05,.05,'#4fa35d');
      } else ellipse(ctx,0,0,.028,.028,'#4087543d');
      if (i===focus && !turn) ring(.43,'#145b3b',true);
      ctx.restore();
    }
    // A flower on green leaves is still alive. A small gold print on
    // bare soil only remembers an earlier bloom and cannot be transplanted.
    for(const pos of blossoms){
      const [x,y]=coordinates(pos), opened=!previous?.flowers.includes(pos);
      ctx.save();ctx.translate(x+.5,y+.5);
      if(frame.cells[pos]){
        const r=opened ? Math.min(1,f*4) : 1;
        glow(ctx,0,0,.85,'#ffd14d94','#ffee6800');
        ctx.scale(r,r);
        leaf(ctx,0,.36,.46,-2.73,'#3c883f');
        leaf(ctx,0,.36,.47,-.38,'#25774a');
        flower(ctx,0,-.095,.365,'#ffb71d','#db571c',pos+1);
        ellipse(ctx,-.036,-.116,.038,.038,'#fffaac');
      } else {
        flower(ctx,0,0,.265,'#edb747','#ab671a',pos+1);
      }
      if (f<1 && (won() || opened)) {
        for(let j=0;j<12;j++){
          const a=j*TAU/12+pos, q=.28+f*(won()?1.6:.7)*(.6+.4*Math.sin(pos+j)**2);
          const rad=.055*(1-f);
          ellipse(ctx,Math.cos(a)*q,Math.sin(a)*q,rad,rad,'#fff589');
        }
      }
      ctx.restore();
    }
    if(review) {
      for (const i of [review.pos,...review.neighbors]) {
        const [x,y]=coordinates(i);
        ctx.save();ctx.translate(x+.5,y+.5);
        ring(.45,i===review.pos?'#bd4321':'#15765b',i!==review.pos);
        ctx.restore();
      }
    }
  }
  resume();
})(globalThis);
