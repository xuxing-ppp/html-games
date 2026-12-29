"""Offline input, study solutions and autosave boundaries. No files written."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
with sync_playwright() as p:
    exe = os.getenv('XQ_BROWSER_PATH')
    browser = p.chromium.launch(headless=True, **({'executable_path': exe} if exe else {}))
    page = browser.new_page(viewport={'width':1280,'height':720})
    page.set_default_timeout(4000)
    errors = []
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.goto((root/'index.html').as_uri(),wait_until='networkidle')
    page.evaluate('sound.configure({music:false,sfx:false})')

    def click(selector):
        scope = page.locator('.overlay') if page.locator('.overlay').count() else page
        element = scope.locator(selector if selector.startswith('[') else f'[data-action="{selector}"]').first
        assert element.is_enabled(),selector
        element.click()
        page.wait_for_function('!busy')

    def run_checks():
        page.evaluate("() => new Promise(resolve => requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))")
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth && document.documentElement.scrollHeight<=innerHeight'),page.evaluate('[state.dream?.id,innerWidth,innerHeight,document.documentElement.scrollWidth,document.documentElement.scrollHeight]')
        assert page.evaluate('''()=>{
          const board=document.querySelector('.board').getBoundingClientRect();
          const hand=document.querySelector('.player-panel').getBoundingClientRect();
          const queue=document.querySelector('.enemy-panel').getBoundingClientRect();
          const last=document.querySelector('.study-controls, .end-button').getBoundingClientRect();
          return board.left>=hand.right&&board.right<=queue.left&&board.bottom<=innerHeight&&last.bottom<=innerHeight;
        }'''),page.viewport_size

    click('new')
    click('depart')
    click('enter')
    assert '击败' in page.locator('.board-heading').inner_text()
    click('[data-spirit="soul:knight"]')
    key = page.locator('.cell.legal').first.get_attribute('data-cell')
    click(f'[data-cell="{key}"]')
    assert page.evaluate('selection==="soul:knight" && state.circle.called.length===1 && G.validSave(state)')
    click('preview')
    click('frame-next')
    click('preview')
    journey = page.evaluate('JSON.stringify(state)')
    before = page.evaluate('localStorage.getItem(SAVE)')
    assert page.evaluate('JSON.parse(localStorage.getItem(SAVE)).rematch.turn===1')
    click('menu')
    click('home')
    click('dream')
    assert page.evaluate('state.dream.id===0 && state.dream.left===2')
    click('[data-cell="29"]')
    click('[data-cell="24"]')
    assert '已搭好炮架' in page.locator('.player-panel').inner_text()
    click('dream-undo')
    assert page.evaluate('state.dream.left===2 && !G.at(state,1,4).acted')
    click('[data-cell="29"]')
    click('[data-cell="16"]')
    assert '撤一步' in page.locator('.ink-advice').inner_text()
    click('dream-reset')
    page.evaluate("settings.reduced=true")
    for i, line in enumerate(page.evaluate('XQDreams.scenes.map(d=>d.line)')):
        assert page.evaluate("state.dream.id")==i
        click('dream-hint')
        click('dream-hint')
        assert '解法' in page.locator('.dream-hint').inner_text()
        click('dream-hint')
        for w,h in [(1280,720),(960,540),(1440,900),(1280,720)]:
            page.set_viewport_size({'width':w,'height':h})
            run_checks()
        for action,code in line:
            index = (ord(code[0])-65)+(int(code[1:])-1)*7
            if page.evaluate('selection')!=action:
                if action.startswith('soul:') or action=='fusion':
                    click(f'[data-spirit="{action}"]')
                elif page.evaluate('k=>!!D.cards[k]',action):
                    j = page.evaluate('k=>state.hand.findIndex(c=>c.key===k)',action)
                    click(f'[data-card="{j}"]')
                else:
                    click(action)
            cell=f'[data-cell="{index}"]'
            assert 'legal' in page.locator(cell).get_attribute('class'), (i,action,code)
            snap=page.evaluate('JSON.stringify(state)')
            page.locator(cell).hover()
            assert page.evaluate('JSON.stringify(state)')==snap
            click(cell)
        assert page.evaluate('state.phase')=='solved',(i,errors)
        assert '本局着法' in page.locator('.inspect-panel').inner_text()
        assert page.evaluate("localStorage.getItem(SAVE)")==before
        if i<8:click('dream-next')
    click('dream-list')
    assert page.locator('.dream-list button').count()==9
    assert page.locator('.dream-list').inner_text().count('已破')==9
    click('[data-dream="4"]')
    click('menu')
    click('home')
    page.reload(wait_until='networkidle')
    click('continue')
    assert page.evaluate('JSON.stringify(state)')==journey
    assert page.evaluate('localStorage.getItem(SAVE)')==before

    # A victory opens the same instructor dialog at the reward and on the map.
    page.evaluate('''()=>{
      state=G.enter(G.newRun({school:"sword",seed:42}),"1-0-1");
      state.enemies.forEach(e=>e.hp=0);
      state.hand=[J.card(state,'guard')];
      commit(G.act(state,0,state.hero.x,state.hero.y).state);
    }''')
    click('roster')
    click('[data-fellow="squad"][data-key="knight"]')
    assert not page.evaluate("state.guild.squad.includes('knight')")
    click('[data-fellow="squad"][data-key="knight"]')
    click('close')
    click('tale')
    click('[data-fellow="master"][data-key="palm"]')
    click('[data-fellow="duel"][data-key="pending"]')
    click('close')
    click('skip-card')
    click('next')
    click('tale')
    assert '战书' in page.locator('.tale-sheet').inner_text()
    click('close')
    available=page.evaluate("J.available(state).find(n=>n.type==='battle').id")
    click(f'[data-node="{available}"]')
    click('enter')
    assert page.locator('.rival-tag').count()==1
    assert page.locator('[data-spirit="fusion"]').count()==1
    for w,h in [(1440,900),(1280,720),(960,540),(1280,720)]:
        page.set_viewport_size({'width':w,'height':h})
        run_checks()
    # Follow only the suggested legal cells in two different openings.
    for seed in [1,2]:
        page.mouse.move(2,2)
        page.evaluate("""seed=>{
          state=G.enter(G.newRun({seed}),'1-0-1');resetView();render();
        }""",seed)
        previous=page.evaluate('JSON.stringify(state)')
        if seed==2:
            assert '迁灯引馬' in page.locator('.first-move').inner_text()
            click('beaconMove')
            assert page.evaluate('JSON.stringify(state)')==previous
            click('[data-cell]:has(.lamp-step)')
        assert '唤馬' in page.locator('.first-move').inner_text()
        click('[data-spirit="soul:knight"]')
        click('[data-cell]:has(.strike-note)')
        energy=page.evaluate('state.energy')
        click('[data-cell].legal:has(.enemy)')
        assert page.evaluate('state.energy')==energy-1
        assert page.evaluate('G.guild.piece(state,"knight").acted')
        page.mouse.move(2,2)
        assert '馬击' in page.locator('.inspect-panel').inner_text()
    assert not errors,errors
    browser.close()
print('PASS 9 dream studies, undo, saves, recruitment, apprenticeship, rival and resizing')
