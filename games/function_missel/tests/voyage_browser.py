"""Check offline re-entry, optional guidance, campaign finale and the new menu."""
from pathlib import Path
from playwright.sync_api import sync_playwright

url = (Path(__file__).resolve().parents[1] / 'index.html').as_uri()
sizes = [(1920,1080),(1440,900),(1280,720),(960,540),(844,390),(390,844),(320,568),(720,720)]
with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=True)
    page = browser.new_page(viewport={'width':1120,'height':700})
    page.set_default_timeout(5000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: errors.append(r.url) if r.url.startswith('http') else None)
    page.goto(url, wait_until='networkidle')
    page.clock.install()
    click=page.click
    def resize(selectors):
        for w,h in sizes:
            page.set_viewport_size({'width':w,'height':h})
            page.clock.run_for(60)
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth && document.documentElement.scrollHeight<=innerHeight'),(w,h)
            for selector in selectors:
                box=page.locator(selector).bounding_box()
                assert box and box['x']>=0 and box['y']>=0 and box['x']+box['width']<=w+1 and box['y']+box['height']<=h+1,(w,h,selector,box)
        page.set_viewport_size({'width':1120,'height':700})
    resize(['#home h2','#campaign','#levels','#workshop','#duel-open','.game-version'])
    click('#levels')
    click('#expedition')
    resize(['#map-dialog [data-close]','#routes button:last-child'])
    click('#map-dialog [data-close]')
    click('#duel-open')
    page.fill('#humans','0')
    page.fill('#ais','0')
    click('#setup button[type=submit]')
    assert '2–8' in page.inner_text('#setup-error')
    click('#setup [data-close]')
    # Play the last mission of a chapter before either of its other two.
    click('#levels')
    click('#expedition')
    page.locator('#routes button').nth(2).click()
    for i,v in enumerate([7,10,10]):
        page.locator('#segments input').nth(i).fill(str(v))
    click('#blast')
    page.clock.run_for(950)
    assert page.inner_text('#mission-stars')=='剩余 1'
    for selector in ['#pause','#resume','#menu','#continue']:
        click(selector)
        assert page.inner_text('#mission-stars')=='剩余 1'
    page.clock.run_for(2500)
    assert '靶机全部击毁' in page.inner_text('#overlay-title')
    assert '第一道弧光' in page.inner_text('#dispatch')
    assert page.locator('#track .done').count()==1
    assert page.locator('#track i:nth-child(13).now').count()==1
    assert '暗物质' in page.inner_text('#next')
    click('#menu')
    assert '第一道弧光' in page.inner_text('#campaign')
    assert '1 / 18' in page.inner_text('#distance')
    # Use only the two older score tables. One earlier mission is missing.
    page.evaluate("""() => {
      localStorage.setItem('function-missile-orbit',JSON.stringify([3,3,3,3,3,3,3,3,0]));
      localStorage.setItem('function-missile-expedition',JSON.stringify([3,3,3,3,3,3,3,3,0]));
    }""")
    page.reload()
    assert page.locator('#course .done').count()==16
    click('#campaign')
    click('#orbit-guide')
    assert '虚圈' in page.inner_text('#flight-hint')
    for i,v in enumerate([-6,6,-6]):
        page.locator('#handles input').nth(i).fill(str(v))
    click('#launch')
    page.clock.run_for(3000)
    page.reload()
    click('#campaign')
    assert page.evaluate('MissileApp.game.attempts===1 && MissileApp.game.rocks.some(r=>r.broken)')
    for _ in range(4):
        click('#launch')
        page.clock.run_for(3800)
        if page.is_visible('#next'):
            break
    assert '吞星机神' in page.inner_text('#next')
    click('#next')
    assert page.inner_text('#mission-no')=='18 / 18'
    for i,(gun,heights,timing) in enumerate([(0,[0,0,0],25),(3,[-8,-4,2],0),(0,[-8,-4,6],20),(0,[-8,-4,-8],0)]):
        if i==0:
            click('#rift-guide')
            assert '25' in page.inner_text('#rift-note')
        page.select_option('#gun',str(gun))
        for j,v in enumerate(heights):
            page.locator('#segments input').nth(j).fill(str(v))
        page.fill('#timing',str(timing))
        click('#blast')
        page.clock.run_for(3300)
        if i==1:
            page.reload()
            click('#campaign')
            assert page.evaluate('MissileApp.game.phase===1 && MissileApp.game.attempts===2')
            assert page.evaluate('MissileApp.game.items.filter(o=>o.kind===0).length')==1
            click('#rift-guide')
            assert '分裂弹' in page.inner_text('#rift-note')
    assert '到家' in page.inner_text('#overlay-title')
    assert '54 / 54' in page.inner_text('#overlay-text')
    resize(['#overlay-title','#dispatch','#next','#retry'])
    click('#next')
    page.reload()
    assert page.locator('#course .done').count()==18
    assert '重返终战' in page.inner_text('#campaign')
    assert not errors,errors
    browser.close()
print('PASS: legacy saves, checkpointed escort and final boss, routing, guidance, ending, resize, offline.')
