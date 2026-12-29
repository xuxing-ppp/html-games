"""One complete offline trip through the county, using only the shipped controls."""
from pathlib import Path
import json
import os

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]
URL = os.environ.get('MING_URL', (ROOT / 'index.html').as_uri())
STORY = 'jingshui.magistrate.v1'
TOWN = 'jingshui.lanterns.v1'
SIZES = [(1920, 1080), (1440, 900), (1280, 720), (1024, 768), (960, 540),
         (844, 390), (768, 1024), (390, 844), (360, 640)]
OUT = os.environ.get('MING_SCREENSHOTS')


def run(page):
    errors, requests = [], []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('request', lambda request: requests.append(request.url))
    page.set_default_timeout(4000)

    def state(key=TOWN):
        return page.evaluate('(key) => localStorage.getItem(key)', key)

    def click(selector):
        page.locator(selector).click()

    def button(label):
        page.get_by_role('button', name=label, exact=True).click()

    def shot(name):
        if OUT:
            page.wait_for_timeout(260)
            page.screenshot(path=str(Path(OUT) / (name + '.png')), animations='disabled')

    def matrix(name, sizes=SIZES):
        before = state()
        for width, height in sizes:
            page.set_viewport_size({'width': width, 'height': height})
            page.evaluate('() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))')
            issues = page.evaluate("""()=>{
              const issues=[];
              if(document.documentElement.scrollWidth>innerWidth+1 ||
                 document.documentElement.scrollHeight>innerHeight+1)issues.push('page');
              const objects=document.querySelectorAll(
                '.town-actions button,.town-lines button,.town-pin,.town-top button,.title-copy button,dialog .library-footer button');
              for(const n of objects){
                const {x,y,width:w,height:h}=n.getBoundingClientRect();
                if(n.hidden)continue;
                if(!w || !h || x<-.5 || y<-.5 || x+w>innerWidth+1 || y+h>innerHeight+1)
                  issues.push(n.textContent+' clipped');
                if(!document.querySelector('dialog') && !n.contains(document.elementFromPoint(x+w/2, y+h/2)))
                  issues.push(n.textContent+' covered');
              }
              for(const n of document.querySelectorAll('.town-reading,.library-body')){
                if(n.clientHeight<40 || n.scrollWidth>n.clientWidth+2) issues.push('reading '+n.clientWidth+' '+n.clientHeight);
              }
              const pins=[...document.querySelectorAll('.town-pin')].map(p=>p.getBoundingClientRect());
              for(let i=0;i<pins.length;i++)for(const b of pins.slice(i+1)){
                const a=pins[i];
                if(a.x<b.right && b.x<a.right && a.y<b.bottom && b.y<a.bottom)issues.push('pins '+i);
              }
              return issues;
            }""")
            assert not issues, (name, width, height, issues)
            if width in (1280, 844, 390):
                shot(name + '-' + str(width))
        assert state() == before, 'resizing changed a decision'

    def ask(site):
        click('[data-town-site=' + site + ']')
        click('[data-town-ask]')

    page.goto(URL)
    assert '催粮单' in page.locator('.title-copy').inner_text()
    assert '判词改变下月县情' in page.locator('#town-start').inner_text()
    button('开始游戏')
    old = state(STORY)
    assert old
    page.reload()
    matrix('start')
    click('#town-start')
    for size in (18, 20, 22):
        button('设置')
        button('字体大小')
        click('[data-font-size="' + str(size) + '"]')
        click('.library-header button[aria-label="关闭查阅，回到游戏"]')
        matrix('map-' + str(size))
    button('设置')
    button('动态效果')
    page.get_by_role('button', name='减少动态效果：关').click()
    click('.library-header button[aria-label="关闭查阅，回到游戏"]')
    assert page.locator('.town-ferry').evaluate("n=>getComputedStyle(n).animationName") == 'none'
    click('[data-town-court]')
    assert not page.locator('[data-town-present]').count()
    assert '回县城' in page.locator('.town-briefing').inner_text()
    button('提示')
    click('dialog summary')
    assert '码头' in page.locator('dialog').inner_text()
    page.keyboard.press('Escape')
    click('[data-town-map]')
    ask('market')
    click('[data-town-court]')
    click('[data-town-present]')
    click('[data-town-proof=market]')
    assert json.loads(state())['rejected'] == 'market'
    assert not page.locator('.town-briefing').count()
    before = state()
    page.reload()
    click('#town-start')
    assert state() == before and page.locator('.town-reject').count()
    matrix('retry')
    click('[data-town-map]')
    for i, (favor, first, second, order) in enumerate([
        ('inn', 'dock', 'village', 'open'), ('inn', 'village', 'market', 'recover'),
        ('inn', 'market', 'dock', 'report'), ('inn', 'dock', 'market', 'public'),
        ('store', 'dock', 'village', 'rescue'), ('store', 'village', 'inn', 'appeal')
    ]):
        width, height = [(1280, 720), (390, 844), (844, 390)][i % 3]
        page.set_viewport_size({'width': width, 'height': height})
        shot('month-' + str(i + 4))
        ask(favor)
        click('[data-town-aid]')
        click('[data-town-yes]')
        click('[data-town-map]')
        ask(first)
        if i == 0:
            matrix('visit')
        if i == 3:
            prior = state()
            click('.town-aside summary')
            assert '燕子' in page.locator('.town-aside').inner_text()
            assert state() == prior
        click('[data-town-court]')
        click('[data-town-present]')
        click('[data-town-proof=' + first + ']')
        if i == 3:
            assert '三十石米我亲手送到了北渡' in page.locator('.town-reading').inner_text()
            shot('witness')
        click('[data-town-other]')
        click('[data-town-map]')
        ask(second)
        click('[data-town-court]')
        click('[data-town-present]')
        click('[data-town-proof=' + second + ']')
        click('[data-town-rule]')
        click('[data-town-order=' + order + ']')
        if i == 0:
            matrix('seal')
            page.keyboard.press('Escape')
            assert json.loads(state())['records'][-1]['order'] is None
            click('[data-town-order=' + order + ']')
        click('[data-town-sign]')
        assert json.loads(state())['records'][-1]['order'] == order
        click('[data-town-next]')
    assert page.locator('.town-plaque h1').inner_text() == '一河灯火'
    matrix('end')
    button('手札')
    assert '半年判词' in page.locator('.town-log .case-bookmark').inner_text()
    assert page.locator('.town-log > details').count() == 6
    click('[data-disclosure-key="town-log-0"] > summary')
    click('[data-disclosure-key="town-talk-0-dock"] > summary')
    assert '撑了半辈子船' in page.locator('[data-disclosure-key="town-talk-0-dock"]').inner_text()
    page.keyboard.press('Escape')
    click('[data-town-next]')
    click('[data-town-next]')
    assert page.locator('.town-plaque h1').inner_text() == '除夕'
    button('上一幕')
    click('[data-town-next]')
    saved_end = state()
    button('回标题')
    matrix('both')
    button('继续游戏')
    assert state(STORY) == old and state() == saved_end
    page.reload()
    click('#town-start')
    button('再任一回')
    button('再想想')
    assert state() == saved_end
    button('再任一回')
    button('确认重来')
    assert len(json.loads(state())['records']) == 1 and state(STORY) == old
    page.evaluate('(key)=>localStorage.setItem(key,"corrupt")', TOWN)
    page.reload()
    click('#town-start')
    button('再想想')
    assert state() == 'corrupt'
    click('#town-start')
    button('确认重来')
    page.evaluate("""key=>{const old=Storage.prototype.setItem;
        Storage.prototype.setItem=function(k,v){if(k===key)throw Error('quota');return old.call(this,k,v)}}""", TOWN)
    click('[data-town-site=dock]')
    assert '未能保存' in page.locator('.save-error').inner_text()
    assert state(STORY) == old and not errors, errors
    if URL.startswith('file:'):
        assert all(not r.startswith(('http:', 'https:')) for r in requests)
    print('Town UI, hearings, settings, resize and independent saves passed.')


if __name__ == '__main__':
    with sync_playwright() as pw:
        launch = {'headless': True}
        if os.environ.get('MING_BROWSER_PATH'):
            launch['executable_path'] = os.environ['MING_BROWSER_PATH']
        browser = pw.chromium.launch(**launch)
        try:
            run(browser.new_page(has_touch=True))
        finally:
            browser.close()
