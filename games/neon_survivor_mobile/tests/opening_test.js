const assert = require('node:assert/strict');
const {load, state, step} = require('./combat_harness');
const SV = load(), {Config:C, Upgrades:U} = SV;
for (const stage of C.STAGE_ORDER) {
  const featured = C.STAGES[stage].openingWeapons;
  assert(featured.every(id=>C.WEAPONS[id]));
  for (const charId of C.CHARACTER_ORDER) {
    const weapon = C.startWeaponIds(charId)[0];
    const s = state(SV, {stage, weapon, charId});
    for (s.level=2; s.level<=C.CONST.OPENING_LEVELS; s.level++) {
      const choices = U.rollChoices(s);
      assert.equal(new Set(choices.map(c=>c.kind+':'+c.id)).size,3);
      assert(choices.some(c=>c.kind!=='passive'));
      if(s.level===2) assert(choices.some(c=>c.kind==='newweapon' && featured.includes(c.id)));
      if(s.level===3) assert(choices.some(c=>c.kind==='weapon'));
      U.apply(s,choices[0]);
    }
  }
}
const s=state(SV,{charId:'bulwark'});
s.level=2;
for(const id of s.stage.openingWeapons)s.everOwned[id]=true;
for(const c of U.rollChoices(s))assert(c.kind!=='newweapon'||!s.everOwned[c.id]);
s.weapons[0].level=C.CONST.WEAPON_MAX;
const partner=()=>U.buildPool(s).find(({c})=>c.kind==='passive'&&c.id==='maxhp').c;
assert(partner().synergy.includes(C.weaponDef(s.weapons[0].id).name));
s.passives.maxhp=C.CONST.PASSIVE_MAX;
assert(!partner().synergy);
assert(U.rollChoices(s).some(c=>c.kind==='evolve'));
console.log('Opening choices across all stages and characters passed');

// Track time to a real pickup-based upgrade, without supplying XP or fixing the draw.
for(const weapon of ['blade','aura','crescent','detonate']){
  const times=[];
  for(const seed of [0x51a7,0x9273,0xc314,0x7849,0xef12]){
    const sim=load(undefined,seed);
    const run=state(sim,{difficulty:'normal',charId:'bulwark',weapon});
    sim.Auto.enabled=true;
    while(!run.dead && run.xp<run.xpNext && run.time<60)step(sim,run);
    assert(!run.dead && run.xp>=run.xpNext,weapon+' failed to collect XP in the first minute, seed '+seed);
    times.push(run.time);
  }
  times.sort((a,b)=>a-b);
  assert(times[2]<40,weapon+' spends too long outside its attack range');
}
console.log('Automatic close-range openings passed');
