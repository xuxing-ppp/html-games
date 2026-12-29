// Validate the whole world before replacing a running habitat. Imported files
// are data only. The UI never renders any file contents as markup.
(function(root) {
  'use strict';
  const E=typeof module==='undefined'?root.EcoWorld:require('./eco-world.js');
  const key='life-habitat-v1', limit=1500000;
  function read(text) {
    function check(ok) {if (!ok) throw Error('世界数据不完整或版本不匹配');}
    const range=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>Number.isFinite(n) && n>=min && n<=max;
    const int=(n,min,max)=>Number.isSafeInteger(n) && range(n,min,max);
    const array=(a,n)=>Array.isArray(a) && a.length<=n;
    check(typeof text==='string' && text.length<=limit);
    const w=JSON.parse(text);
    check(w?.format==='life-habitat' && w.version===1 && int(w.tick,0,1e12) && int(w.next,1,1e12));
    check(int(w.seed,0,4294967295) && range(w.temperature,-10,45) && range(w.rainfall,0,100) && int(w.births,0,w.next));
    for (const k of ['terrain','grass','moisture']) {
      check(array(w[k],E.N) && w[k].length===E.N);
      check(w[k].every(n=>k==='terrain'?int(n,0,3):range(n,0,1)));
    }
    if (w.patch!==undefined) {
      const p=w.patch;
      check(int(p?.planted,Math.max(0,w.tick-E.DAY+1),w.tick) && array(p.cells,E.N) &&
        p.cells.length>0 && p.cells.every(i=>int(i,0,E.N-1)) && new Set(p.cells).size===p.cells.length);
    }
    if(w.plot!==undefined) {
      const p=w.plot;
      check(typeof p?.source==='string' && /^[\u4e00-\u9fff]{1,8}$/.test(p.source) &&
        array(p.tiles,E.N) && p.tiles.length>0 && p.tiles.every(i=>int(i,0,E.N-1)) &&
        new Set(p.tiles).size===p.tiles.length && int(p.meals) && int(p.first,0,w.tick) &&
        int(p.guest,0,w.next-1) && int(p.child,0,w.next-1) && !!p.guest===!!p.meals &&
        (!p.child || p.guest>0 && p.child>p.guest));
    }
    if(w.favorite!==undefined)check(int(w.favorite,1,w.next-1));
    check(array(w.animals,E.MAX) && array(w.dead,E.ARCHIVE) && array(w.history,E.HISTORY) && w.history.length>0);
    const ids=new Set();
    const object=(a,alive)=>{
      check(int(a.id,1,w.next-1) && !ids.has(a.id));
      ids.add(a.id);
      check(int(a.kind,0,1)&&int(a.coat,0,5)&&typeof a.mutant==='boolean');
      check(int(a.parent,0,a.id-1)&&int(a.mate,0,a.id-1)&&int(a.family,1,a.id));
      check(int(a.generation,1,a.id)&&int(a.born,-E.DAY*4,w.tick)&&int(a.young)&&int(a.meals));
      check(range(a.speed,2,5) && range(a.size,.7,1.4) && range(a.comfort,3,35) && range(a.life,6,23));
      if (alive) {
        check(range(a.x,0,E.W) && a.x<E.W && range(a.y,0,E.H) && a.y<E.H);
        check([E.LAND,E.TREES].includes(w.terrain[E.index(a.x,a.y)]));
        check(range(a.energy,0,100)&&a.energy>0 && int(a.rest,0,32)&&int(a.fertile));
        check(range(a.vx,-5,5)&&range(a.vy,-5,5)&&range(a.dx,-1,1)&&range(a.dy,-1,1));
        check(int(a.target,0,w.next-1)&&range(a.stride,0,100) && (a.face===1||a.face===-1));
        check(['wander','sleep','idle','eat','hunt','flee','forage','court'].includes(a.state));
      } else {
        check(int(a.died,0,w.tick)&&['失去栖地','山火','陨石','寿终','饥饿','捕食'].includes(a.cause));
      }
    };
    w.animals.forEach(a=>object(a,true));w.dead.forEach(a=>object(a,false));
    check(array(w.events,12)&&array(w.log,E.LOG));
    for(const e of w.events) check(['fire','meteor'].includes(e.type)&&int(e.tick,0,w.tick)&&range(e.x,0,E.W)&&range(e.y,0,E.H));
    for(const e of w.log) check(int(e.tick,0,w.tick)&&int(e.id,0,w.next-1)&&typeof e.text==='string'&&e.text.length<=100);
    for(const p of w.history) check(array(p,4)&&p.length===4&&int(p[0],0,w.tick)&&int(p[1],0,E.N)&&int(p[2],0,E.MAX)&&int(p[3],0,E.MAX));
    return w;
  }
  function store(w) {
    // setItem is atomic. Quota failures leave the previous save untouched.
    const text=JSON.stringify(w);
    if(text.length>limit) throw Error('存档过大');
    localStorage.setItem(key,text);
  }
  function load() {
    const text=localStorage.getItem(key);
    return text===null?null:read(text);
  }
  root.EcoSave={read,store,load,limit};
  if (typeof module!=='undefined') module.exports=root.EcoSave;
})(globalThis);
