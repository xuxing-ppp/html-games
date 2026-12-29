// Offline play, independent saves, localizations and both ways to board.
const {chromium,chromiumExecutable,indexURL}=require("./browser_helper");
const assert=require("node:assert/strict");
async function check(browser,mobile) {
  const viewport=mobile?{width:667,height:375}:{width:1280,height:800};
  const page=await browser.newPage({viewport,hasTouch:mobile,isMobile:mobile});
  const errors=[];
  page.on("pageerror",e=>{errors.push(e.message);console.error(e.message);});
  page.setDefaultTimeout(4200);
  const shot=async name=>{
    if(process.env.NEON_SHOTS)await page.screenshot({path:process.env.NEON_SHOTS+"/"+name+viewport.width+".png"});
  };
  const act=key=>page.locator('[data-act="'+key+'"]:visible').first()[mobile?"tap":"click"]();
  const saved=()=>page.evaluate(()=>SV.Storage.getSavedRun());
  await page.goto(indexURL);
  if(!mobile)await page.locator('[data-lang="zh-CN"]').click();
  await shot("title");
  for(const name of ["start","toChar","toWeapon","beginRun","pause","saveExit"])await act(name);
  const original=await saved();
  assert.ok(original);
  await shot("saved");
  await act("transit");
  for(const [width,height] of (mobile?[[740,360],[844,390],[667,375]]:[[960,540],[1440,900],[1280,800]])){
    await page.setViewportSize({width,height});
    await page.waitForTimeout(100);
    await shot("rail"+height+"-");
    assert.ok(await page.evaluate(()=>[...document.querySelectorAll("#railDeck button:not(.hidden),#coreNote,#briefing")].every(el=>{
      const r=el.getBoundingClientRect();
      return r.top>=0&&r.bottom<=innerHeight+.1&&r.right<=innerWidth&&el.scrollWidth<=el.clientWidth+1;
    })),width+"x"+height);
  }
  await page.locator('[data-core="1"]').click();
  for(const a of ["chooseCity","toWeapon","beginRun"])await act(a);
  await page.waitForTimeout(340);
  await shot("streets");
  await act("changeRoute");
  assert.equal(await page.evaluate(()=>SV.Game.state.city.target),1);
  await page.keyboard.press("q");
  assert.equal(await page.evaluate(()=>SV.Game.state.city.target),2);
  for(const a of ["pause","saveExit"])await act(a);
  await shot("terminal");
  assert.deepEqual(await saved(),original);
  await page.reload();
  for(const a of ["transit","chooseCity","toWeapon","beginRun","cancelNewGame","toCharBack","toStage","continueCity"])await act(a);
  assert.deepEqual(await page.evaluate(()=>[SV.Game.state.city.target,SV.Game.state.city.core]),[2,1]);
  for(const i of [0,1]){
    await page.evaluate(i=>{
      const s=SV.Game.state,T=SV.Config.TRANSIT;
      s.player.x=T.points[i].x;s.player.y=T.points[i].y;
      s.city.progress[i]=.999;
    },i);
    await page.waitForFunction(()=>SV.Game.mode==="levelup");
    for(let j=0;j<3&&await page.evaluate(()=>SV.Game.mode==="levelup");j++){
      await page.keyboard.press("1");
      await page.waitForTimeout(260);
    }
    await page.waitForFunction(()=>SV.Game.mode==="playing");
  }
  await page.evaluate(()=>{
    const s=SV.Game.state;
    s.player.x=s.player.y=0;s.city.readyAt=s.time;
    SV.Renderer.snapCam(0,0);
  });
  await page.locator("#boardTrain").waitFor();
  await shot("ready");
  if(mobile)await act("extract");else await page.keyboard.press("e");
  await page.waitForTimeout(875);
  await shot("leaving");
  await page.waitForFunction(()=>SV.Game.mode==="gameover");
  await shot("results");
  assert.ok(await page.evaluate(()=>[...document.querySelectorAll("#gameoverScreen button")].every(el=>{
    const r=el.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight+.1;
  })));
  const ledger=()=>page.evaluate(()=>SV.Storage.get("cityLedger"));
  const first=await ledger();
  assert.equal(Object.values(first)[0].people,7);
  assert.deepEqual(await saved(),original);
  assert.equal(await page.evaluate(()=>!!SV.Storage.getSavedRun(true)),false);
  await act("restart");
  // Visit a far district during a blackout, save the telegraph and resume it.
  await page.evaluate(()=>{
    const s=SV.Game.state,T=SV.Config.TRANSIT;
    s.time=55;s.city.progress=[1,1,.4,0];s.city.target=2;s.city.readyAt=47;
    s.city.people=7;s.city.nextEvent=87;s.city.event={type:"outage",end:65};
    s.player.x=T.points[2].x;s.player.y=T.points[2].y;
    SV.Renderer.snapCam(s.player.x,s.player.y);
  });
  await page.waitForFunction(()=>SV.Game.state.city.squads.length>0);
  await page.waitForTimeout(180);
  await shot("blackout");
  for(const a of ["pause","saveExit","continueCity"])await act(a);
  assert.ok(await page.evaluate(()=>SV.Game.state.city.event.type==="outage"&&SV.Game.state.city.alarms[2]===1));
  await page.evaluate(()=>SV.Game.state.time=SV.Config.TRANSIT.limit-.05);
  await page.waitForFunction(()=>SV.Game.mode==="gameover");
  assert.equal(await page.evaluate(()=>SV.Game.state.city.status),"missed");
  assert.deepEqual(await ledger(),first);
  await act("menu");
  await act("continueRun");
  assert.ok(await page.evaluate(()=>!SV.Game.state.city&&document.querySelector("#routeHud").classList.contains("hidden")));
  assert.deepEqual(errors,[]);
  await page.close();
  console.log("Trip checks passed",viewport);
}
(async()=>{
  const b=await chromium.launch({executablePath:chromiumExecutable(),headless:true});
  try{for(const touch of [false,true])await check(b,touch);}
  finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
