"""Workshop, branching replay and league. Run against the unbuilt, offline entry point."""
import os
import tempfile
from pathlib import Path

from playwright.sync_api import sync_playwright

SIZES = [(1920, 1080), (1440, 900), (1280, 720), (960, 540), (844, 390), (390, 844)]
URL = (Path(__file__).resolve().parents[1] / 'index.html').as_uri()


def size(w, h):
    page.set_viewport_size({'width': w, 'height': h})
    page.wait_for_timeout(70)


def fit(selector):
    bad = page.evaluate("""s=>{
      const bad=[];
      for (const el of document.querySelectorAll(s+' button,'+s+' input,'+s+' canvas,'+s+' select')){
        if(!el.checkVisibility()||el.disabled)continue;
        const r=el.getBoundingClientRect(),node=document.elementFromPoint(r.x+r.width*.5,r.y+r.height*.5);
        if(r.left<-.5||r.top<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5||
           (el.tagName!=='CANVAS'&&!el.contains(node)))bad.push([el.id||el.textContent,r.x,r.y,r.width,r.height,node?.id]);
      }
      return bad;
    }""", selector)
    assert not bad, (page.viewport_size, selector, bad)


def drag(selector, a, b):
    box = page.locator(selector).bounding_box()
    x = lambda p: box['x']+box['width']*p[0]
    y = lambda p: box['y']+box['height']*p[1]
    page.mouse.move(x(a), y(a))
    page.mouse.down()
    page.mouse.move(x(b), y(b), steps=5)
    page.mouse.up()


def shots(selector, prefix):
    for w, h in SIZES:
        size(w, h)
        snap(prefix+'-'+str(w))
        fit(selector)


def snap(name):
    page.screenshot(path=out/(name+'.png'))


def test_studio():
    page.click('#home-studio')
    shots('#studio', 'studio')
    page.fill('#forge-name', '红玉')
    page.click('[data-piece=rail]')
    page.click('#pixel-open')
    page.click('#pixel-mirror')
    drag('#pixel-art', (.22, .35), (.36, .68))
    page.click('[data-pen="4"]')
    drag('#pixel-art', (.25, .63), (.33, .63))
    shots('#pixel-dialog', 'paint')
    page.click('#pixel-apply')
    assert len(page.evaluate('ArenaStudio.project.orb.paint')) == 169
    shots('#studio', 'painted')
    page.click('[data-part=passive]')
    page.click('[data-piece=plate]')
    page.click('[data-part=special]')
    page.click('[data-piece=frost]')
    page.click('[data-part=stats]')
    life = page.locator('[data-stat=life]')
    life.press('End')
    assert page.is_disabled('#forge-play')
    life.press('Home')
    for _ in range(4):
        life.press('ArrowRight')
    assert page.is_enabled('#forge-play')
    page.click('#edit-field')
    page.select_option('#field-preset', '空白擂台')
    page.click('[data-gear=portal]')
    drag('#forge-canvas', (.2, .2), (.2, .2))
    assert page.is_disabled('#forge-play')
    drag('#forge-canvas', (.7, .7), (.7, .7))
    assert page.is_enabled('#forge-play')
    page.click('[data-gear=slide]')
    drag('#forge-canvas', (.45, .45), (.45, .45))
    page.click('#field-rotate')
    assert page.evaluate('ArenaStudio.project.layout[2].rot') == 1
    drag('#forge-canvas', (.45, .45), (.55, .25))
    page.click('#field-undo')
    assert page.evaluate('ArenaStudio.project.layout[2].x') == 108
    page.select_option('#field-preset', '机械迷城')
    shots('#studio', 'field')
    page.click('#forge-save')
    draft = page.evaluate('ArenaStudio.project')
    page.reload(wait_until='networkidle')
    page.click('#home-studio')
    assert page.evaluate('ArenaStudio.project') == draft
    page.click('#forge-random')
    page.click('#forge-load')
    page.click('#forge-gallery [data-project="0"]')
    assert page.evaluate('ArenaStudio.project') == draft
    page.click('#forge-play')
    page.click('#trial-pause')
    shots('#studio', 'trial')
    page.click('#forge-play')
    page.click('[data-part=weapon]')
    page.click('[data-piece=coil]')
    page.select_option('#forge-opponent', 'saved0')
    page.click('#forge-play')
    page.click('#trial-speed')
    page.wait_for_function('ArenaStudio.trial.sim.session.steps>30')
    page.evaluate('()=>{const m=ArenaStudio.trial.sim;while(!m.done)m.step()}')
    page.wait_for_selector('#trial-reverse')
    page.click('#trial-reverse')
    reverse()
    page.click('#forge-play')
    page.click('#home-back')


