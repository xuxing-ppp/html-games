"""Play the full campaign offline, check progress and visual battle aiming."""
from pathlib import Path
from playwright.sync_api import sync_playwright

url = (Path(__file__).resolve().parents[1] / 'index.html').as_uri()
with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=True)
    page = browser.new_page(viewport={'width': 1120, 'height': 700}, reduced_motion='reduce')
    page.set_default_timeout(5000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: errors.append(r.url) if r.url.startswith('http') else None)
    page.goto(url, wait_until='networkidle')
    page.clock.install()
    page.locator('#levels').click()
    assert page.locator('#map button:disabled').count() == 8
    for w, h in [(844, 390), (390, 844), (1120, 700)]:
        page.set_viewport_size({'width': w, 'height': h})
        assert page.locator('#map').evaluate('el=>el.scrollHeight<=el.clientHeight')
    page.locator('#map-dialog [data-close]').click()
    page.locator('#campaign').click()
    page.clock.run_for(150)
    box = page.locator('#board').bounding_box()
    x = box['x'] + box['width'] / 2
    y = box['y'] + (box['height'] + 38) / 2
    step = min(box['width'] / 49, (box['height'] - 38) / 26)
    page.mouse.move(x, y - step)
    page.mouse.down()
    page.mouse.move(x, y - 7 * step, steps=7)
    page.mouse.up()
    assert page.locator('#mission-stars').inner_text() == '★★★'
    page.locator('#launch').click()
    page.clock.run_for(200)
    page.locator('#pause').click()
    position = page.evaluate('MissileApp.game.shot.distance')
    page.clock.run_for(400)
    assert position == page.evaluate('MissileApp.game.shot.distance')
    page.locator('#resume').click()
    page.locator('#menu').click()
    position = page.evaluate('MissileApp.game.shot.distance')
    page.clock.run_for(300)
    assert position == page.evaluate('MissileApp.game.shot.distance')
    page.locator('#continue').click()
    page.clock.run_for(3500)
    assert page.locator('#next').is_visible()
    page.locator('#next').click()
    page.reload(wait_until='networkidle')
    page.locator('#campaign').click()
    assert page.evaluate('MissileApp.game.index') == 1
    for level in range(1, 9):
        values = page.evaluate('MissileApp.game.level.solution')
        for i, value in enumerate(values):
            page.locator('#handles input').nth(i).fill(str(value))
        for w, h in [(844, 390), (390, 844), (1120, 700)]:
            page.set_viewport_size({'width': w, 'height': h})
            page.clock.run_for(50)
            assert page.evaluate('MissileApp.game.handles') == values
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            assert page.evaluate('document.documentElement.scrollHeight<=innerHeight')
        for _ in range(4):
            page.locator('#launch').click()
            page.clock.run_for(4500)
            if page.locator('#next').is_visible():
                break
        assert page.evaluate('MissileApp.game.score') == 3
        page.locator('#next').click()
    assert page.locator('#map button:disabled').count() == 0
    page.locator('#map-dialog [data-close]').click()
    assert '27/27' in page.locator('#stars').inner_text()
    page.locator('#setup button').click()
    page.clock.run_for(100)
    point = page.evaluate("""() => {
      const player=MissileApp.world.players[1], r=document.querySelector('#board').getBoundingClientRect();
      const p=MissileView.to(player); return [r.left+p.x,r.top+p.y];
    }""")
    page.mouse.click(*point)
    assert page.locator('#bend').is_visible()
    page.locator('#bend').fill('2')
    diff = page.evaluate("""() => {
      const [p,q]=MissileApp.world.players, curve=Missile.parse(document.getElementById('formula').value,p);
      return Math.abs(curve.value(q.x)-q.y)+Math.abs(curve.value((p.x+q.x)/2)-(p.y+q.y)/2-2);
    }""")
    assert diff < .001, diff
    page.locator('#formula').fill('sin(x)')
    assert page.locator('#bend').is_hidden()
    assert not errors, errors
    browser.close()
print('PASS: drag, pause, resume, resize, 27 stars, persistence, map, visual aim, manual input.')
