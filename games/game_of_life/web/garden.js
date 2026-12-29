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
  if (cleared) {
    $('garden-start').querySelector('span').textContent=cleared===levels.length?'花园回顾':'继续花园';
    Pond.paint(false,cleared);
  }

  let index=Math.min(cleared,levels.length-1), level=levels[index], seeds=[], frames;
  let turn=0, furthest=0, timer=null, hint=false, cursor=-1, focus=-1;
  let transposed=false, motion, startTime=0;
  const visible=()=>!$('garden').hidden;
  const won=()=>frames[turn].thorn===null && frames[turn].flowers.length===level.buds.length;
  const ended=()=>turn===frames.length-1;
  const guiding=()=>turn===0 && !timer && (hint || index===0 && !seeds.length);
  function pause() {clearTimeout(timer);timer=null;}

  function showTitle() {
    pause(); cancelAnimationFrame(motion);
    $('garden').hidden=$('app').hidden=true;
    $('wilds').hidden=$('home').hidden=false;
    $('garden-start').querySelector('span').textContent=cleared===levels.length?'花园回顾':cleared || seeds.length?'继续花园':'萤火花园';
    Pond.paint(false,cleared);
  }
  window.LifeGarden={showTitle,notes,get sound(){return sound;}};
  $('garden-back').onclick=showTitle;
  $('lab-back').onclick=showTitle;
  $('lab-open').onclick=()=>{
    $('wilds').hidden=true;
    $('app').hidden=false;
    Pond.paint(false,cleared);
  };
  $('garden-start').onclick=()=>{
    $('home').hidden=true;
    $('garden').hidden=false;
    Pond.paint(true);
    if (!frames) enter(index);
    else {resize(); refresh();}
    if (cleared===levels.length && (!seeds.length || won())) book();
    notes(392,523,587);
  };

  function enter(i) {
    index=i; level=levels[i]; seeds=[]; hint=false; cursor=focus=-1;
    $('select-level').querySelector('span').textContent='第 '+(i+1)+' 关 · '+level.name;
    updateSeeds(); resize();
  }
  function updateSeeds() {
    pause();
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
  function step() {
    timer=null;
    const previous=frames[turn++];
    furthest=Math.max(furthest,turn);
    if (won()) {
      cleared=Math.max(cleared,index+1); save();
      notes(523,659,784,1047,1319);
    } else if (ended()) notes(330,247);
    else {
      if (frames[turn].flowers.length>previous.flowers.length) notes(659,988);
      timer=setTimeout(step,370);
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
  $('grow').onclick=()=>{
    if (timer) pause();
    else if (won()) {
      if (index+1===levels.length) showTitle();
      else {enter(index+1);notes(523,784);}
      return;
    } else if (ended()) {updateSeeds();return;}
    else {
      hint=false;cursor=focus=-1;
      timer=setTimeout(step,370);
      notes(392);
    }
    refresh();
  };
  $('reset-garden').onclick=()=>{
    if (!turn && !timer) seeds=[];
    updateSeeds();
    notes(330);
  };
  $('tip').onclick=()=>{hint=!hint; refresh();};
  $('timeline').oninput=()=>{
    pause(); turn=Number($('timeline').value);
    refresh();
  };
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden && visible() && timer) {pause();refresh();}
  });
  function message() {
    const frame=frames[turn];
    if (won()) return index===levels.length-1?'十二朵睡莲，开满了月下的池塘！':
      index===0?'花开了！首页的池塘里也多了一朵睡莲。':'花开了！用了 '+turn+' 轮。';
    if (frame.thorn!==null) return '碰到红刺了，换个位置试试。';
    if (ended()) return '还有 '+(level.buds.length-frame.flowers.length)+' 个花苞没开，试试调整种子。';
    if (timer) return '叶子正在生长…';
    if (turn) return '生长已暂停，可以拖动时间条回看。';
    if (guiding()) {
      if (level.seeds.every(i=>seeds.includes(i))) return '种好了，开始生长吧！';
      return level.tip;
    }
    if (frames[1].thorn!==null) return '红刺要被碰到了，试着挪一颗种子。';
    if (frames[1].flowers.length===level.buds.length) return '花苞亮了！按「开始生长」让它们开花。';
    if (seeds.length===level.seeds.length)
      return index===0?'试试把种子移到两片叶子中间。':'开始生长，看叶子能否碰到所有花苞。';
    if (index===1) return '每个金色花苞旁，凑齐三片叶子。';
    return level.thorns ? '让所有花苞开放，别碰到红刺。' : '点空地播种，唤醒所有金色花苞。';
  }
  function refresh(animate=false) {
    $('seed-count').textContent='种子 '+(level.seeds.length-seeds.length)+' / '+level.seeds.length;
    $('bloom-count').textContent='开花 '+frames[turn].flowers.length+' / '+level.buds.length;
    $('garden-text').textContent=message();
    $('garden-text').classList.toggle('win',won());
    $('turn').textContent='第 '+turn+' / '+level.turns+' 轮';
    $('timeline').max=furthest;
    $('timeline').value=turn;
    $('timeline').disabled=!furthest;
    $('timeline').setAttribute('aria-valuetext','第 '+turn+' 轮');
    $('grow').textContent=timer?'暂停':won()?(index+1===levels.length?'看看池塘':'下一关 →'):
      ended()?'调整种子':turn?'继续生长':'开始生长';
    $('grow').disabled=!seeds.length;
    $('tip').disabled=!!timer || turn!==0 || index===0 && !seeds.length;
    $('tip').setAttribute('aria-pressed',String(hint));
    $('reset-garden').disabled=!seeds.length;
    $('reset-garden').lastChild.textContent=turn || timer?'重摆':'清空';
    field.style.cursor=timer || turn?'default':'pointer';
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
    if (e.key==='Escape') {showTitle();return;}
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
    ctx.save();ctx.rotate(.19*Math.sin(i*37));
    if (selected) ring(.43,'#ffe88d');
    ellipse(ctx,0,.17,.29,.13,'#0b352fa3');
    leaf(ctx,-.04,.28,.62,-1.02,selected?'#ffdb76':'#98e986','#fff9b6');
    leaf(ctx,-.04,.28,.47,-2.21,selected?'#ffa84f':'#5bc576','#e3fc8e');
    leaf(ctx,-.04,.28,.39,-.45,selected?'#ffb548':'#329864','#a9fc82');
    ellipse(ctx,.12,-.112,.037,.04,'#fcfff4');
    ctx.restore();
  }
  function bud(ready) {
    glow(ctx,0,0,.64,'#ffbc496b','#ffeb5c00');
    if (ready) glow(ctx,0,0,.76,'#ffe273bf','#ffdb4300');
    ring(.405,ready?'#fffbc4':'#f9ce72',!ready);
    ellipse(ctx,0,.13,.21,.13,'#bd722d');
    leaf(ctx,0,.23,.35,-2.49,'#eba53d');
    leaf(ctx,0,.23,.35,-.66,'#eba53d');
    ellipse(ctx,-.09,-.038,.113,.205,'#ffd369',-.42);
    ellipse(ctx,.09,-.038,.113,.205,'#ffd369',.42);
    ellipse(ctx,0,-.113,.092,.19,'#fff6ae');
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
      ctx.beginPath();ctx.roundRect(-.477,-.477,.954,.954,.135);
      ctx.fillStyle=hovered?'#497c56':frame.cells[i]?'#286656':guide?'#336851':(x+y)%2?'#104046ed':'#103a41ed';
      ctx.fill();ctx.lineWidth=.015;
      ctx.strokeStyle=hovered?'#fef6b7':guide?'#baffb9':frame.cells[i]?'#8fce80a8':'#87c3b440';
      ctx.stroke();
      if (frame.flowers.includes(i)) blossoms.push(i);
      else if (level.thorns?.includes(i)) {
        if (!turn && frames[1].thorn===i) ring(.44,'#ff7762');
        thorn(frame.thorn===i);
      }
      else if (frame.cells[i]) {
        const selected=turn===0 && seeds.includes(i);
        const k=previous?.cells[i] || !turn && !selected ? 1 : Math.min(1,f*2.4);
        ctx.scale(k,k);sprout(i,selected);
      } else if (level.buds.includes(i)) bud(turn===0 && frames[1].cells[i]);
      else if (guide) {
        glow(ctx,0,0,.5,'#a6fc7980','#73ef6400');
        ring(.34,'#deff88',true);
        ctx.fillStyle='#f5ffac';ctx.fillRect(-.15,-.024,.3,.048);ctx.fillRect(-.024,-.15,.048,.3);
      } else if (previous?.cells[i] && f<1) {
        ctx.globalAlpha=.75*(1-f);ctx.scale(1-f,1-f);sprout(i,false);
      } else if (turn===0 && frames[1].cells[i]) {
        ring(.11,'#b1f1a4');ellipse(ctx,0,0,.05,.05,'#b5f9bd');
      } else ellipse(ctx,0,0,.028,.028,'#83caae59');
      if (i===focus && !turn) ring(.43,'#fff0ac',true);
      ctx.restore();
    }
    for(const pos of blossoms){
      const [x,y]=coordinates(pos), opened=!previous?.flowers.includes(pos);
      ctx.save();ctx.translate(x+.5,y+.5);
      glow(ctx,0,0,.85,'#ffd14d94','#ffee6800');
      const r=opened ? Math.min(1,f*4) : 1;
      flower(ctx,0,0,.43*r,'#ffe588','#ff934a',pos+r);
      ellipse(ctx,-.04,-.025,.045,.045,'#fffaac');
      if (f<1 && (won() || opened)) {
        for(let j=0;j<12;j++){
          const a=j*TAU/12+pos, q=.28+f*(won()?1.6:.7)*(.6+.4*Math.sin(pos+j)**2);
          const rad=.055*(1-f);
          ellipse(ctx,Math.cos(a)*q,Math.sin(a)*q,rad,rad,'#fff589');
        }
      }
      ctx.restore();
    }
  }
})(globalThis);
