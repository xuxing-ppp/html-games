"""Play a siege through real keyboard, pointer and multi-touch input."""
import os
import tempfile
from pathlib import Path

from playwright.sync_api import sync_playwright

URL = os.environ.get('WAR_TEST_URL', (Path(__file__).resolve().parents[1] / 'index.html').as_uri())
BROWSER = os.environ.get('WAR_BROWSER_PATH')


def point(page, kind):
    return page.evaluate("""kind=>{
        const u=W.Game.state.units.find(v=>v.alive&&v.typeId===kind);
        const r=document.getElementById('canvas').getBoundingClientRect(),cam=W.Game.state.camera;
        return [r.left+r.width/2+(u.pos.x-cam.x)*cam.zoom,r.top+r.height/2+(u.pos.y-cam.y-u.radius*.38)*cam.zoom];
    }""", kind)


def controls_fit(page):
    bad = page.evaluate("""()=>{
        const bad=[];
        for(const el of document.querySelectorAll('#app button')){
            if(!el.checkVisibility()||el.disabled)continue;
            const r=el.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
            if(!el.contains(hit)||r.right>innerWidth+1||r.bottom>innerHeight+1)bad.push(el.id);
        }
        return bad;
    }""")
    assert not bad, bad


def desktop(page, out):
    page.goto(URL, wait_until='networkidle')
    page.set_default_timeout(5000)
    assert page.input_value('#siegeRole')=='watch'
    page.click('#btnEnter')
    page.wait_for_function("W.Siege.active&&!W.Pilot.unit&&W.Lab.time>.2")
    page.screenshot(path=out / 'siege-watch.png')
    page.keyboard.press('Space')
    assert page.evaluate("!W.Menu.isHome && W.Game.state.paused")
    page.click('#btnHome');page.click('#btnResume')
    page.keyboard.press('Space')
    assert page.evaluate("!W.Menu.isHome && !W.Game.state.paused")
    page.click('#btnFast')
    page.keyboard.press('Space')
    assert page.evaluate("W.Game.state.paused && W.Game.state.timeScale===2")
    # Tab explicitly selects the next control. Space now activates that button.
    page.keyboard.press('Tab')
    assert page.evaluate("document.activeElement.id==='btnTrack'")
    before = page.get_attribute('#btnTrack', 'aria-pressed')
    page.keyboard.press('Space')
    assert page.get_attribute('#btnTrack', 'aria-pressed') != before and page.evaluate('W.Game.state.paused')
    page.click('#btnFast');page.keyboard.press('Space')
    assert page.evaluate("!W.Game.state.paused && W.Game.state.timeScale===1")
    page.evaluate('for(let i=0;i<7300&&!W.Game.state.winner;i++)W.Game.step(1/60)')
    assert '你' not in page.inner_text('#bannerTitle')
    assert '激战' in page.inner_text('#balanceText')
    assert page.inner_text('#btnRematch')=='再看一局'
    page.screenshot(path=out / 'siege-watch-end.png')
    page.click('#btnReview')
    page.click('#btnHelp')
    frozen = page.evaluate('W.Review.current.time')
    page.wait_for_timeout(200)
    assert page.evaluate('W.Review.current.time') == frozen
    page.keyboard.press('Escape')
    page.wait_for_function('t=>W.Review.current.time>t', arg=frozen)
    page.click('#btnPlayReview')
    frozen = page.evaluate('W.Review.current.time')
    page.click('#btnHelp');page.click('#btnCloseHelp')
    page.wait_for_timeout(160)
    assert page.evaluate('W.Review.current.time') == frozen
    page.click('#btnCloseReview')
    page.click('#btnRematch')
    page.wait_for_function("W.Siege.active&&!W.Pilot.unit&&W.Lab.time>.1")
    page.click('#btnHome')
    page.click('#modeSiege')
    page.select_option('#siegeRole', 'setup')
    assert page.inner_text('#btnEnter').startswith('进入布阵')
    page.select_option('#siegeRole', 'dawn')
    assert '攻破' in page.inner_text('#siegeGoal')
    assert 'J' in page.inner_text('#siegeTip')
    page.click('#btnEnter')
    page.wait_for_function("W.Pilot.unit?.typeId==='dawn'&&W.Lab.time>.12")
    controls_fit(page)
    assert '攻破主堡' in page.inner_text('#objectiveLabel')
    page.keyboard.down('d')
    page.wait_for_function("W.Pilot.unit.pos.x>-46")
    page.mouse.move(910, 358)
    page.mouse.down()
    page.wait_for_function("W.Pilot.unit.attackCooldown>0")
    page.keyboard.press('e')
    page.wait_for_function("W.Pilot.unit.abilityCd>4&&W.Pilot.unit.wardTime>0")
    page.screenshot(path=out / 'siege-dawn.png')
    page.mouse.up()
    page.keyboard.up('d')
    page.keyboard.press('q')
    assert page.evaluate("W.Pilot.picking")
    frozen = page.evaluate("W.Lab.time")
    page.mouse.move(*point(page, 'ember'))
    page.wait_for_timeout(150)
    assert page.evaluate("W.Lab.time") == frozen
    page.screenshot(path=out / 'siege-picker.png')
    page.mouse.click(*point(page, 'ember'))
    page.wait_for_function("W.Pilot.unit?.typeId==='ember'&&W.Game.state.camera.x>280")
    assert page.evaluate("W.Game.state.units.filter(u=>u.manual).length") == 1
    page.wait_for_function("document.getElementById('objectiveLabel').textContent.includes('守住主堡')")
    page.mouse.click(184, 370, button='right')
    page.wait_for_function('W.Combat.snapshot()?.length===3')
    page.screenshot(path=out / 'siege-ember.png')
    page.keyboard.press('Space')
    assert page.evaluate('W.Game.state.paused')
    frozen = page.evaluate('W.Lab.time')
    page.click('#btnHome')
    assert '星火女巫' in page.inner_text('#btnResume')
    page.click('#modeSandbox')
    page.wait_for_timeout(130)
    page.click('#btnResume')
    assert page.evaluate("W.Lab.time") == frozen
    assert page.evaluate("W.Game.state.paused&&W.Pilot.unit.typeId==='ember'&&W.Siege.active")
    page.keyboard.press('Space')
    page.keyboard.down('j')
    page.wait_for_function("W.Pilot.unit.attackCooldown>0")
    page.keyboard.up('j')
    page.keyboard.press('Escape')
    assert page.evaluate("!W.Pilot.unit&&!W.Game.state.units.some(u=>u.manual)")
    page.click('#btnPause')
    page.keyboard.press('f')
    page.mouse.click(*point(page, 'ram'))
    assert page.evaluate("W.Pilot.unit.typeId==='ram'&&W.Game.state.paused")
    page.click('#btnRelease')
    page.mouse.click(*point(page, 'dawn'))
    page.click('#btnInspectPossess')
    assert page.evaluate("W.Pilot.unit.typeId") == 'dawn'
    page.click('#btnPause')
    page.evaluate("W.Physics.kill(W.Pilot.unit)")
    page.wait_for_function("!W.Pilot.unit")
    assert page.is_visible('#btnPossess')
    page.click('#btnReset')
    assert page.evaluate("W.Game.state.phase==='setup'&&W.Siege.walls.every(b=>b.hp===b.max)")
    page.click('#btnStart')
    page.wait_for_function('W.Lab.time>.1')
    page.evaluate('for(let i=0;i<326;i++)W.Game.step(1/60)')
    page.screenshot(path=out / 'siege-overview.png')
    page.evaluate('for(let i=0;i<7300&&!W.Game.state.winner;i++)W.Game.step(1/60)')
    assert page.evaluate("W.Game.state.winner") in ('red', 'blue')
    page.click('#btnReview')
    page.locator('#seekReview').evaluate("el=>{el.value=0;el.oninput()}")
    assert page.evaluate("W.Review.current.siege.hp.every((v,i)=>v===W.Siege.walls[i].max)")
    page.click('#btnCloseReview')
    controls_fit(page)
    assert page.inner_text('#btnRematch')=='红军再攻'
    assert page.inner_text('#btnChangeSide')=='蓝军守城'
    page.click('#btnRematch')
    assert page.evaluate("W.Siege.active&&!W.Game.state.winner&&W.Pilot.unit.typeId==='dawn'")
    page.keyboard.press('q')
    assert '红蓝' in page.inner_text('#pickText')
    page.mouse.click(*point(page, 'ember'))
    page.keyboard.press('Escape')
    page.evaluate("W.Siege.damage(W.Siege.walls.find(b=>b.kind==='keep'),1000);W.Game.step(1/60)")
    assert '你输了' in page.inner_text('#bannerTitle') and '最后附身蓝军' in page.inner_text('#bannerSub')
    assert page.inner_text('#btnRematch')=='红军再攻' and page.inner_text('#btnChangeSide')=='蓝军守城'
    page.screenshot(path=out / 'siege-switch-end.png')
    page.click('#btnChangeSide')
    assert page.evaluate("W.Pilot.unit.typeId==='ember'&&W.Pilot.unit.team==='blue'")
    assert page.input_value('#siegeRole')=='ember'
    # The regular scenarios also support direct control and release.
    page.click('#btnHome')
    page.click('#modeExperiment')
    page.click('#btnWatchScenario')
    page.wait_for_function("!W.Pilot.unit&&W.Lab.time>.1")
    page.keyboard.press('Space')
    assert page.evaluate("!W.Menu.isHome && W.Game.state.paused")
    page.keyboard.press('Space')
    page.click('#btnPossess')
    page.mouse.click(*point(page, 'lancer'))
    assert page.evaluate("W.Pilot.unit.typeId==='lancer'&&!W.Siege.active")
    page.keyboard.press('k')
    page.wait_for_function("W.Pilot.unit.chargeTime>0")
    page.keyboard.press('Escape')
    page.wait_for_function("!W.Pilot.unit")


