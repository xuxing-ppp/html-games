"""Real browser coverage for the side rack, viewport fit and canvas coordinates."""
import os
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
SIZES=[(1920,1080),(1440,900),(1280,720),(960,540),(844,390),(390,844)]
def fit(page,scope):
    bad=page.evaluate('''scope=>{
      const bad=[];if(document.documentElement.scrollWidth>innerWidth+1||document.documentElement.scrollHeight>innerHeight+1)bad.push('page overflow');
      for(const el of document.querySelectorAll(scope+' button,'+scope+' input,'+scope+' select,'+scope+' [role=button]')){
        if(!el.checkVisibility())continue;const r=el.getBoundingClientRect();
        if(r.left<-.5||r.top<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5)bad.push('outside '+(el.id||el.textContent));
        const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);if(!el.disabled&&hit&&!el.contains(hit))bad.push('covered '+(el.id||el.textContent));
      }return bad;
    }''',scope)
    if bad:print(page.evaluate('''()=>({size:[innerWidth,innerHeight,document.documentElement.scrollWidth,document.documentElement.scrollHeight],outside:[...document.querySelectorAll('body *')].filter(e=>e.checkVisibility()&&((r)=>r.right>innerWidth+1||r.bottom>innerHeight+1)(e.getBoundingClientRect())).map(e=>[e.id||e.className,e.getBoundingClientRect().right,e.getBoundingClientRect().bottom]).slice(0,20)})'''),flush=True)
    assert not bad,bad
