"""Play all 12 gardens offline. Set GARDEN_SHOTS to capture optional screenshots."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

URL = (Path(__file__).resolve().parents[1] / 'index.html').as_uri()
SIZES = [(1920,1080), (1440,900), (1280,720), (960,540), (844,390), (390,844)]
OUT = os.getenv('GARDEN_SHOTS')

def capture(page, name):
    if OUT:
        Path(OUT).mkdir(exist_ok=True)
        page.screenshot(path=str(Path(OUT) / (name+'.png')))

def check_layout(page):
    errors = page.evaluate("""() => {
        const errors = [];
        if (document.documentElement.scrollWidth > innerWidth || document.documentElement.scrollHeight > innerHeight)
            errors.push('overflow');
        for (const e of document.querySelectorAll('#bar button, #wilds button, #field, #timeline, #garden-text')) {
            if (!e.checkVisibility()) continue;
            const b=e.getBoundingClientRect();
            if (b.bottom>innerHeight+1 || b.right>innerWidth+1 || b.top<0 || b.left<0)
                errors.push('outside '+e.id);
            if (!e.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)))
                errors.push('covered '+e.id);
        }
        return errors;
    }""")
    assert not errors, errors

def plant(page, pos):
    box=page.locator('#field').bounding_box()
    x, y = pos % 11, pos // 11
    if box['width'] < box['height']:
        x,y = y,x
    cell=max(box['width'],box['height'])/11
    page.mouse.click(box['x']+(x+.5)*cell,box['y']+(y+.5)*cell)

def play(page):
    page.goto(URL, wait_until='networkidle')
    page.click('#title-start')
    for w,h in SIZES:
        page.set_viewport_size({'width':w,'height':h})
        page.wait_for_timeout(60)
        check_layout(page)
    assert page.locator('#field').is_visible()
    assert '＋' in page.inner_text('#garden-text')
    page.keyboard.press('ArrowRight')
    page.keyboard.press('Enter')
    for w,h in SIZES:
        page.set_viewport_size({'width':w,'height':h})
        page.wait_for_timeout(75)
        check_layout(page)
        assert '剩 0 粒' in page.inner_text('#seed-count')
    page.locator('#garden-help').click()
    assert page.locator('#garden-guide').is_visible()
    page.keyboard.press('Escape')
    page.locator('#reset-garden').click()
    for n,solution in enumerate(page.evaluate('GardenLevels.levels.map(l=>l.seeds)')):
        if n:
            page.locator('#grow').click()
        assert f'第 {n+1} 关' in page.inner_text('#select-level')
        if n==8:
            plant(page,25)
            page.locator('#grow').click()
            page.wait_for_function("document.getElementById('garden-text').textContent.includes('红刺了')")
            page.locator('#grow').click()
            page.locator('#reset-garden').click()
        if n==2:
            page.set_viewport_size({'width':1120,'height':700})
            page.wait_for_timeout(100)
        if n==3:
            plant(page,24)
            page.click('#grow')
            page.wait_for_function("document.querySelector('#tip').innerText.includes('看原因')")
            page.click('#tip')
            assert '2 片叶' in page.inner_text('#garden-text')
            assert page.input_value('#timeline')=='8'
            assert page.get_attribute('#timeline','max')=='13'
            for width,height in [(390,844),(844,390),(1120,700)]:
                page.set_viewport_size(dict(width=width,height=height))
                page.wait_for_timeout(100)
                check_layout(page)
                capture(page,f'review-{width}')
            page.click('#tip')
            assert '右下' in page.inner_text('#garden-text')
            assert page.input_value('#timeline')=='0'
            assert '看落点' in page.inner_text('#tip')
            page.locator('#timeline').press('End')
            page.click('#reset-garden')
            assert page.input_value('#timeline')=='0'
            assert page.get_attribute('#timeline','max')=='13'
            page.click('#tip')
        if n==11:
            capture(page,'last')
        if n:
            page.locator('#tip').click()
        for pos in solution:
            plant(page,pos)
        assert '剩 0 粒' in page.inner_text('#seed-count')
        page.locator('#grow').click()
        if n==3:
            page.wait_for_timeout(870)
            page.locator('#grow').click()
            old=page.inner_text('#turn')
            page.wait_for_timeout(450)
            assert old==page.inner_text('#turn')
            page.locator('#timeline').press('Home')
            assert '第 0' in page.inner_text('#turn')
            page.locator('#grow').click()
        page.wait_for_selector('#garden-text.win', timeout=9000)
        check_layout(page)
    capture(page,'won')
    page.locator('#grow').click()
    assert page.locator('#level-book').is_visible()
    capture(page,'collection')
    page.reload(wait_until='networkidle')
    page.click('#title-start')
    page.locator('#select-level').click()
    assert page.locator('#level-book').is_visible()
    assert page.locator('#chapters .cleared').count()==12
    page.keyboard.press('Escape')
    page.locator('#new-bed').click()
    page.locator('button[type=submit]').click()
    page.wait_for_function('!!LifeApp.config')
    page.locator('#step').click()
    page.wait_for_function('LifeApp.generation===1')
    page.locator('#menu').click()
    page.locator('#lab-back').click()
    page.locator('#new-bed').click()
    page.locator('#continue').click()
    assert page.evaluate('LifeApp.generation===1')

with sync_playwright() as p:
    browser=p.chromium.launch(headless=True)
    page=browser.new_page()
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('request',lambda r:errors.append(r.url) if r.url.startswith('http') else None)
    try:
        play(page)
        assert not errors, errors
        print('PASS: 12 gardens, thorns, replay, resize, progress, laboratory, offline.')
    finally:
        browser.close()
