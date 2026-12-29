"""Exercise the real offline ecology controls, save recovery and touch layout."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

URL=(Path(__file__).resolve().parents[1]/'index.html').as_uri()
SIZES=[(1920,1080),(1440,900),(1280,720),(960,540),(844,390),(390,844)]
OUT=os.getenv('ECO_SHOTS')
KEY='life-habitat-v1'

def shot(page,name):
    if OUT:
        Path(OUT).mkdir(exist_ok=True)
        page.screenshot(path=str(Path(OUT)/(name+'.png')))

def fit(page):
    problems=page.evaluate("""()=>{
        const problems=[];
        if (document.documentElement.scrollWidth>innerWidth+1 || document.documentElement.scrollHeight>innerHeight+1) problems.push('overflow');
        for(const b of document.querySelectorAll('#eco-scene button,#eco-panel-head button,#eco-clock')){
            if (!b.checkVisibility()) continue;
            const r=b.getBoundingClientRect();
            if (r.left<-.5 || r.right>innerWidth+.5 || r.top<-.5 || r.bottom>innerHeight+.5) problems.push('outside: '+b.textContent);
            if (!b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))) problems.push('covered: '+b.textContent);
        }
        return problems;
    }""")
    assert not problems,(page.viewport_size,problems)

def sizes(page):
    for w,h in SIZES:
        page.set_viewport_size({'width':w,'height':h})
        page.wait_for_timeout(80)
        fit(page)
    page.set_viewport_size({'width':1120,'height':700})
    page.wait_for_timeout(100)

def stored(page):
    return json.loads(page.evaluate('key=>localStorage.getItem(key)', KEY))

def run(page):
    page.goto(URL,wait_until='networkidle')
    page.click('#title-river')
    sizes(page)
    for _ in range(3):
        page.click('#eco-speed')
    page.wait_for_function("document.querySelector('#eco-clock').innerText.includes('第 2 日')")
    page.click('#eco-pause')
    shot(page,'meadow')
    page.click('#eco-world')
    saved=stored(page)
    assert saved['births']>0
    with page.expect_download() as dl:
        page.click('#eco-download')
    data=dl.value.path().read_bytes()
    assert json.loads(data)==saved
    page.click('#eco-return')
    page.click('#eco-pop')
    page.click('#eco-stories')
    assert page.locator('#eco-log button').count()>0
    page.click('#eco-clans')
    page.locator('#eco-families button').first.click()
    page.wait_for_selector('#eco-profile')
    sizes(page)
    shot(page,'profile')
    assert '跟随' in page.inner_text('#eco-follow')
    page.click('#eco-remember')
    assert stored(page)['favorite']>0
    page.click('#eco-follow')
    page.click('#eco-close')
    page.click('#eco-sprouts')
    assert page.get_attribute('#eco-remember','aria-pressed')=='true'
    page.click('#eco-remember')
    assert 'favorite' not in stored(page)
    page.click('#eco-close')
    page.click('[data-pick="climate"]')
    page.click('[data-weather="37,3"]')
    assert '37' in page.inner_text('#eco-temp-value')
    sizes(page)
    page.click('#eco-close')
    page.click('#eco-world')
    assert stored(page)['temperature']==37
    page.click('#eco-empty')
    page.click('#eco-cancel')
    assert stored(page)['animals']
    page.click('#eco-empty')
    page.click('#eco-accept')
    page.click('#eco-pause')
    assert not stored(page)['animals']
    page.mouse.click(560,350)
    page.wait_for_function("Number(document.querySelector('#eco-g').textContent)>0")
    page.click('[data-pick="release"]')
    page.locator('#eco-picker button').first.click()
    page.mouse.click(560,350)
    page.mouse.click(620,370)
    page.wait_for_function("document.querySelector('#eco-r').textContent==='2'")
    page.click('[data-tool="look"]')
    page.mouse.click(560,340)
    assert page.is_visible('#eco-inspect')
    page.click('#eco-close')
    page.click('[data-pick="terrain"]')
    page.get_by_role('button',name='林地').click()
    page.mouse.click(430,320)
    page.click('[data-pick="disaster"]')
    page.get_by_role('button',name='点燃山火').click()
    page.mouse.click(410,320)
    page.click('#eco-world')
    world=stored(page)
    assert world['events'][0]['type']=='fire'
    assert 3 in world['terrain']
    page.set_input_files('#eco-file',{'name':'invalid.json','mimeType':'application/json','buffer':b'{}'})
    page.wait_for_function("document.querySelector('#eco-storage').innerText.includes('导入失败')")
    assert stored(page)==world
    page.set_input_files('#eco-file',{'name':'valid.json','mimeType':'application/json','buffer':data})
    page.click('#eco-accept')
    assert stored(page)==saved
    page.click('#go-home')
    page.reload(wait_until='networkidle')
    page.click('#title-river')
    page.click('#eco-pause')
    page.click('#eco-world')
    assert stored(page)['tick']>=saved['tick']
    page.click('#eco-return')
    page.click('#go-home')
    assert page.is_visible('#home')

with sync_playwright() as p:
    b=p.chromium.launch(headless=True)
    errors=[]
    def watch(page):
        page.set_default_timeout(5000)
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('request',lambda r:errors.append(r.url) if r.url.startswith('http') else None)
    page=b.new_page(viewport={'width':1120,'height':700})
    watch(page)
    try:
        run(page)
        phone=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,reduced_motion='reduce')
        watch(phone)
        phone.add_init_script("Object.defineProperty(window,'localStorage',{get(){throw Error('private mode')}})")
        phone.goto(URL,wait_until='networkidle')
        phone.tap('#title-river')
        phone.tap('#eco-pause')
        phone.tap('[data-pick="climate"]')
        fit(phone)
        phone.tap('#eco-close')
        phone.tap('#eco-world')
        assert '未能读取' in phone.inner_text('#eco-storage')
        assert not errors,errors
        print('PASS: growth, lineage, climate, planting, terrain, hazards, save/load, touch, storage fallback, no network')
    except Exception:
        print(errors)
        shot(page,'failure')
        raise
    finally:
        b.close()