# Keep optional QA captures together; ordinary regression runs clean up on exit.
with tempfile.TemporaryDirectory(prefix='war-layout-') as temporary, sync_playwright() as p:
    out=Path(os.environ.get('WAR_SCREENSHOTS',temporary))
    out.mkdir(parents=True,exist_ok=True)
    browser=p.chromium.launch(headless=True,**({'executable_path':os.environ['WAR_BROWSER_PATH']} if os.environ.get('WAR_BROWSER_PATH') else {}))
    page=browser.new_page(reduced_motion='reduce');errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(os.environ.get('WAR_TEST_URL',(Path(__file__).resolve().parents[1]/'index.html').as_uri()),wait_until='networkidle')
    for w,h in SIZES:
        page.set_viewport_size({'width':w,'height':h})
        for mode in ['Siege','Campaign','Sandbox','Experiment']:
            page.locator('#mode'+mode).click();page.wait_for_timeout(80);page.screenshot(path=out/f'war-home-{w}-{h}-{mode}.png');fit(page,'#homeScreen')
    page.locator('#modeSandbox').click();page.locator('#btnEnter').click()
    assert page.is_disabled('#btnStart')
    assert page.inner_text('#battleTime')=='左右各放兵'
    assert page.evaluate('document.getElementById("redStrength").style.width')=='0%'
    for w,h in SIZES:
        page.set_viewport_size({'width':w,'height':h});page.wait_for_timeout(100)
        if w<=560 and page.locator('#deployment').is_hidden():page.locator('#btnTools').click();page.wait_for_timeout(100)
        fit(page,'#app');page.screenshot(path=out/f'war-field-{w}-{h}.png')
        seen=set()
        while True:
            for card in page.locator('.unit-card:visible').all():seen.add(card.get_attribute('data-id'))
            if page.locator('#unitNext').is_disabled():break
            page.locator('#unitNext').click()
        assert len(seen)==23,(w,h,len(seen))
        page.locator('#unitSearch').fill('法师');assert page.locator('.unit-card:visible').count()==1
        page.locator('.unit-card:visible').click();assert page.locator('#selectedUnitName').inner_text()=='法师'
        if w<=560:page.locator('#btnTools').click();page.wait_for_timeout(100)
        page.locator('#unitSearch').fill('');page.locator('#unitPrev').click() if page.locator('#unitPrev').is_enabled() else None
        for tab in ['deploy','storage']:
            page.locator(f'[data-side-tab="{tab}"]').click();fit(page,'#commandPanel')
        page.locator('[data-side-tab="roster"]').click();page.locator('#btnUnitDetails').click();fit(page,'#commandPanel');page.locator('#btnCloseCommand').click()
        if w<=560:page.locator('#btnTools').click();page.wait_for_timeout(100)
        page.locator('#btnFit').click();page.wait_for_timeout(100)
        assert page.evaluate('''()=>{const c=document.querySelector('#canvas').getBoundingClientRect(),cam=W.Game.state.camera;return W.Config.CONST.BOUND_X*cam.zoom<c.width/2&&W.Config.CONST.BOUND_Y*cam.zoom<c.height/2}''')
        page.locator('#btnClear').click()
        # A click projected from world coordinates must place the unit at that point after resize.
        point=page.evaluate('''()=>{const c=document.querySelector('#canvas'),r=c.getBoundingClientRect(),cam=W.Game.state.camera;return {x:r.left+r.width/2+(-180-cam.x)*cam.zoom,y:r.top+r.height/2-cam.y*cam.zoom}}''')
        page.mouse.click(point['x'],point['y'])
        assert page.evaluate('W.Game.state.units.length')==1
        assert page.is_disabled('#btnStart')
        assert page.inner_text('#battleTime')=='右侧放蓝军'
        assert page.evaluate('Math.abs(W.Game.state.units[0].pos.x+180)<1&&Math.abs(W.Game.state.units[0].pos.y)<1')
    rect=page.locator('#canvas').bounding_box()
    page.mouse.click(2*(rect['x']+rect['width']/2)-point['x'],point['y'])
    assert page.is_enabled('#btnStart')
    assert page.inner_text('#battleTime')=='双方就绪'
    page.locator('#btnHome').click();page.locator('#modeExperiment').click();page.locator('#btnEnter').click();page.locator('#btnStart').click()
    for w,h in SIZES:
        page.set_viewport_size({'width':w,'height':h});fit(page,'#toolbar');assert page.locator('#sidebar').is_hidden()
        page.locator('#btnPause').click();assert page.evaluate('W.Game.state.paused')
        page.locator('#btnPause').click();assert not page.evaluate('W.Game.state.paused')
    # All maps create, save, resume and reload without changing the active session accidentally.
    page.locator('#btnHome').click();page.locator('#modeSandbox').click()
    page.set_viewport_size({'width':1280,'height':720})
    for map_id in ['meadow','woodland','wetlands','pass','crossings']:
        page.locator('#mapSelect').select_option(map_id);page.locator('#btnEnter').click()
        assert page.evaluate('W.Terrain.current')==map_id
        for w,h in SIZES:
            page.set_viewport_size({'width':w,'height':h});page.wait_for_timeout(60);fit(page,'#app')
            assert page.evaluate('''()=>{const c=document.querySelector('#canvas').getBoundingClientRect(),cam=W.Game.state.camera;return W.Terrain.maps[W.Terrain.current].outline.every(([x,y])=>Math.abs((x-cam.x)*cam.zoom)<c.width/2&&Math.abs((y-cam.y)*cam.zoom)<c.height/2)}''')
        page.set_viewport_size({'width':1280,'height':720});page.wait_for_timeout(100)
        page.locator('[data-side-tab="roster"]').click();page.locator('#btnRandom').click();page.wait_for_timeout(120)
        page.mouse.move(1250,10);page.screenshot(path=out/f'war-map-{map_id}.png')
        page.locator('#btnHome').click();page.locator('#mapSelect').select_option('meadow');page.locator('#btnResume').click()
        assert page.evaluate('W.Terrain.current')==map_id
        if page.locator('#deployment').is_hidden():page.locator('#btnTools').click()
        page.locator('[data-side-tab="storage"]').click();page.locator('#btnSave').click()
        saved=page.evaluate('JSON.parse(localStorage.getItem("war-lab-v1"))')
        assert saved['map']==map_id and len(saved['units'])>0
        page.evaluate("W.Terrain.setMap('meadow')");page.locator('#btnLoad').click()
        assert page.evaluate('W.Terrain.current')==map_id
        assert page.evaluate('W.Game.state.units.map(u=>({typeId:u.typeId,team:u.team,x:u.pos.x,y:u.pos.y}))')==saved['units']
        page.locator('#btnStart').click();page.locator('#btnReset').click()
        assert page.evaluate('W.Terrain.current')==map_id
        assert page.evaluate('W.Game.state.units.map(u=>({typeId:u.typeId,team:u.team,x:u.pos.x,y:u.pos.y}))')==saved['units']
        page.locator('#btnHome').click()
    # A legacy save defaults to grassland. Invalid saves leave the current scene intact.
    page.locator('#btnResume').click()
    if page.locator('#deployment').is_hidden():page.locator('#btnTools').click()
    page.locator('[data-side-tab="storage"]').click()
    page.evaluate("localStorage.setItem('war-lab-v1',JSON.stringify({mode:'classic',units:[{typeId:'archer',team:'red',x:-200,y:0}]}))")
    page.locator('#btnLoad').click();assert page.evaluate('W.Terrain.current')=='meadow'
    for invalid in ['bad','__proto__']:
        page.evaluate("id=>localStorage.setItem('war-lab-v1',JSON.stringify({map:id,units:[]}))",invalid)
        page.locator('#btnLoad').click();assert page.evaluate('W.Game.state.units.length')==1
        assert page.evaluate('W.Terrain.current')=='meadow'
    page.evaluate("localStorage.setItem('war-lab-v1',JSON.stringify({map:'pass',units:[{typeId:'archer',team:'red',x:-10,y:-300}]}))")
    page.locator('#btnLoad').click();assert page.evaluate('W.Terrain.current')=='meadow'
    page.evaluate("W.Terrain.setMap('woodland');localStorage.setItem('war-lab-v1',JSON.stringify({map:'wetlands',units:[{typeId:'archer',team:'red',x:-800,y:0}]}))")
    page.locator('#btnLoad').click();assert page.evaluate('W.Terrain.current')=='wetlands'
    assert page.evaluate('W.Game.state.units[0].pos.x')==-800
    # Continuous resize across desktop, landscape and portrait breakpoints preserves the scene.
    before=page.evaluate('JSON.stringify(W.Game.state.units.map(u=>[u.typeId,u.team,u.pos.x,u.pos.y]))')
    for step in range(21):
        page.set_viewport_size({'width':1920-step*76,'height':1080-step*27});page.wait_for_timeout(35);fit(page,'#app')
    assert page.evaluate('JSON.stringify(W.Game.state.units.map(u=>[u.typeId,u.team,u.pos.x,u.pos.y]))')==before
    # Actual campaign and experiment UI, including a complete match and replay.
    page.set_viewport_size({'width':1280,'height':720})
    def click(id):
        page.locator('#'+id).click(timeout=3000)
    click('btnHome');click('modeExperiment')
    page.locator('#scenario').select_option('legion')
    page.locator('#mapSelect').select_option('meadow')
    click('btnEnter');click('btnOrders');fit(page,'#ordersDialog')
    assert page.locator('#redOrder').input_value()=='flank'
    assert page.locator('#blueOrder').input_value()=='ambush'
    click('btnAcceptOrders');click('btnStart')
    assert page.evaluate('W.Game.state.units.length')==40
    click('btnTrack');assert page.locator('#btnTrack').get_attribute('aria-pressed')=='true'
    click('btnFast');assert page.evaluate('W.Game.state.timeScale')==2
    page.evaluate('for(let i=0;i<10810&&!W.Game.state.winner;i++)W.Game.step(1/60)')
    assert page.evaluate('!!W.Game.state.winner')
    page.screenshot(path=out/'war-report.png')
    click('btnReview')
    page.locator('#seekReview').fill('0')
    assert page.evaluate('W.Review.current.units.length')==40
    page.locator('#seekReview').fill('70')
    for w,h in SIZES:
        page.set_viewport_size({'width':w,'height':h});page.wait_for_timeout(100)
        fit(page,'#replayTools')
        page.screenshot(path=out/f'war-replay-{w}-{h}.png')
    click('btnCloseReview');click('btnBannerReset')
    assert page.evaluate('W.Game.state.units.length')==40
    click('btnHome');click('modeCampaign');click('btnEnter')
    click('btnOrders');fit(page,'#ordersDialog')
    assert page.locator('#blueOrder').is_disabled()
    click('btnAcceptOrders')
    assert '击败蓝军' in page.locator('#missionGoal').text_content()
    click('btnStart')
    page.evaluate("W.Lab.finish('red')")
    for w,h in SIZES:
        page.set_viewport_size({'width':w,'height':h});page.wait_for_timeout(90)
        fit(page,'#bannerActions')
        assert page.locator('#btnNextLevel').is_visible() and page.locator('#btnChangeSide').is_hidden()
        page.screenshot(path=out/f'war-result-{w}-{h}.png')
    assert '221' in page.inner_text('#bannerSub')
    click('btnNextLevel')
    assert page.evaluate("W.Campaign.index===1&&W.Game.state.phase==='setup'")
    page.reload(wait_until='networkidle')
    click('modeCampaign')
    assert page.input_value('#levelSelect')=='1' and '第 2 关' in page.inner_text('#btnEnter')
    # Start on the late campaign with the same saved star format as players.
    page.evaluate("localStorage.setItem('war-lab-campaign-v1','[1,1,1,1,1,1,1,0]')")
    page.reload(wait_until='networkidle')
    click('modeCampaign')
    for level,goal in [(4,'累计独占据点 7 秒'),(7,'6 秒后缩圈'),(8,'累计独占据点 10 秒')]:
        page.locator('#levelSelect').select_option(str(level-1))
        assert goal in page.inner_text('#missionGoal')
        click('btnEnter')
        assert goal==page.inner_text('#objectiveLabel')
        click('btnStart')
        page.evaluate("W.Game.state.paused=true;for(let i=0;i<960&&!W.Game.state.winner;i++)W.Game.step(1/60);W.Lab.hud(true)")
        for w,h in [(1280,720),(844,390),(390,844)]:
            page.set_viewport_size({'width':w,'height':h});page.wait_for_timeout(100)
            fit(page,'#toolbar')
            page.screenshot(path=out/f'war-level-{level}-{w}.png')
        page.evaluate("for(let i=0;i<10810&&!W.Game.state.winner;i++)W.Game.step(1/60)")
        assert page.evaluate('!!W.Game.state.winner')
        page.evaluate("W.Lab.hud(true)")
        page.screenshot(path=out/f'war-level-{level}-result.png')
        click('btnHome')
    assert not errors,errors
    browser.close()
print('PASS: six viewport sizes, four modes, all 23 units, search, tool pages, accurate deployment after resize, pause/resume, five maps, legacy/new saves, reset continuous resize, orders, double speed and replay.')
