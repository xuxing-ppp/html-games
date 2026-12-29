// Regular survival, no bonus XP, no forced upgrades or invulnerability.
const {load,state,step}=require('./combat_harness');
const assert=require('node:assert/strict');
function simulate(charId,weapon,stage,difficulty,seed,limit){
  const SV=load(undefined,seed);
  assert.ok(SV.Config.validStartWeapon(charId,weapon));
  const s=state(SV,{charId,weapon,stage,difficulty});
  SV.Game.onXP=()=>{
    while(s.xp>=s.xpNext){
      s.xp-=s.xpNext;
      s.xpNext=SV.Config.CURVES.xpForLevel(++s.level);
      const choices=SV.Upgrades.rollChoices(s);
      if(choices.length)SV.Upgrades.apply(s,SV.Auto.pickUpgrade(s,choices)||choices[0]);
    }
  };
  let maxShots=0, peak=0;
  for(let i=0;i<limit*60&&!s.dead;i++){
    step(SV,s);
    peak=Math.max(peak,s.enemies.length);
    maxShots=Math.max(maxShots,s.eshots.length);
  }
  assert.ok(Number.isFinite(s.player.hp)&&maxShots<=241);
  assert.ok(Object.values(s.weaponDamage).every(Number.isFinite));
  console.log(JSON.stringify({charId,weapon,stage,difficulty,seed,seconds:Math.round(s.time),
    level:s.level,alive:!s.dead,hp:Math.round(s.player.hp),kills:s.kills,peak,maxShots,
    bosses:Object.keys(s.encountered.boss),skill:Math.round(s.skillDamage[charId]||0)}));
}
if(process.argv.includes('--long')){
  for(const charId of ['spark','mirror'])for(const stage of ['rail','ruins'])
    simulate(charId,charId==='spark'?'tether':'prism',stage,'normal',0x51a7,1200);
}else{
  for(const seed of [0x51a7,0x9273,0xc314]){
    for(const difficulty of ['normal','hard']){
      for(const [hero,weapon] of [['allrounder','blade'],['allrounder','missile'],['allrounder','tether'],
        ['allrounder','prism'],['spark','tether'],['mirror','prism']]){
        for(const stage of ['ruins','rail'])simulate(hero,weapon,stage,difficulty,seed,125);
      }
    }
  }
}
