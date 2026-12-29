"""Drive a full cup, including reloading the page and changing player count."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=True, **({'executable_path':os.environ['KART_BROWSER_PATH']} if os.environ.get('KART_BROWSER_PATH') else {}),
                                 args=['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width':1120,'height':700})
    page.add_init_script('window.requestAnimationFrame=()=>0')
    errors = []
    page.on('pageerror',lambda e:errors.append(str(e)))
    url = os.environ.get('KART_TEST_URL','http://localhost:8000')
    def load():
        page.goto(url,wait_until='networkidle')
        page.evaluate("async()=>{window.g=await import(new URL('src/game.js',location.href).href);g.SETTINGS.diff='novice'}")
    def click(selector):
        page.locator(selector).click(timeout=5000)
    def shot(name):
        if 'KART_TEST_OUTPUT' in os.environ:
            page.evaluate('g.renderScene(1)')
            page.screenshot(path=str(Path(os.environ['KART_TEST_OUTPUT'])/(name+'.png')))
    def profile():
        return page.evaluate("JSON.parse(localStorage.getItem('kart-club-v2'))")
    def fit():
        return page.evaluate("""()=>[...document.querySelectorAll('#menu button')].filter(b=>b.checkVisibility()).every(b=>{
          const r=b.getBoundingClientRect();
          return r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
        })""")
    load()
    page.evaluate("localStorage.setItem('kart-club-v2',JSON.stringify({coins:145}))")
    load()
    click('#garageOpen')
    for i in [1,2,3]:
        click('#modelNames button:nth-child('+str(i+1)+')')
        assert page.evaluate('g.karts[0].mesh.userData.model')==i
        shot('garage'+str(i))
    click('#menuSettingsBtn')
    page.keyboard.press('Escape')
    assert page.locator('#showroom').is_visible()
    assert page.evaluate('g.karts[0].mesh.userData.model')==3
    preview=page.locator('#garagePreview')
    rect=preview.bounding_box()
    x,y=rect['x']+rect['width']/2,rect['y']+rect['height']/2
    page.mouse.move(x,y)
    page.mouse.down()
    page.mouse.move(x+rect['width']*.33,y,steps=4)
    page.mouse.up()
    assert int(preview.get_attribute('aria-valuenow'))>120
    shot('rotate')
    click('#buyModel')
    click('#partNames button:nth-child(4)')
    click('#buyPart')
    assert profile()['coins']==5
    for w,h in [(1920,1080),(1440,900),(1280,720),(960,540),(844,390),(390,844)]:
        page.set_viewport_size({'width':w,'height':h})
        page.wait_for_timeout(80)
        assert fit(),(w,h)
        if w<900: shot('garage-small'+str(w))
    click('#garageClose')
    click('#setupOpen')
    click('[data-event=cup]')
    assert fit()
    page.set_viewport_size({'width':1120,'height':700})
    shot('cup')
    for i,track in enumerate([8,10,9]):
        if i==1:
            load()
            assert '海湾杯' in page.inner_text('#resumeCup')
            assert '第 2 站' in page.inner_text('#resumeCup')
            click('#resumeCup')
            assert page.evaluate("g.GAME.event==='cup'&&g.GAME.track===10")
            assert '继续' in page.inner_text('#launchLabel')
            click('[data-mode="2p"]')
            assert page.evaluate('g.GAME.track')==8
            click('[data-mode="1p"]')
            assert page.evaluate('g.GAME.track')==10
        click('#againBtn' if i==2 else '#startBtn')
        assert page.evaluate('[g.CFG.LAPS,g.world.course.index,g.karts[0].mesh.userData.model,g.karts[0].spec.boost]')==[1,track,3,1.35]
        page.keyboard.down('ArrowUp')
        page.evaluate('for(let n=0;n<390;n++)g.updateSimulation(1/60)')
        shot('stage'+str(i))
        if i==0:
            page.keyboard.press('Escape')
            click('#pauseSettingsBtn')
            page.keyboard.press('Tab')
            page.keyboard.press('Enter')
            page.keyboard.press('r')
            assert page.evaluate("g.state==='paused' && document.activeElement.closest('#settings')!==null")
            assert page.locator('[data-diff=expert]').is_disabled()
            assert page.locator('[data-laps="1"]').is_disabled()
            page.keyboard.press('Escape')
            assert page.evaluate('g.state')=='paused'
            click('#resumeBtn')
        page.evaluate('for(let n=0;n<4800 && g.state!=="finished";n++)g.updateSimulation(1/60)')
        page.keyboard.up('ArrowUp')
        assert page.evaluate('g.state')=='finished'
        assert page.locator('#resultTable tbody tr').count()==8
        assert profile()['races']==i+1
        shot('podium'+str(i))
    click('#resultsMenuBtn')
    assert profile()['trophies'][0] in [1,2,3]
    assert page.evaluate('g.GAME.track')==8
    click('.setup-tabs [data-page=car]')
    click('[data-paint="5"]')
    load()
    assert page.evaluate('g.karts[0].color')==0x298aff
    page.evaluate("async()=>{window.driving=await import(new URL('src/world/driving.js',location.href).href)}")
    click('#setupOpen')
    for track,label in [(10,'碰到路障'),(9,'碰到慢车')]:
        click(f'[data-track-jump="{track}"]')
        click('#startBtn')
        contact=page.evaluate("""()=>{
            for(let n=0;n<206;n++)g.updateSimulation(1/60);
            const k=g.karts[0],truck=g.GAME.track===9;
            driving.resetDriver(k,g.world.course,164,truck?-3.9:0);
            k.speed=50;
            g.updateSimulation(1/120);
            return [k.feedback,k.speed,k.bump];
        }""")
        assert contact[0]==label and contact[1]<40 and contact[2]>0,contact
        page.evaluate('g.backToMenu()')
    click('[data-track-jump="8"]')
    click('[data-event=time]')
    click('#startBtn')
    page.evaluate('g.renderScene(1)')
    daylight=page.evaluate('g.scene.fog.color.getHex()')
    page.evaluate('for(let i=0;i<230;i++)g.updateSimulation(.25)')
    shot('blue-hour')
    assert page.evaluate('g.scene.fog.color.getHex()')!=daylight
    page.evaluate('g.SETTINGS.reduceMotion=true;g.renderScene(1)')
    assert page.evaluate('g.scene.fog.color.getHex()')==daylight
    page.evaluate('g.backToMenu()')
    click('[data-event=race]')
    assert page.locator('#resumeCup').is_hidden()
    click('#startBtn')
    page.keyboard.down('ArrowUp')
    page.evaluate("for(let i=0;i<12000&&g.state!=='finished';i++)g.updateSimulation(1/60)")
    page.keyboard.up('ArrowUp')
    assert page.locator('#podium').is_visible() and page.locator('#resultTable tbody tr').count()==8
    for w,h in [(1920,1080),(1440,900),(1280,720),(960,540),(844,390),(390,844)]:
        page.set_viewport_size({'width':w,'height':h})
        page.wait_for_timeout(80)
        assert page.evaluate("()=>{const e=document.querySelector('#results .card');return e.scrollHeight<=e.clientHeight+1&&e.scrollWidth<=e.clientWidth+1}"),(w,h)
        if w<900:shot('race-end'+str(w))
    click('#resultsGarageBtn')
    assert page.locator('#showroom').is_visible()
    click('#garageClose')
    assert page.locator('#startBtn').is_visible()
    assert not errors,errors
    print('PASS: garage, upgrades, six viewport sizes, three real cup finishes, reload, trophy paint')
    browser.close()
