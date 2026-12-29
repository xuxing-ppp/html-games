// Real menus and savegame. Only the encounter clock and enemy placements are staged.
const { chromium, chromiumExecutable, indexURL } = require('./browser_helper');
const assert = require('node:assert/strict');
const path = require('node:path');

(async () => {
  const browser = await chromium.launch({headless:true, executablePath:chromiumExecutable()});
  const errors = [];
  try {
    for (const [width,height,zh] of [[1280,720,true],[960,540,false],[844,390,true],[740,360,false],[667,375,true]]) {
      const mobile = width < 900;
      const page = await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile});
      page.setDefaultTimeout(4500);
      page.on('pageerror',e=>errors.push(String(e)));
      const click = selector => mobile ? page.tap(selector) : page.click(selector);
      const shot = async name => {
        if (process.env.NEON_SHOTS)
          await page.screenshot({path:path.join(process.env.NEON_SHOTS, name+'-'+width+'.png')});
      };
      async function fit(selector) {
        const bad = await page.locator(selector).evaluateAll(els=>els.filter(el=>{
          const b=el.getBoundingClientRect();
          return b.width<1 || b.height<1 || b.left<0 || b.top<0 || b.right>innerWidth+1 || b.bottom>innerHeight+1;
        }).map(el=>el.innerText));
        assert.deepEqual(bad,[],width+'px '+selector+' clipped '+bad.join(','));
      }
      await page.addInitScript(() => {
        if (!localStorage.getItem('neon_survivor_v2')) {
          localStorage.setItem('neon_survivor_v2', JSON.stringify({cityRun:{savedAt:17},totalKills:999}));
        }
      });
      await page.goto(indexURL);
      if (zh) await click('[data-lang="zh-CN"]');
      await click('[data-act=start]');
      assert.equal(await page.locator('[data-stage]').count(),5);
      await click('[data-stage=rail]');
      await shot('stages');
      await fit('[data-stage], [data-act=toChar]');
      await click('[data-act=toChar]');
      assert.equal(await page.locator('.char-tile').count(),12);
      await click('[data-char=mirror]');
      assert.ok((await page.innerText('#charDetail')).includes('4.5'));
      await click('[data-char=spark]');
      await shot('runner');
      await fit('.char-tile.selected,[data-act=toWeapon]');
      await click('[data-act=toWeapon]');
      await click('[data-weapon=tether]');
      await shot('anchors');
      await fit('[data-weapon=tether],[data-act=beginRun]');
      await click('[data-act=beginRun]');
      await page.waitForFunction(()=>SV.Game.mode==='playing');
      assert.deepEqual(await page.evaluate(()=>{
        const s=SV.Game.state;
        return [s.stageId,s.charId,s.weapons[0].id];
      }),['rail','spark','tether']);
      if (width===1280 || width===844) {
        await page.evaluate(()=>{
          const s=SV.Game.state;
          s.envTimer=.08;
          for(let i=0;i<22;i++) {
            const angle=i*2.4, r=139+i*10;
            SV.Entities.addEnemy(s,['zombie','zombie','runner','brute','shooter'][i%5],r*Math.cos(angle),r*Math.sin(angle));
          }
        });
        await page.waitForFunction(()=>SV.Game.state.rail && SV.Game.state.weapons[0].anchors);
        if (!mobile) {
          await page.keyboard.down('w');
          await page.waitForFunction(()=>SV.Game.state.player.y < -65);
          await page.keyboard.up('w');
        }
        await shot('track');
        await click('#btnPause');
        const position = () => page.evaluate(()=>{
          const s=SV.Game.state;
          return [s.rail.axis,s.rail.at,s.weapons[0].anchors,s.player.y];
        });
        const saved = await position();
        await click('[data-act=saveExit]');
        await page.reload();
        const previous = await page.evaluate(()=>JSON.parse(localStorage.getItem('neon_survivor_v2')));
        assert.equal(previous.cityRun.savedAt,17);
        assert.equal(previous.totalKills,999);
        await click('#btnContinueRun');
        assert.deepEqual(await position(),saved);
        for(const id of ['switchman','kaleidoscope','loom']) {
          await page.evaluate(type=>{
            const s=SV.Game.state;
            s.rail=null; s.enemies=[]; s.eshots=[];
            const boss=SV.Entities.addBoss(s,type,s.player.x-180,s.player.y-60);
            boss.t1=0;
          },id);
          await page.waitForFunction(()=>SV.Game.state.enemies.some(e=>e.volley));
          await shot(id);
          if(id==='loom'){
            await click('#btnPause');
            const lanes=()=>page.evaluate(()=>SV.Game.state.enemies.find(e=>e.isBoss).volley);
            const before=await lanes();
            assert.equal(before.length,12);
            await click('[data-act=saveExit]');
            await page.reload();
            await click('#btnContinueRun');
            assert.deepEqual(await lanes(),before);
          }
          await page.waitForFunction(type=>SV.Game.state.eshots.some(q=>q.srcType===type),id);
        }
      }
      await page.close();
      console.log('Aurora Rail UI passed',width,height);
    }
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
