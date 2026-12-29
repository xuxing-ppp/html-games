/* 星环突围。把固定的发射点、靶心与可拖动的控制点插值成一条真正的函数曲线。 */
(function (root) {
  'use strict';
  const levels = [
    // 关名，起终点高度，初始滑块，星轨经过的滑块高度，三颗星的横坐标，陨石
    ['第一道弧光', -4, -4, [1], [7], [-13, -5, 11], [[0,-5,4.5],[-15,9,1.3],[16,6,1.6]]],
    ['沉入星海', 6, 2, [3], [-8], [-14, 5, 13], [[-8,3,3],[7,1,3.5],[13,10,2],[-16,-9,1.5]]],
    ['日冕之门', -6, -1, [-3], [8], [-14, 6, 12], [[-5,1,4.6],[10,0,3.3],[-14,9,2.5],[6,-8,2]]],
    ['蛇形航道', 1, -1, [2, 4], [6,-6], [-14, -1, 14], [[-9,-2,3.6],[7,1,3.6],[16,8,2],[-15,-8,1.8]]],
    ['爆破工坊', 0, 4, [2, 1], [-7,5], [-14, 0, 13], [[-8,-7,2.6],[-9,2,3.5],[7,-2,3.2],[12,6,2.7]]],
    ['风暴之眼', -5, 4, [0, 0], [6,-5], [-15, 2, 15], [[-9,0,3.6],[9,1,3.3],[14,-7,2.2],[-12,7,2.5]]],
    ['重力折返', 4, 3, [-2, 0, -2], [-6,4,-5], [-14, 3, 14], [[-12,1,3],[11,3,3],[0,-4,2.6],[-1,10,1.5]]],
    ['彗星回廊', -3, -4, [1, -2, 3], [7,-4,7], [-15, -3, 15], [[-10,-1,3.2],[-8,5,2.6],[0,3,3],[12,0,3.8],[11,7,2]]],
    ['星环之主', 4, 2, [-2, 4, 1], [-6,6,-6], [-15, -3, 15], [[-10,2,3.8],[-9,-6,2.4],[0,-1,3],[10,2,3.5],[11,-6,2.5]]],
  ].map(([name, start, end, initial, solution, stars, rocks], i) =>
    ({name, start, end, initial, solution, stars, rocks, required: i % 3 === 2 ? 3 : i < 3 ? 1 : 2, boss: i % 3 === 2}));

  // Lagrange basis for up to three handles. Equally spaced abscissas never coincide.
  function curve(level, handles) {
    const ys = [level.start, ...handles, level.end];
    const xs = ys.map((_, i) => -20 + 40 * i / (ys.length - 1));
    const weights = ys.map((y, i) => xs.reduce((v,x,j) => i === j ? v : v / (xs[i]-x), y));
    return {
      anchors: handles.map((y,i) => ({x:xs[i+1], y})),
      value(x) {
        return weights.reduce((sum,w,i) => sum + xs.reduce((v,t,j) => i === j ? v : v * (x-t), w), 0);
      }
    };
  }

  function create(index) {
    const level = levels[index], goal = curve(level, level.solution);
    const x=index===5?4.45:5.5;
    const patrol=index<5?null:{x,center:goal.value(x),period:6-(index-5)*.45,
      radius:1.3,span:5.8,time:0,down:false};
    return {
      index, level, patrol, selected:0, handles:level.initial.slice(), attempts:0,
      stars:level.stars.map(x => ({x, y:goal.value(x)})),
      rocks:level.rocks.map(([x,y,r]) => ({x,y,r})),
      shot:null, result:null
    };
  }

  // The patrol crosses the route after the second star. Both the optional
  // sight and the actual shot use time of arrival, not the drone's initial pose.
  const speed=29;
  function position(patrol,distance=0) {
    const phase=2*Math.PI*(patrol.time+distance/speed)/patrol.period;
    return {x:patrol.x,y:patrol.center+patrol.span*Math.sin(phase),direction:Math.sign(Math.cos(phase))};
  }
  function advance(game,seconds) {
    const p=game.patrol;
    if(p&&!p.down)p.time=(p.time+seconds)%p.period;
  }
  function intercept(game) {
    const p=game.patrol;
    if(!p || p.down)return null;
    for(const point of game.plan.crossing) {
      const drone=position(p,point.distance);
      if(Math.hypot(point.x-drone.x,point.y-drone.y)<=p.radius+.16)return point;
    }
    return null;
  }

  // The preview uses the very same samples as flight. Each segment is shorter than
  // 0.12 units even at steep parts of the fourth-degree polynomial.
  function plan(game) {
    const {level, handles, rocks, stars} = game;
    const path = curve(level, handles), points = [], pickups = [];
    let x = -20, y = level.start, distance = 0, blocked = null;
    const collected = new Set();
    while (true) {
      const point = {x,y,distance};
      points.push(point);
      if (Math.abs(y) > 12) { blocked = 'edge'; break; }
      const hit = rocks.find(rock => !rock.broken && Math.hypot(x-rock.x, y-rock.y) <= rock.r+.16);
      if (hit) { blocked = hit; break; }
      for (const star of stars) {
        if (!collected.has(star) && Math.hypot(x-star.x, y-star.y) <= 1.2) {
          collected.add(star);
          pickups.push({star,distance});
        }
      }
      if (x >= 20) break;
      let step = Math.min(.1, 20-x);
      while (Math.abs(path.value(x+step) - y) > .065) step /= 2;
      const next = path.value(x+step);
      distance += Math.hypot(step, next-y);
      x += step;
      y = next;
    }
    const patrol=game.patrol;
    const crossing=patrol&&!patrol.down?points.filter(p=>Math.abs(p.x-patrol.x)<=patrol.radius+.16):[];
    const forecast=crossing.length?new Set(pickups.filter(p=>p.distance<crossing[0].distance).map(p=>p.star)):collected;
    game.plan = {points, anchors:path.anchors, pickups, blocked, distance, collected, crossing, forecast};
  }

  function launch(game) {
    game.result = null;
    game.attempts++;
    game.shot = {index:0, distance:0, stars:0, impact:intercept(game)};
  }

  function tick(game, seconds, emit) {
    const {shot, plan, level} = game;
    if (!shot) return;
    const finish=shot.impact?.distance??plan.distance;
    const travel=Math.min(seconds*speed,finish-shot.distance);
    advance(game,travel/speed);
    shot.distance=Math.min(finish,shot.distance+seconds*speed);
    while (shot.index+1 < plan.points.length && plan.points[shot.index+1].distance <= shot.distance) shot.index++;
    while (plan.pickups[shot.stars]?.distance <= shot.distance) {
      emit('star', plan.pickups[shot.stars++].star, shot.stars);
    }
    if (shot.distance < finish) return;
    const end = plan.points.at(-1);
    if (shot.impact) {
      if(shot.stars>=2) {
        game.patrol.down=true;
        emit('repel',shot.impact);
        game.result='曙光号用两星击退了巡逻机，再发一枚！';
      } else {
        emit('shield',shot.impact);
        game.result='被巡逻机拦下了。错开发射，或先集两星反击';
      }
    } else if (plan.blocked) {
      if (plan.blocked === 'edge') {
        emit('miss', end);
        game.result = '飞出航道了，试试让弯道平缓一点';
      } else {
        plan.blocked.broken = true;
        emit('rock', plan.blocked);
        game.result = '陨石已炸碎，航道有变化了！';
      }
    } else if (shot.stars < level.required) {
      emit('miss', end);
      game.result = '护盾挡住了导弹，这次还差 ' + (level.required-shot.stars) + ' 颗星';
    } else {
      emit('win', end);
      game.result = 'win';
      game.score = shot.stars;
    }
    game.shot = null;
  }

  root.Orbit = {levels, create, curve, plan, launch, tick, position, advance, intercept};
  if (typeof module !== 'undefined') module.exports = root.Orbit;
})(globalThis);
