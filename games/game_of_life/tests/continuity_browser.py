"""The same three leaves, from the opening lesson to a saved, edible crop."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

URL = os.environ.get('LIFE_URL', (Path(__file__).resolve().parents[1] / 'index.html').as_uri())
OUT = os.getenv('LIFE_SHOTS')


def shot(page, name):
    if OUT:
        Path(OUT).mkdir(exist_ok=True)
        page.wait_for_timeout(280)
        page.screenshot(path=str(Path(OUT) / (name + '.png')), animations='disabled')


def test_journey(browser, mobile):
    size = {'width': 390, 'height': 844} if mobile else {'width': 1280, 'height': 720}
    page = browser.new_page(viewport=size, has_touch=mobile, is_mobile=mobile,
                            reduced_motion='reduce' if mobile else 'no-preference')
    page.set_default_timeout(5000)
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    choose = page.tap if mobile else page.click
    label = 'phone' if mobile else 'wide'
    page.goto(URL, wait_until='networkidle')
    choose('#title-start')
    assert '三片' in page.inner_text('#garden-text')
    assert page.evaluate('localStorage.getItem("life-habitat-v1")') is None
    shot(page, label + '-begin')
    choose('#field')
    assert page.is_enabled('#grow') and '开始生长' in page.inner_text('#garden-text')
    choose('#one')
    page.wait_for_selector('#garden-text.win')
    choose('#extend')
    page.wait_for_function('LifeApp.population===3')
    page.wait_for_timeout(200)
    assert page.evaluate('LifeView.transposed') is mobile
    assert page.evaluate('LifeApp.generation') == 0
    shot(page, label + '-continued')
    choose('#step')
    page.wait_for_function('LifeApp.generation===1')
    assert '河湾' in page.inner_text('#lab-text')
    choose('#eco-open')
    page.wait_for_selector('#ecology')
    choose('#eco-world')
    choose('#eco-empty')
    choose('#eco-accept')
    choose('#eco-pause')
    choose('#go-home')
    choose('#title-river')
    choose('[data-pick="plot"]')
    choose('#eco-picker button:first-child')
    choose('#eco-map')
    world = json.loads(page.evaluate('localStorage.getItem("life-habitat-v1")'))
    assert world['plot']['source'] == '苗床'
    assert len(world['patch']['cells']) == 3
    a, b, c = world['patch']['cells']
    assert b == a + 1 and c == b + 1
    shot(page, label + '-wild')
    choose('#eco-pause')
    page.wait_for_function("document.querySelector('#eco-sprouts').innerText.includes('第 1 /')")
    choose('#eco-pause')
    choose('#eco-world')
    new = json.loads(page.evaluate('localStorage.getItem("life-habitat-v1")'))
    assert new['patch']['cells'] == [b-52, b, b+52]
    choose('#eco-return')
    choose('[data-pick="plot"]')
    choose('#eco-picker button:last-child')
    choose('#eco-map')
    page.wait_for_function('LifeApp.stampName==="河湾取样"')
    # The sample is a stamp. The original board is unchanged until a tap.
    assert page.evaluate('LifeApp.population') == 3
    assert page.evaluate('LifeApp.generation') == 1
    assert page.evaluate('LifeApp.stamp.length') == 5
    choose('#grid')
    page.wait_for_function('LifeApp.population===5')
    choose('#lab-back')
    assert page.is_visible('#garden-text.win')
    assert '第 1' in page.inner_text('#turn')
    choose('#extend')
    assert page.evaluate('LifeApp.population') == 5
    choose('#eco-open')
    choose('#eco-exit')
    assert page.is_visible('#grid')
    assert page.evaluate('LifeApp.population') == 5
    choose('#menu')
    assert '替换' in page.inner_text('#setup-form button[type=submit]')
    choose('#continue')
    assert page.evaluate('LifeApp.population') == 5
    choose('#paint')  # Put away the garden stamp.
    choose('#more')
    choose('#clear')
    page.wait_for_function('LifeApp.population===0')
    choose('#quick-seed')
    page.wait_for_function('LifeApp.population===3')
    choose('#step')
    page.wait_for_function('LifeApp.generation===2')
    assert page.evaluate('LifeApp.population') == 3
    assert not errors, errors
    page.close()


def test_parked_garden(browser):
    page = browser.new_page(viewport={'width': 1120, 'height': 700})
    page.set_default_timeout(5000)
    page.goto(URL, wait_until='networkidle')
    for selector in ['#title-start', '#field', '#one', '#eco-open', '#eco-world',
                     '#eco-empty', '#eco-accept', '#eco-pause', '[data-pick="plot"]']:
        page.click(selector)
    assert '3 片' in page.inner_text('#eco-picker')
    for selector in ['#go-home', '#title-start', '#grow', '#go-home', '#title-river']:
        page.click(selector)
    assert '4 片' in page.inner_text('#eco-picker')
    page.click('#eco-picker button:first-child')
    page.click('#eco-map')
    world = json.loads(page.evaluate('localStorage.getItem("life-habitat-v1")'))
    assert world['plot']['source'] == '两岸'
    tiles = world['patch']['cells']
    assert [i - tiles[0] for i in tiles] == [0, 2, 6, 8]
    page.close()


def test_guest(browser):
    page=browser.new_page(viewport={'width':1120,'height':700})
    page.goto(URL,wait_until='networkidle')
    for selector in ['#title-start','#field','#one','#eco-open','#eco-map']:
        page.click(selector)
    for _ in range(3):
        page.click('#eco-speed')
    page.wait_for_selector('#eco-sprouts:enabled',timeout=15000)
    page.click('#eco-pause')
    assert '初醒' in page.inner_text('#eco-sprouts')
    shot(page,'guest')
    page.set_viewport_size({'width':390,'height':844})
    shot(page,'guest-phone')
    page.click('#eco-sprouts')
    assert '初醒' in page.inner_text('#eco-memory')
    visitor=page.inner_text('#eco-name')
    page.click('#eco-remember')
    shot(page,'guest-family')
    page.reload(wait_until='networkidle')
    page.click('#title-river')
    page.click('#eco-sprouts')
    assert visitor==page.inner_text('#eco-name')
    assert page.get_attribute('#eco-remember','aria-pressed')=='true'
    page.close()


with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    try:
        test_parked_garden(browser)
        test_guest(browser)
        test_journey(browser, False)
        test_journey(browser, True)
        print('PASS: guided seed, live shape, wild transplant, grazing crop, sampling and safe return.')
    finally:
        browser.close()
