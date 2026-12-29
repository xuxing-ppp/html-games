"""Offline cover, first visit, unfinished gardens, old saves and paused returns."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

URL = os.environ.get('LIFE_URL', (Path(__file__).resolve().parents[1] / 'index.html').as_uri())
OUT = os.environ.get('LIFE_SHOTS')
SIZES = [(1920,1080), (1440,900), (1280,720), (960,540), (844,390), (390,844),
         (320,640), (568,320), (768,1024), (760,755), (621,656)]


def check_cover(page):
    assert page.is_visible('#home') and not page.is_visible('#garden')
    for w, h in SIZES:
        page.set_viewport_size({'width':w, 'height':h})
        page.wait_for_timeout(100)
        errors = page.evaluate("""()=>{
          const errors=[];
          if(document.documentElement.scrollWidth>innerWidth+1 ||
             document.documentElement.scrollHeight>innerHeight+1)errors.push('overflow');
          const surface=document.getElementById('valley');
          if(surface.width<innerWidth || surface.height<innerHeight)errors.push('empty art');
          for(const e of document.querySelectorAll('#home button, #home p, #home h1, .game-version')){
            const r=e.getBoundingClientRect();
            if(r.left<0||r.top<0||r.right>innerWidth+1||r.bottom>innerHeight+1)errors.push('outside '+e.id);
            if(!e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))errors.push('covered '+e.id);
          }return errors;
        }""")
        assert not errors, (w, h, errors)
        if OUT:
            Path(OUT).mkdir(exist_ok=True)
            page.screenshot(path=str(Path(OUT)/f'title-{w}.png'))


def journey(browser, touch):
    page = browser.new_page(has_touch=touch, is_mobile=touch,
                            reduced_motion='reduce' if touch else 'no-preference')
    page.set_default_timeout(5000)
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    choose = page.tap if touch else page.click
    page.goto(URL, wait_until='networkidle')
    if not touch:
        check_cover(page)
    page.set_viewport_size({'width':390, 'height':844} if touch else {'width':1280, 'height':720})
    assert page.evaluate('localStorage.length') == 0
    assert '进入' in page.inner_text('#title-start')
    if touch:
        choose('#title-start')
    else:
        page.keyboard.press('Enter')
    choose('#field')
    choose('#go-home')
    assert '继续' in page.inner_text('#title-start')
    choose('#title-start')
    assert page.is_enabled('#one')
    choose('#go-home')
    page.reload()
    assert '继续' in page.inner_text('#title-start')
    choose('#title-start')
    choose('#one')
    page.wait_for_selector('#garden-text.win')
    choose('#go-home')
    assert '1 / 12' in page.inner_text('#garden-progress')
    choose('#title-start')
    assert page.is_visible('#garden-text.win')
    choose('#extend')
    page.wait_for_function('LifeApp.population===3')
    choose('#step')
    page.wait_for_function('LifeApp.generation===1')
    choose('#tools-toggle')
    choose('[data-pattern=Glider]')
    choose('#go-home')
    assert '继续' in page.inner_text('#lab-open')
    assert page.evaluate("localStorage.getItem('life-habitat-v1')") is None
    choose('#lab-open')
    assert page.evaluate('LifeApp.generation===1&&LifeApp.population===3&&LifeApp.stampName==="Glider"')
    choose('#menu')
    choose('#go-home')
    choose('#title-river')
    choose('#eco-pause')
    choose('#eco-speed')
    choose('#eco-pop')
    page.locator('#eco-families button').first.click()
    page.wait_for_selector('#eco-profile')
    animal = page.inner_text('#eco-name')
    choose('#go-home')
    world = json.loads(page.evaluate("localStorage.getItem('life-habitat-v1')"))
    choose('#title-river')
    assert page.inner_text('#eco-name') == animal and page.is_visible('#eco-profile')
    assert page.inner_text('#eco-speed') == '2×'
    assert page.inner_text('#eco-pause') == '继续'
    choose('#eco-world')
    assert world == json.loads(page.evaluate("localStorage.getItem('life-habitat-v1')"))
    choose('#eco-return')
    choose('#go-home')
    page.reload()
    assert '继续' in page.inner_text('#title-river')
    assert '第 2 关' in page.inner_text('#garden-progress')
    assert world == json.loads(page.evaluate("localStorage.getItem('life-habitat-v1')"))
    assert not errors, errors
    page.close()


def legacy(browser):
    page=browser.new_page()
    page.set_default_timeout(5000)
    page.goto(URL)
    page.evaluate("""()=>{
      localStorage.setItem('life-firefly-garden-v1', JSON.stringify({cleared:6,sound:false}));
      localStorage.setItem('life-habitat-v1', 'broken');
      localStorage.setItem('life-garden-draft-v1', JSON.stringify({index:12,cleared:6,seeds:[38]}));
    }""")
    page.reload(wait_until='networkidle')
    assert '第 7 关' in page.inner_text('#garden-progress')
    assert page.get_attribute('#home .sound','aria-label') == '打开声音'
    page.click('#title-river')
    page.click('#go-home')
    assert page.evaluate("localStorage.getItem('life-habitat-v1')") == 'broken'
    page.click('#lab-open')
    assert page.is_visible('#setup')
    page.click('#go-home')
    page.click('#title-start')
    assert '第 7 关' in page.inner_text('#select-level')
    page.click('#go-home')
    # A player revisiting an older chapter might have scrubbed back several
    # turns. Recover the cursor and the furthest reachable turn separately.
    page.evaluate("""localStorage.setItem('life-garden-draft-v1',
      JSON.stringify({index:3,cleared:6,seeds:[25],turn:2,furthest:4}))""")
    page.reload()
    page.click('#title-start')
    assert '第 4 关' in page.inner_text('#select-level')
    assert page.input_value('#timeline') == '2'
    assert page.get_attribute('#timeline','max') == '4'
    page.click('#one')
    page.click('#go-home')
    page.reload()
    page.click('#title-start')
    assert page.input_value('#timeline') == '3'
    assert page.get_attribute('#timeline','max') == '4'
    page.close()


with sync_playwright() as p:
    b=p.chromium.launch(headless=True)
    try:
        journey(b,False)
        journey(b,True)
        legacy(b)
        print('PASS: cover sizes, touch, garden draft, live lab, habitat inspector and save compatibility.')
    finally:
        b.close()
