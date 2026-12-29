"""Test an ordinary saved journey. The retry must restore the battle, not roll a new one."""
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page(viewport={'width':1280, 'height':720}, reduced_motion='reduce')
    errors = []
    page.on('pageerror', lambda e: errors.append(e.message))
    page.goto((root/'index.html').as_uri(), wait_until='networkidle')
    page.evaluate('state=G.newRun({seed:2});screen="game";resetView();render()')
    def click(action):
        page.locator('[data-action="'+action+'"]').click()
        page.wait_for_function('!busy')
    click('enter')
    start = page.evaluate('state')
    assert page.locator('.player-lamp details:not([open])').count()
    assert page.locator('[data-opening="move-lamp"]').count()
    click('end')
    page.reload(wait_until='networkidle')
    midfight = page.evaluate('localStorage.getItem(SAVE)')
    click('new')
    page.locator('[data-school=palm]').click()
    click('depart')
    assert page.locator('.replace-run .primary').evaluate('el=>el===document.activeElement')
    page.keyboard.press('Escape')
    assert page.locator('.replace-run').count()==0
    click('depart')
    page.locator('.replace-run .primary').click()
    click('home')
    assert page.evaluate('localStorage.getItem(SAVE)')==midfight
    click('continue')
    assert page.evaluate('state.turn')==2
    for i in range(30):
        if page.locator('.last-turn').count():
            break
        click('end')
    assert page.locator('.last-turn .wound').count()
    assert page.locator('.last-turn .review-to').count()==1
    before = page.evaluate('localStorage.getItem(SAVE)')
    if page.locator('[data-action=loss-prev]').count():
        click('loss-prev')
        click('loss-next')
    assert page.evaluate('localStorage.getItem(SAVE)')==before
    for w,h in [(960,540),(1280,720),(1920,1080)]:
        page.set_viewport_size({'width':w,'height':h})
        box = page.locator('[data-action=retry-battle]').bounding_box()
        assert box and box['y']+box['height']<=h
    click('retry-battle')
    assert page.evaluate('state')==start
    # Returning to the title and reopening the game must keep the same retry.
    for i in range(30):
        if page.locator('.last-turn').count():
            break
        click('end')
    click('home')
    assert page.locator('[data-action=continue]').inner_text()=='重试此阵'
    page.reload(wait_until='networkidle')
    assert page.locator('[data-action=continue]').inner_text()=='重试此阵'
    click('continue')
    assert page.evaluate('state')==start
    assert page.evaluate('JSON.parse(localStorage.getItem(SAVE)).phase')=='battle'
    page.get_by_role('button',name='暂停',exact=True).click()
    click('home')
    click('new')
    page.locator('[data-school=palm]').click()
    click('depart')
    click('confirm-depart')
    assert page.evaluate('state.phase==="map" && state.school==="palm" && !rematch')
    page.reload(wait_until='networkidle')
    assert '卸力掌' in page.locator('.title-journey').inner_text()
    assert not errors, errors
    browser.close()
print('PASS last turn, save, exact battle retry and first-move cue')
