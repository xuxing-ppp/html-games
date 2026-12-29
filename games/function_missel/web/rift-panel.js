(function(root) {
  'use strict';
  const $=id=>document.getElementById(id);
  const scoreKey='function-missile-expedition', draftKey='function-missile-draft';
  const levels=Rift.missions;
  const hints=[
    '靶机是试飞目标，摧毁全部靶机即可过关。',
    '陨石会拦截弹头。钻地弹可以连续穿透三颗。',
    '反射镜会把弹道沿镜面上下翻转。',
    '引力星会持续把附近的导弹拉向自己。',
    '放置两个虫洞，左进右出，左右至少相隔四格。',
    '移动陨石上下巡航。试飞时用时相滑杆调整发射时机。'
  ];
  function mount({load,store,enter,getGame,allowed,launch,openMap}) {
    const saved=load(scoreKey);
    const scores=levels.map((_,i)=>[1,2,3].includes(saved[i])?saved[i]:0);
    let draft;
    const history=[];
    try { draft=Rift.validate(load(draftKey),true); }
    catch { draft=[[0,15,5],[0,15,-5],[1,0,0],[3,-11,7],[2,5,-7]]; }
    function start(i,resume) {
      const g=i<0?Rift.create(-1,Rift.validate(draft)):Rift.create(i);
      if(i>=0) Voyage.restore(g,resume);
      $('gun').replaceChildren(...g.mission.kit.map(n=>new Option(Rift.ammo[n][1],n)));
      $('segments').replaceChildren(...g.handles.map((_,i)=>{
        const box=document.createElement('div'), b=document.createElement('button');
        const slider=document.createElement('input'),output=document.createElement('output');
        output.setAttribute('aria-hidden','true');
        b.title='点击切换第 '+(i+1)+' 段的弧线';
        b.onclick=()=>{
          if(!allowed()) return;
          g.forms[i]=(g.forms[i]+1)%Rift.forms.length;
          g.selected=i;refresh(g);
        };
        slider.type='range';slider.min=-10;slider.max=10;slider.step=.1;
        slider.setAttribute('aria-label','第 '+(i+1)+' 段末端高度');
        slider.oninput=()=>adjust(g,i,Number(slider.value));
        box.append(b,slider,output);
        return box;
      }));
      enter(g);
    }
    function ready(g) {
      return g?.rift&&!g.edit&&allowed();
    }
    function refresh(g) {
      g.result=null;g.changed=true;
      Rift.plan(g);
      render(g,true);
    }
    function adjust(g,i,y) {
      if(!ready(g)||!Number.isFinite(y)) return;
      g.selected=i;
      g.handles[i]=Math.round(Math.max(-10,Math.min(10,y))*10)/10;
      refresh(g);
    }
    function targetsLeft(g) {
      // Hit targets stay in the level until the whole volley finishes.
      return g.items.filter(o=>o.kind===0&&(!g.shot||(g.plan.hits.get(o.id)?.tick??Infinity)>g.shot.tick)).length;
    }
    function updateCount(g) {
      $('mission-stars').textContent='剩余 '+targetsLeft(g);
    }
    function win(g) {
      if(g.index>=0) {
        scores[g.index]=Math.max(scores[g.index],g.score);
        store(scoreKey,scores);
      }
    }
    function courseHint(g) {
      if(g.guideItems!==g.items) {
        g.guideItems=g.items;
        g.reference=Voyage.reference(g);
      }
      const r=g.reference;
      if(!r) return '原航道已经改变。重置本关可查看完整航线。';
      if(g.ammo!==r.ammo) return '打开弹种，切换到'+Rift.ammo[r.ammo][1];
      const i=g.forms.findIndex((f,i)=>f!==r.forms[i]);
      if(i>=0) return '点第 '+(i+1)+' 段的弧线按钮，切到「'+Rift.forms[r.forms[i]]+'」';
      if(g.timing!==r.timing) return '拖动时相到 '+r.timing+'，避开拦截';
      const j=g.handles.findIndex((y,i)=>Math.abs(y-r.handles[i])>.05);
      if(j>=0) return '将 '+(j+1)+' 号青点调到 '+r.handles[j]+'，可用下方滑杆微调';
      return '发射击毁 '+g.plan.targets+' 个目标，下一发继续清扫';
    }
    function top(id,name,objective,stars) {
      $('mission-no').textContent=id;
      $('mission-name').textContent=name;
      $('objective').textContent=objective;
      $('mission-stars').textContent=stars;
    }
    function render(g,canAct) {
      if(g.edit) {
        top('工坊','自制航道',draft.length+' / 24 件 · '+draft.filter(([k])=>k===0).length+' 架靶机','');
        $('undo').disabled=history.length===0;
        $('empty').disabled=draft.length===0;
        $('erase').setAttribute('aria-pressed',String(g.tool==='delete'));
        return;
      }
      const {mission:m,phase,shot,plan,result}=g;
      const custom=g.index===-1;
      const targets=targetsLeft(g);
      const name=m.boss?'吞星机神 · '+(phase+1)+' 阶 '+Rift.phases[phase].name:m.name;
      const par=custom?'自由试飞':m.par+' 发内三星';
      top(custom?'工坊':(g.index+1+Orbit.levels.length)+' / '+Voyage.total,name,
        (m.boss?'摧毁金色弱点':'清除所有靶机')+' · '+g.attempts+' 发 · '+par,'剩余 '+targets);
      $('rift-guide').hidden=custom;
      $('rift-guide').disabled=!canAct;
      $('rift-guide').textContent=g.guide?'收起提示':'航线提示';
      $('rift-guide').setAttribute('aria-pressed',String(!!g.guide));
      for(const el of document.querySelectorAll('#rift-controls input, #rift-controls select, #segments button, #blast, #rift-reset')) el.disabled=!canAct;
      $('timing-label').hidden=!m.boss&&!m.map.some(([k])=>k===5);
      $('timing').value=g.timing;
      $('timing-value').textContent=g.timing;
      $('gun').value=g.ammo;
      $('gun').style.color=Rift.ammo[g.ammo][3];
      $('back-editor').hidden=!custom;$('routes-open').hidden=custom;
      [...$('segments').children].forEach((box,i)=>{
        const b=box.querySelector('button');
        b.textContent=(i+1)+' · '+Rift.forms[g.forms[i]]+' ↻';
        b.setAttribute('aria-pressed',String(i===g.selected));
        box.querySelector('input').value=g.handles[i];
        box.querySelector('output').value=g.handles[i].toFixed(1);
      });
      const clear=plan.targets===targets;
      $('blast').classList.toggle('on-target',canAct&&clear);
      $('blast').textContent=shot?'飞行中':plan.targets?'发射 ↗':'试射 ↗';
      let note;
      if(shot) note=Rift.ammo[g.ammo][1]+'已发射';
      else if(result==='win') note=m.boss?'吞星机神已瓦解！':'全部靶机命中！';
      else if(clear) note='预计命中全部 '+targets+' 个目标，可以发射';
      else if(g.guide) note=courseHint(g);
      else if(result==='phase') note=Rift.phases[phase].tip;
      else if(g.index===0) {
        const next=g.ammo!==0?'切回分裂弹':g.forms.some(Boolean)?'点下方按钮切回直线':'拖青点对准虚圈，三路同时瞄准';
        note=(result==='miss'?'未命中':result==='hit'?'命中部分靶机':'预计命中 '+plan.targets+' / '+targets)+' · '+next;
      }
      else if(result==='shield') note='护盾拦截！拖动时相，让蓝圈在命中时消失。';
      else if(result==='clear') note='障碍已清除，下一发沿新路线飞行。';
      else if(result==='miss') note='偏离目标。试试换弧线，或打开航线提示。';
      else if(result==='hit') note='已击毁部分目标，还剩 '+targets+' 个。调整弹道再发射。';
      else if(g.index===1&&g.ammo!==1) note='换上钻地弹，穿透陨石后击毁后方的靶机';
      else if(g.index===3&&g.ammo!==3) note='切换黑洞弹，让三个单位内的靶机都被吸走';
      else if(plan.targets) note='预计命中 '+plan.targets+' / '+targets+
        (m.boss?'　调整时相可错开护盾':'　伤害会保留');
      else if(!g.changed) note=m.boss?Rift.phases[phase].tip:m.tip;
      else if(plan.events.some(e=>e.type==='shield')) note='蓝色护盾将拦截导弹，拖动时相调整。';
      else note=Rift.ammo[g.ammo][2];
      $('rift-note').textContent=note;
    }

    // Edits and imports always go through the same bounded layout validator.
    function notice(text,error=false) {
      $('edit-notice').textContent=text;
      $('edit-notice').classList.toggle('error',error);
    }
    function openEditor() {
      const g={rift:true,edit:true,items:Rift.objects(draft),tool:0,drag:null};
      $('brush').value='0';enter(g);
      notice('选择物件后点击格点放置，拖动可移位。右键或擦除可删除。');
    }
    function edit(rows,undo=false) {
      const g=getGame();
      try {
        const layout=Rift.validate(rows,true);
        if(!undo) {
          history.push(draft);
          if(history.length>45) history.shift();
        }
        draft=layout;
        const saved=store(draftKey,draft);
        g.items=Rift.objects(draft);
        render(g,true);
        notice(saved?(g.tool==='delete'?'点选要移除的物件。':hints[g.tool]):'本地存储不可用，请用分享码保存这份设计。',!saved);
      } catch(e) { notice(e.message,true); }
    }
    function snap(p) { return {x:Math.round(p.x),y:Math.round(p.y)}; }
    function pointDown(g,p,button,pointerId) {
      if(!g.edit) {
        if(button!==0) return;
        g.drag={pointerId};
        adjust(g,Math.max(0,Math.min(2,Math.round((p.x+7)/14))),p.y);
        return;
      }
      const hit=g.items.find(o=>Math.hypot(o.x-p.x,o.y-p.y)<1.42);
      const {x,y}=snap(p);
      if(button===2||g.tool==='delete') {
        if(hit) edit(draft.filter((_,i)=>i!==hit.id));
        return;
      }
      if(hit) {
        g.drag={pointerId,id:hit.id};
        notice('拖到新位置，松开确认。');
      } else edit([...draft,[g.tool,x,y]]);
    }
    function pointMove(g,p,id) {
      if(g.edit) g.cursor=Math.abs(p.y)<=10.5&&p.x>=-17.5&&p.x<=19.5?snap(p):null;
      if(g.drag?.pointerId!==id) return;
      if(g.edit) Object.assign(g.items[g.drag.id],snap(p));
      else adjust(g,g.selected,p.y);
    }
    function endPoint(g,cancel=false) {
      if(!g?.drag) return;
      if(g.edit) {
        const o=g.items[g.drag.id];
        g.items=Rift.objects(draft);
        if(!cancel&&(o.x!==draft[o.id][1]||o.y!==draft[o.id][2]))
          edit(draft.map((row,i)=>i===o.id?[o.kind,o.x,o.y]:row));
        else notice(hints[o.kind]);
      }
      g.drag=null;
    }

    $('routes-open').onclick=()=>openMap(true);
    $('rift-guide').onclick=()=>{
      const g=getGame();
      if(ready(g)) {g.guide=!g.guide;render(g,true);}
    };
    $('workshop').onclick=$('back-editor').onclick=openEditor;
    $('blast').onclick=launch;
    $('gun').onchange=()=>{
      const g=getGame();
      if(!ready(g)) return;
      g.ammo=Number($('gun').value);refresh(g);
    };
    $('timing').oninput=()=>{
      const g=getGame();
      if(!ready(g)) return;
      g.timing=Number($('timing').value);refresh(g);
    };
    $('tactics').onclick=()=>{
      const g=getGame();
      $('tactics-name').textContent=g.mission.name;
      $('intel').textContent=g.mission.boss?Rift.phases[g.phase].tip:g.mission.tip;
      $('ammo-name').textContent=Rift.ammo[g.ammo][1];
      $('ammo-intro').textContent=Rift.ammo[g.ammo][2];
      $('tactics-dialog').showModal();
    };

    $('brush').replaceChildren(...Rift.kinds.map((name,i)=>new Option(name,i)));
    $('templates').append(...levels.filter(m=>m.map).map((m,i)=>new Option(m.name,i)));
    $('brush').onchange=()=>{
      const g=getGame();
      g.tool=Number($('brush').value);notice(hints[g.tool]);render(g,true);
    };
    $('templates').onchange=()=>{
      const pick=$('templates').value;
      if(pick!=='') edit(levels[Number(pick)].map);
      $('templates').value='';
    };
    $('erase').onclick=()=>{
      const g=getGame();
      if(g.tool==='delete') $('brush').onchange();
      else {g.tool='delete';notice('点击移除物件，再按一次擦除可退出。');render(g,true);}
    };
    $('empty').onclick=()=>edit([]);
    $('undo').onclick=()=>{if(history.length) edit(history.pop(),true);};
    $('test-level').onclick=()=>{
      try {start(-1);} catch(e) {notice(e.message,true);}
    };
    $('share-open').onclick=()=>{
      const code=$('code');
      try {code.value=Rift.encode(draft);$('code-result').textContent='';}
      catch(e) {code.value='';$('code-result').textContent=e.message+'。仍可粘贴其他关卡。';}
      $('share-dialog').showModal();
      code.select();
    };
    $('import-code').onclick=()=>{
      try {
        const rows=Rift.decode($('code').value);
        edit(rows);$('share-dialog').close();
      } catch(e) {$('code-result').textContent=e.message+'，当前关卡未更改。';}
    };
    $('copy-code').onclick=async()=>{
      const code=$('code');
      try { Rift.decode(code.value); }
      catch(e) { $('code-result').textContent=e.message;return; }
      code.select();
      try { await navigator.clipboard.writeText(code.value.trim());$('code-result').textContent='已复制分享码。'; }
      catch { $('code-result').textContent='已选中分享码，可用 Ctrl / ⌘ + C 或长按复制。'; }
    };
    return {start,openEditor,render,pointDown,pointMove,endPoint,adjust,win,scores,updateCount};
  }
  root.RiftPanel={mount};
})(globalThis);
