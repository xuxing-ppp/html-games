"""Exercise all nine expedition levels, local workshop and code exchange in Chromium."""
from pathlib import Path
from playwright.sync_api import sync_playwright

solutions = [
    [(0, (0, 0, 0))],
    [(1, (0, 4, 4))],
    [(2, (7, 10, 10))],
    [(3, (0, 0, 0), 0, 1)],
    [(4, (9, -4, 10))],
    [(1, (-5, 0, 10))],
    [(1, (-2, 0, 0), 0, 2)],
    [(0, (0, 0, 9), 25)],
    [(0, (0, 0, 0), 25), (3, (-8, -4, 2)), (0, (-8, -4, 6), 20), (0, (-8, -4, -8))]
]

with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=True)
    page = browser.new_page(viewport={'width':1120,'height':700})
    page.set_default_timeout(5000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: errors.append(r.url) if r.url.startswith('http') else None)
    page.goto((Path(__file__).resolve().parents[1]/'index.html').as_uri(),wait_until='networkidle')
    page.clock.install()
    def click(selector):
        page.locator(selector).click()
    def check_fit():
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        assert page.evaluate('document.documentElement.scrollHeight<=innerHeight')
    def point(x,y):
        r=page.locator('#board').bounding_box()
        unit=min(r['width']/49,(r['height']-38)/26)
        return (r['x']+r['width']/2+x*unit,r['y']+(r['height']+38)/2-y*unit)
    click('#levels')
    click('#expedition')
    page.locator('#routes button').first.click()
    page.clock.run_for(120)
    assert '虚圈' in page.locator('#rift-note').inner_text()
    page.mouse.move(*point(-7,3))
    page.mouse.down()
    page.mouse.move(*point(-7,0),steps=4)
    page.mouse.up()
    assert abs(page.evaluate('MissileApp.game.handles[0]'))<=.1
    click('#tactics')
    assert '分裂' in page.locator('#ammo-name').inner_text()
    click('#tactics-dialog [data-close]')
    for i, shots in enumerate(solutions):
        assert page.evaluate('MissileApp.game.index')==i
        for shot in shots:
            gun, heights = shot[:2]
            page.locator('#gun').select_option(str(gun))
            for j,height in enumerate(heights):
                page.locator('#segments input').nth(j).fill(str(height))
            if len(shot)>3:
                for _ in range(shot[3]):
                    page.locator('#segments button').nth(1).click()
            if page.locator('#timing').is_visible():
                page.locator('#timing').fill(str(shot[2] if len(shot)>2 else 0))
            assert page.evaluate('MissileApp.game.plan.targets')>0,(i,shot)
            if i==0:
                assert page.locator('#blast.on-target').count()==1
                assert '预计命中全部' in page.locator('#rift-note').inner_text()
            click('#blast')
            page.clock.run_for(160)
            if i in (0,8):
                click('#pause')
                tick=page.evaluate('MissileApp.game.shot.tick')
                for w,h in [(390,844),(844,390),(1120,700)]:
                    page.set_viewport_size({'width':w,'height':h})
                    page.clock.run_for(100)
                    check_fit()
                    assert tick==page.evaluate('MissileApp.game.shot.tick')
                click('#resume')
            page.clock.run_for(3000)
            assert not errors, errors
        assert page.evaluate('MissileApp.game.score')==3, i
        if i==2:
            assert '裂隙前哨已通过' in page.inner_text('#overlay-title')
        click('#next')
    # Free selection never skips the earlier story or claims the full ending.
    assert page.evaluate('!MissileApp.game.rift && MissileApp.game.index===0')
    click('#menu')
    click('#levels')
    click('#expedition')
    assert page.locator('#routes b').all_inner_texts()==['★★★']*9
    page.reload(wait_until='networkidle')
    click('#levels')
    click('#expedition')
    assert page.locator('#routes b').all_inner_texts()==['★★★']*9
    click('#map-dialog [data-close]')
    click('#workshop')
    click('#empty')
    click('#test-level')
    assert '靶机' in page.locator('#edit-notice').inner_text()
    page.clock.run_for(100)
    page.mouse.click(*point(12,2))
    page.mouse.move(*point(12,2))
    page.mouse.down()
    page.mouse.move(*point(12,0),steps=5)
    page.mouse.up()
    assert page.evaluate('MissileApp.game.items[0].y')==0
    click('#share-open')
    code=page.locator('#code').input_value()
    assert code.startswith('XM2.')
    page.locator('#code').fill('XM2.0AA<script>')
    click('#import-code')
    assert '未更改' in page.locator('#code-result').inner_text()
    click('#share-dialog [data-close]')
    page.locator('#templates').select_option('5')
    assert page.evaluate('MissileApp.game.items.length')>2
    click('#share-open')
    page.locator('#code').fill(code)
    click('#import-code')
    assert page.evaluate('MissileApp.game.items.length')==1
    click('#undo')
    assert page.evaluate('MissileApp.game.items.length')>2
    click('#share-open')
    page.locator('#code').fill(code)
    click('#import-code')
    page.reload(wait_until='networkidle')
    click('#workshop')
    assert page.evaluate('MissileApp.game.items.length')==1
    click('#test-level')
    click('#blast')
    page.clock.run_for(3100)
    click('#next')
    assert page.locator('#forge').is_visible()
    assert not errors,errors
    browser.close()
print('PASS: nine expedition scores, boss phases, drag, freeze, resize, draft, templates, invalid/valid codes, undo and test flight.')