def touch(page, out):
    page.goto(URL, wait_until='networkidle')
    page.set_default_timeout(5000)
    page.select_option('#siegeRole', 'ember')
    assert '守住主堡' in page.inner_text('#siegeGoal')
    assert '右侧' in page.inner_text('#siegeTip')
    page.tap('#btnEnter')
    page.wait_for_function("W.Pilot.unit?.typeId==='ember'&&W.Lab.time>.1")
    controls_fit(page)
    # Exercise simultaneous contacts. The left stick and the aiming finger retain their ids.
    client = page.context.new_cdp_session(page)
    rect = page.locator('#canvas').bounding_box()
    x, y = rect['x'] + 70, rect['y'] + rect['height'] * .65
    right = {'x': rect['width'] - 55, 'y': y - 55, 'id': 2}
    left = {'x': x, 'y': y, 'id': 1}
    for action, points in [('touchStart', [left]), ('touchStart', [left, right]),
                           ('touchMove', [dict(left, y=y+52), right])]:
        client.send('Input.dispatchTouchEvent', {'type': action, 'touchPoints': points})
    page.wait_for_function("W.Pilot.unit.attackCooldown>0&&W.Pilot.unit.pos.y>10")
    client.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    page.tap('#btnCast')
    page.wait_for_function("W.Pilot.unit.abilityCd>5")
    for w, h in [(390, 844), (844, 390)]:
        page.set_viewport_size({'width': w, 'height': h})
        page.wait_for_timeout(120)
        controls_fit(page)
        page.screenshot(path=out / f'siege-touch-{w}.png')
    page.tap('#btnPossess')
    x, y = point(page, 'dawn')
    client.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y, 'id': 3}]})
    page.wait_for_timeout(90)
    assert page.evaluate("W.Pilot.picking&&document.getElementById('pickText').textContent.includes('曙光领主')")
    page.screenshot(path=out / 'siege-touch-lens.png')
    client.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    assert page.evaluate("W.Pilot.unit.typeId==='dawn'")
    page.tap('#btnRelease')
    assert page.evaluate("!W.Pilot.unit")
    page.tap('#btnHome')
    page.tap('#modeSandbox')
    page.tap('#btnEnter')
    assert page.inner_text('#toast') == ''
    assert page.is_disabled('#btnStart')


with tempfile.TemporaryDirectory(prefix='war-possession-') as temporary, sync_playwright() as playwright:
    out = Path(os.environ.get('WAR_SCREENSHOTS', temporary))
    out.mkdir(parents=True, exist_ok=True)
    browser = playwright.chromium.launch(headless=True, **({'executable_path': BROWSER} if BROWSER else {}))
    errors = []
    for test, options in [(desktop, dict(viewport={'width': 1120, 'height': 700})),
                          (touch, dict(viewport={'width': 390, 'height': 844},
                                       has_touch=True, is_mobile=True, reduced_motion='reduce'))]:
        page = browser.new_page(**options)
        page.on('pageerror', lambda error: errors.append(error.stack))
        test(page, out)
        assert not errors, errors
        page.close()
    browser.close()
    print('PASS: live siege, switching sides, combat, death, pause, resume, replay, classic controls and multi-touch.')
