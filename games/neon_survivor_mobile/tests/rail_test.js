// Replay targeted survival interactions at the simulation timestep, without a DOM.
'use strict';
const assert = require('node:assert/strict');
const { load, state } = require('./combat_harness');
const SV = load(), { Entities: E, Weapons: W, Upgrades: U, Config: C } = SV;
const dt = 1 / 60;
function start(charId='allrounder', weapon='prism') {
  SV.Input.axis.x = SV.Input.axis.y = 0;
  return state(SV, { difficulty:'normal', stage:'rail', charId, weapon });
}
function fire(s) { E.rebuildGrid(s); W.updateAll(s, dt); }

{
  const s = start();
  s.rail = { axis:'x', at:s.stage.half-50, timer:2.25, fired:false };
  s.player.x = s.rail.at+4;
  for (let i=0;i<135;i++) {
    SV.Auto.tick(s,dt);
    E.updatePlayer(s,dt);
  }
  assert.ok(s.player.x < s.rail.at-s.stage.envField.width-s.player.r);
}
for (const charId of ['allrounder','assassin','berserker']) {
  const s = start(charId,'blade'), env = s.stage.envField;
  const on = E.addEnemy(s,'zombie',160,0), off = E.addEnemy(s,'zombie',80,140);
  const boss = E.addBoss(s,'switchman',-140,0);
  s.envTimer = dt;
  E.envTick(s,dt);
  assert.equal(s.rail.axis,'y');
  assert.equal(on.hp,on.maxHp);
  s.player.y = 160;
  const hp = s.player.hp;
  E.envTick(s,env.warm);
  assert.ok(Math.abs(on.hp / on.maxHp - (1 - env.enemyFraction)) < 1e-8);
  const after = on.hp;
  E.envTick(s,dt);
  assert.equal(on.hp,after);
  assert.equal(boss.hp,boss.maxHp);
  assert.equal(off.hp,off.maxHp);
  assert.equal(s.player.hp,hp);
  while(s.envTimer > dt) E.envTick(s,dt);
  E.envTick(s,dt);
  assert.equal(s.rail.axis,'x');
  E.envTick(s,env.warm);
  assert.ok(s.player.hp<hp);
}
{
  const s = start('spark','tether');
  const foe = E.addEnemy(s,'zombie',75,0);
  s.player.charge = C.CHARACTERS.spark.mechanics.distance - 1;
  E.rebuildGrid(s);
  E.updatePlayer(s,dt);
  assert.equal(foe.hp,foe.maxHp);
  SV.Input.axis.x = 1;
  E.updatePlayer(s,dt);
  assert.ok(s.skillDamage.spark>0 && foe.hp<foe.maxHp);
}
for (const src of ['zombie','shooter','switchman']) {
  const s = start('mirror'), p = s.player, hp = p.hp;
  if (src==='zombie') E.addEnemy(s,src,0,1);
  else E.addEShot(s,0,0,0,0,10,null,6,src);
  E.rebuildGrid(s);
  E.updateEnemies(s,dt);
  if (src==='switchman') {
    assert.ok(p.hp<hp && !p.mirrorCd);
  } else {
    assert.equal(p.hp,hp);
    assert.ok(p.mirrorCd>0);
    E.addEShot(s,0,0,0,0,10,null,6,'shooter');
    E.updateEnemies(s,dt);
    assert.ok(p.hp<hp);
  }
}
{
  const s = start('allrounder','tether');
  s.player.x = s.stage.half - 100;
  const target = E.addEnemy(s,'zombie',s.player.x+60,60);
  fire(s);
  const anchor = s.weapons[0].anchors[0];
  assert.ok(target.hp<target.maxHp && Math.abs(anchor.y-100)<1e-6);
  const next = E.addEnemy(s,'zombie',s.player.x+50,110);
  s.player.y = 120;
  for(let i=0;i<24;i++) fire(s);
  assert.ok(next.hp<next.maxHp,'a moving player sweeps the tether over another target');
}
{
  const s = start();
  const first = E.addEnemy(s,'zombie',50,0), second = E.addEnemy(s,'zombie',78,20);
  const far = E.addEnemy(s,'zombie',350,90);
  fire(s);
  assert.ok(first.hp<first.maxHp && second.hp<second.maxHp);
  assert.equal(far.hp,far.maxHp);
}
for(const id of ['lightweave','teslagrid','aftershock','iceprism','glassfire']) {
  const recipe = C.FUSIONS.find(f=>f.to===id);
  const bases = [recipe.w1,recipe.w2].map(w=>w.replace(/_evo$/,''));
  const s = start('allrounder',bases[0]);
  U.apply(s,{kind:'newweapon',id:bases[1]});
  for(const base of bases) {
    const w = s.weapons.find(w=>w.id===base);
    w.level = C.CONST.WEAPON_MAX;
    if (!s.passives[C.EVOLUTIONS[base].reqPassive]) assert.ok(!U.canEvolve(s,base));
    s.passives[C.EVOLUTIONS[base].reqPassive] = C.CONST.PASSIVE_MAX;
    assert.ok(U.canEvolve(s,base));
    U.apply(s,{kind:'evolve',id:base});
  }
  const choice = U.buildPool(s).find(row=>row.c.id===id);
  assert.ok(choice, id+' should be offered');
  U.apply(s,choice.c);
  assert.equal(s.weapons.length,1);
  assert.equal(s.weapons[0].id,id);
  const boss = E.addBoss(s,'loom',112,0);
  fire(s);
  assert.ok(boss.hp<boss.maxHp,id);
  if(id==='teslagrid') assert.ok(!W.beams.some(b=>b.visualStyle==='lightning'),'no self jump');
}
{
  const s = start();
  for (const [pool,seconds] of s.stage.bosses) {
    s.time = seconds;
    SV.Waves.update(s,dt);
    assert.equal(s.encountered.boss[pool[0]],seconds);
  }
}
for (const [type,count] of [['switchman',6],['kaleidoscope',9],['loom',12]]) {
  const s = start(), boss = E.addBoss(s,type,130,0);
  boss.t1 = 0;
  boss.x = 510;
  SV.AI.update(s,boss,dt);
  assert.ok(!boss.volley && boss.vx<0,'a distant boss must approach first');
  boss.x = 130;
  SV.AI.update(s,boss,dt);
  assert.equal(boss.volley.length,count);
  assert.equal(s.eshots.length,0);
  const marks = boss.volley.slice();
  s.player.y=650;
  SV.AI.update(s,boss,C.BOSSES[type].mechanics.warn);
  if (type==='loom') {
    assert.equal(s.eshots.length,6);
    SV.AI.update(s,boss,C.BOSSES[type].mechanics.secondDelay);
  }
  assert.equal(s.eshots.length,count);
  for(const shot of s.eshots) {
    assert.ok(shot.boss && shot.dmg>0 && marks.some(q=>q.x===shot.x && q.y===shot.y));
  }
  s.player.y=0;
  boss.t1 = 0;
  SV.AI.update(s,boss,dt);
  assert.ok(boss.volley);
  boss.ct=0; boss.hp=0;
  E.rebuildGrid(s);
  E.updateEnemies(s,dt);
  assert.equal(s.eshots.length,count,'a dead boss cannot finish a volley');
}
console.log('Rail, character, evolution, fusion and boss checks passed');
