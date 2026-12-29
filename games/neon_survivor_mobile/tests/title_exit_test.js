"use strict";
const {chromium,chromiumExecutable,indexURL}=require("./browser_helper");
function ok(v,m){if(!v)throw new Error(m);console.log("ok - "+m);}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:chromiumExecutable()});
  const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
  const errors=[]; page.on("pageerror",e=>errors.push(String(e)));
  await page.addInitScript(()=>{localStorage.clear();window.__closeCalls=0;window.close=()=>{window.__closeCalls++;};});
  await page.goto(indexURL); await page.waitForTimeout(150);
  ok(await page.locator('.title-actions [data-act="start"]').isVisible(),"new game is visible without a save");
  ok(!(await page.locator('#btnContinueRun').isVisible()),"continue is hidden without a save");
  ok(await page.locator('.title-actions [data-act="exitGame"]').isVisible(),"exit is always visible");
  ok(await page.locator('#btnQuick').isVisible(),"quick start replaces continue without a save");
  for(const v of [{w:844,h:390},{w:740,h:360},{w:667,h:375}]){
    await page.setViewportSize({width:v.w,height:v.h});
    const m=await page.evaluate(()=>{
      const screen=document.querySelector('#titleScreen'),card=screen.querySelector('.screen-card');
      const ar=[...document.querySelectorAll('.title-actions button:not(.hidden)')].map(e=>e.getBoundingClientRect());
      const sr=[...document.querySelector('.settings-row').children].map(e=>e.getBoundingClientRect());
      const cr=card.getBoundingClientRect();
      const center=r=>r.top+r.height/2;
      return {overflow:screen.scrollWidth>screen.clientWidth||screen.scrollHeight>screen.clientHeight,card:[cr.top,cr.bottom],actionsSame:ar.every(r=>Math.abs(center(r)-center(ar[0]))<1),settingsSame:sr.every(r=>Math.abs(center(r)-center(sr[0]))<1),minAction:Math.min(...ar.map(r=>r.height)),minSetting:Math.min(...sr.slice(1).map(r=>r.height))};
    });
    ok(!m.overflow&&m.card[0]>=0&&m.card[1]<=v.h+.5,`${v.w}x${v.h} title fits without scrolling`);
    ok(m.actionsSame&&m.settingsSame,`${v.w}x${v.h} actions and settings remain single-row`);
    ok(m.minAction>=44&&m.minSetting>=44,`${v.w}x${v.h} controls retain 44px touch height`);
  }
  ok(await page.locator("#titleOptions").isHidden(),"secondary settings start collapsed");
  await page.tap("#titleSettings");
  ok(await page.locator("#titleFx").isVisible(),"settings expose effects");
  await page.keyboard.press("Escape");
  await page.waitForSelector("#titleOptions",{state:"hidden"});
  await page.getByRole("button",{name:"CUSTOM RUN"}).focus();
  await page.keyboard.press("Enter");
  await page.waitForSelector('#selectScreen:not(.hidden)');
  await page.locator('[data-stage=rail]').click();
  await page.locator('[data-act=toChar]').click();
  await page.locator('[data-char=spark]').click();
  await page.locator('[data-act=toWeapon]').click();
  await page.locator('[data-weapon=prism]').click();
  await page.locator('[data-act=toCharBack]').click();
  await page.locator('[data-act=toStage]').click();
  await page.locator('#selectScreen [data-act=menu]').click();
  ok((await page.innerText('#titleLoadout')).includes('Prism'),"title previews the actual quick loadout");
  await page.tap('#btnQuick');
  ok(await page.evaluate(()=>SV.Game.mode==='playing'&&SV.Game.state.stageId==='rail'&&SV.Game.state.charId==='spark'&&SV.Game.state.startWeaponId==='prism'),"quick start uses current selections");
  await page.reload();
  await page.keyboard.press("Enter");
  await page.waitForFunction(()=>SV.Game.mode==="playing");
  await page.reload();
  await page.tap("#btnQuick");
  await page.evaluate(()=>{const s=SV.Game.state;s.xp=s.xpNext;SV.Game.onXP();});
  const offers=await page.locator("#lvCards").innerText();
  await page.tap("#evolutionGuide");
  ok((await page.innerText("#lvGuide")).includes("Lv1/8"),"evolution view shows current weapon progress");
  await page.keyboard.press("1");
  ok(await page.evaluate(()=>SV.Game.mode==="levelup"),"guide does not spend an upgrade");
  await page.tap("#evolutionGuide");
  ok((await page.innerText("#lvCards"))===offers,"guide closes without rerolling");
  await page.keyboard.press("p");
  ok(await page.locator("#lvGuide").isVisible(),"pause shortcut opens evolution routes during selection");
  await page.keyboard.press("Escape");
  await page.keyboard.press("1");
  ok(await page.evaluate(()=>SV.Game.mode==="playing"&&SV.Game.state.level===2),"numeric choice returns to play");
  for(const [lang,requirement] of [["en","Lv6 (needs Lv5) ✓"],["zh-CN","Lv6（需 Lv5） ✓"]]){
    await page.reload();
    await page.click('[data-lang="'+lang+'"]');
    await page.tap("#btnQuick");
    await page.evaluate(()=>{
      const s=SV.Game.state, passive=SV.Config.EVOLUTIONS[s.weapons[0].id].reqPassive;
      s.passives[passive]=6;
      SV.Entities.invalidateMods(s);
      s.xp=s.xpNext;SV.Game.onXP();
    });
    const cards=await page.innerText("#lvCards");
    await page.tap("#evolutionGuide");
    ok((await page.innerText("#lvGuide")).includes(requirement),lang+" shows the actual passive level and the evolution threshold");
    await page.keyboard.press("o");
    ok(await page.locator("#levelUp.auto #lvCards .chosen").isVisible(),"enabling auto from guide returns to a highlighted card");
    await page.keyboard.press("o");
    await page.waitForTimeout(await page.evaluate(()=>SV.Config.AUTO.LV_DELAY+150));
    ok(await page.evaluate(()=>SV.Game.mode==="levelup"&&!SV.Auto.enabled&&!document.querySelector("#levelUp.auto, #lvCards .chosen")) &&
      (await page.innerText("#lvCards"))===cards && await page.isVisible("#evolutionGuide"),"disabling auto cancels selection and preserves all offers");
    await page.keyboard.press("o");
    await page.waitForFunction(()=>SV.Game.mode==="playing",null,{timeout:4000});
    ok(await page.evaluate(()=>SV.Game.state.level===2&&SV.Auto._lvTimer===null),"re-enabling auto completes the same upgrade once");
  }
  await page.reload();
  await page.evaluate(()=>{localStorage.setItem('exit-test-marker','kept');window.__stopCalls=0;const old=SV.Audio.stopBgm;SV.Audio.stopBgm=()=>{window.__stopCalls++;old();};});
  await page.locator('[data-act="exitGame"]').click();
  const exit=await page.evaluate(()=>({mode:SV.Game.mode,shown:!document.querySelector('#exitScreen').classList.contains('hidden'),titleHidden:document.querySelector('#titleScreen').classList.contains('hidden'),closeCalls:window.__closeCalls,stopCalls:window.__stopCalls,marker:localStorage.getItem('exit-test-marker')}));
  ok(exit.mode==='exited'&&exit.shown&&exit.titleHidden,"blocked close falls back to the exit screen");
  ok(exit.closeCalls===1&&exit.stopCalls===1,"exit attempts window close and stops BGM");
  ok(exit.marker==='kept',"exit preserves local storage");
  ok(errors.length===0,"no browser errors");
  await browser.close(); console.log("title layout and exit passed");
})().catch(e=>{console.error(e);process.exit(1);});