def reverse():
    page.wait_for_function("ArenaReverse.phase==='edit'")
    assert page.evaluate('ArenaReverse.original.session.steps===ArenaReverse.branch.session.steps')
    drag('#reverse-ink', (.22, .36), (.68, .6))
    shots('#reverse-dialog', 'reverse')
    page.click('#reverse-run')
    page.click('#reverse-pause')
    page.click('#reverse-skip')
    page.wait_for_function("ArenaReverse.phase==='done'")
    result = page.inner_text('#reverse-status')
    assert '反弹' in result and '不计分' in result
    for team, pair in zip(['红方','蓝方'],page.evaluate('''()=>[0,1].map(i=>
      [ArenaReverse.original,ArenaReverse.branch].map(s=>Math.ceil(s.engine.teamHpScore(s.engine.game.teams[i]).hp)))''')):
        assert f'{team} {pair[0]} → {pair[1]} HP' in result
    for label in ['#reverse-original','#reverse-changed']:
        assert '秒' in page.inner_text(label)
    assert page.evaluate('''()=>{
        const s=ArenaStudio.trial?.sim || ArenaApp, a=ArenaReverse.original;
        return a.session.steps===s.session.steps &&
          a.engine.game.winnerTeam?.id===s.engine.game.winnerTeam?.id &&
          a.engine.game.teams.every((t,i)=>a.engine.teamHpScore(t).hp===s.engine.teamHpScore(s.engine.game.teams[i]).hp);
    }''')
    shots('#reverse-dialog','reverse-done')
    page.click('#reverse-reset')
    page.wait_for_function("ArenaReverse.phase==='edit'")
    page.click('#reverse-exit')


def club():
    page.click('#home-club')
    page.select_option('#sign-star', '0')
    page.locator('.pick-board [data-sign]').nth(0).click()
    page.locator('.pick-board [data-sign]').nth(1).click()
    shots('#club', 'draft')
    page.click('#show-report')
    assert page.locator('#records-body .profile').count() == 9
    snap('report')
    page.keyboard.press('Escape')
    page.click('#club-go')
    page.click('[data-train=forgeA]')
    assert page.evaluate('ArenaClub.run.levels.forgeA') == 1
    page.reload(wait_until='networkidle')
    page.click('#home-club')
    assert page.evaluate('ArenaClub.run.levels.forgeA') == 1
    shots('#club', 'league')
    size(1280, 720)
    for i in range(3):
        page.click('#club-go')
        if i == 0:
            page.click('#back')
            assert page.is_disabled('[data-sign=forgeA]')
            page.click('#club-go')
            assert page.evaluate('ArenaApp.engine.game.teams[0].balls[0].maxHp') == 104
        page.evaluate('ArenaApp.advanceSteps(22000)')
        assert page.evaluate('ArenaClub.run.results.length') == i+1
        if i == 0:
            page.click('#replay-result')
            page.evaluate('ArenaApp.advanceSteps(22000)')
            assert page.evaluate('ArenaClub.run.results.length') == 1
            page.click('#edit-result')
        else:
            page.click('#next-round')
    page.click('#show-records')
    snap('records')
    page.keyboard.press('Escape')
    page.click('#club-go')
    page.reload(wait_until='networkidle')
    page.click('#home-club')
    assert page.evaluate('ArenaClub.run.season===2&&ArenaClub.run.archive.length===1')
    page.click('#home-back')


def free():
    page.click('#home-free')
    before = page.evaluate('JSON.stringify(ArenaApp.state)')
    page.locator('[data-info=arenaSpring]').scroll_into_view_if_needed()
    top = page.locator('#roster').evaluate('e=>e.scrollTop')
    page.click('[data-info=arenaSpring]')
    page.click('#detail-trial')
    page.wait_for_function("ArenaStudio.trial?.sim.session.steps>10")
    assert page.locator('#forge-opponent').input_value() == 'arenaSpring'
    page.click('#home-back')
    assert page.is_visible('#selection')
    assert page.locator('#roster').evaluate('e=>e.scrollTop') == top
    assert page.evaluate('JSON.stringify(ArenaApp.state)') == before
    page.click('#help')
    assert page.locator('#help-dialog details[open]').get_attribute('data-screen') == 'selection'
    page.keyboard.press('Escape')
    page.select_option('#series', '3')
    page.click('#start')
    page.evaluate('ArenaApp.advanceSteps(16000)')
    score = page.evaluate('JSON.stringify(ArenaApp.series.history)')
    page.click('#reverse-result')
    reverse()
    assert page.evaluate('JSON.stringify(ArenaApp.series.history)') == score
    page.click('#edit-result')
    assert page.locator('.role-card').count() == 212


with tempfile.TemporaryDirectory(prefix='ball-studio-') as tmp, sync_playwright() as pw:
    out = Path(os.environ.get('BALL_ARENA_TEST_OUTPUT', tmp))
    out.mkdir(parents=True,exist_ok=True)
    browser = pw.chromium.launch(headless=True)
    page = browser.new_page(reduced_motion='reduce')
    errors = []
    page.on('pageerror', lambda err: (errors.append(err.stack), print(err.stack, flush=True)))
    page.set_default_timeout(6000)
    page.goto(URL, wait_until='networkidle')
    test_studio()
    club()
    free()
    assert not errors, errors
    page.close()
    page = browser.new_page(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL)
    page.tap('#home-studio')
    page.tap('#pixel-open')
    page.tap('#pixel-art')
    page.tap('#pixel-apply')
    page.tap('#edit-field')
    page.select_option('#field-preset', '空白擂台')
    page.tap('[data-gear=wheel]')
    page.tap('#forge-canvas')
    page.tap('#forge-play')
    page.wait_for_function('ArenaStudio.trial.sim.session.steps>15')
    assert page.evaluate('ArenaStudio.project.layout[0].kind') == 'wheel'
    assert not errors, errors
    browser.close()
    print('PASS: six sizes, drawing, editing, persistence, exhibition, reverse, league, touch and score isolation.')
