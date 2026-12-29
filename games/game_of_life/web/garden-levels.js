// A bud records its first visit. It never alters the underlying Life simulation.
// Positions count from the top-left in reading order, starting at zero.
(function (root) {
  'use strict';
  const core = typeof module === 'undefined' ? root.LifeCore : require('./core.js');
  const rules = core.validate({mode:'classic', cols:11, rows:7, pbc:false, rule:'B3/S23'});
  const levels = [
    { name:'初醒', turns:3, plants:[37,39], seeds:[38], buds:[27,49],
      tip:'两片叶子中间的位置，两个花苞都挨得着。' },
    { name:'两岸', turns:4, plants:[34,36,40,42], seeds:[35,41], buds:[24,46,30,52],
      tip:'每个花苞周围凑齐三片叶子，就会开花。' },
    { name:'涟漪', turns:7, plants:[36,37,39,40], seeds:[38], buds:[16,60,35,41],
      tip:'让五片叶子排成直线，看看涟漪能传多远。' },
    { name:'漂流', turns:13, plants:[13,34,35,36], seeds:[25], buds:[37,48,59,72],
      tip:'补上叶舟缺的一角，让它往右下游去。' },
    { name:'相逢', turns:9, plants:[13,34,35,36,19,40,41,42], seeds:[25,29], buds:[37,39,59,61],
      tip:'让两只叶舟朝着彼此出发。' },
    { name:'星潮', turns:10, plants:[36,37,38,39,40], seeds:[35,41], buds:[3,7,22,32,47,51,71],
      tip:'延长叶子排成的直线，让浪花越过两岸。' },
    { name:'逆流', turns:16, plants:[38,39,48], seeds:[40,59], buds:[29,42,8,21,53],
      tip:'试试向右、向下各延长一片叶子。' },
    { name:'雾谷', turns:12, plants:[25,35,47], seeds:[26,36], buds:[14,37,1,34,69],
      tip:'再种两片，让原本斜着的三片叶子连成一簇。' },
    { name:'荆棘', turns:5, plants:[26,27,38,49,50], seeds:[37,39], buds:[28,48], thorns:[16,36,40,60],
      tip:'红刺碰不得。试试把中间一排补成三片叶子。' },
    { name:'环岛', turns:14, plants:[25,26,28,29,36,40,47,48,50,51], seeds:[27,49], buds:[5,23,31,57,63,71], thorns:[11,38,65],
      tip:'中间留白，用叶子围出一个长方形。' },
    { name:'弦月', turns:16, plants:[14,24,28,36,37,39,40], seeds:[16,38], buds:[5,20,32,48,50], thorns:[12,34,58,64],
      tip:'补齐断开的一排，对面还缺一片叶子。' },
    { name:'繁花', turns:16, plants:[14,18,24,26,28,30,36,37,39,40,48,50,59,61], seeds:[16,47,51],
      buds:[3,7,34,42,46,52,70,72], thorns:[13,19,57,63],
      tip:'两片孤叶正中补一粒，另外两粒对称地种在花苞和叶子之间。' }
  ];

  function simulate(level, seeds) {
    const first = new Uint8Array(rules.rows * rules.cols);
    for (const pos of [...level.plants, ...seeds]) first[pos] = 1;
    const frames = [{cells:first, flowers:[], thorn:null}];
    for (let turn=1; turn<=level.turns; turn++) {
      const last = frames[turn-1];
      const cells = core.step(last.cells,rules);
      const flowers = level.buds.filter(i => cells[i] || last.flowers.includes(i));
      const thorn = level.thorns?.find(i => cells[i]) ?? null;
      frames.push({cells, flowers, thorn});
      if (thorn !== null || flowers.length === level.buds.length || !cells.some(Boolean)) break;
      if (cells.every((v,i) => v === last.cells[i])) break;
    }
    return frames;
  }

  // Explain one transition that really happened, without comparing a player's
  // route to the reference solution. A missed bud may have several near misses.
  function diagnose(level, frames) {
    const last=frames.at(-1), before=frames.length-2;
    function inspect(turn, pos) {
      const neighbors=[];
      frames[turn].cells.forEach((alive,i)=>{
        if(alive && i!==pos && Math.abs(i%rules.cols-pos%rules.cols)<=1 &&
          Math.abs(Math.floor(i/rules.cols)-Math.floor(pos/rules.cols))<=1) neighbors.push(i);
      });
      return {turn,pos,neighbors};
    }
    if(last.thorn!==null) {
      return {...inspect(before,last.thorn),text:'红刺旁正好有三片叶，下一代就会碰刺。'};
    }
    if(!last.cells.some(Boolean)) {
      const lost=inspect(before,frames[before].cells.indexOf(1));
      const n=lost.neighbors.length;
      return {...lost,text:'圈里的叶子有 '+n+' 个邻居，要两三个才能留下。'};
    }
    let best, diff=Infinity;
    for (const pos of level.buds) {
      if(last.flowers.includes(pos)) continue;
      for(let turn=0;turn<=before;turn++) {
        const spot=inspect(turn,pos), gap=Math.abs(3-spot.neighbors.length);
        if(gap<diff) {best=spot;diff=gap;}
      }
    }
    return {...best,text:'圈里的花苞旁有 '+best.neighbors.length+' 片叶，正好 3 片才会开。'};
  }

  root.GardenLevels = {rules, levels, simulate, diagnose};
  if (typeof module !== 'undefined') module.exports = root.GardenLevels;
})(globalThis);
