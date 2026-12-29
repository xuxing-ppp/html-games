"""Tournament menus, capacity limits, bracket progression, persistence and viewport checks."""
import os,tempfile,threading
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[3]
OUT=Path(os.environ.get('BALL_ARENA_TEST_OUTPUT',str(Path(tempfile.gettempdir())/'ball-arena-tournament-checks')));OUT.mkdir(parents=True,exist_ok=True)
SIZES=[(1920,1080),(1440,900),(1280,720),(960,540),(844,390),(390,844)]
class Server(ThreadingHTTPServer):request_queue_size=128
class Handler(SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw):super().__init__(*a,directory=str(ROOT),**kw)
 def do_GET(self):
  if self.path.startswith('/Games/'):self.path=self.path[len('/Games'):]
  super().do_GET()
 def log_message(self,*a):pass
server=Server(('127.0.0.1',0),Handler);threading.Thread(target=server.serve_forever,daemon=True).start();BASE=f'http://127.0.0.1:{server.server_port}'
def fit(page,selectors):
 problems=page.evaluate('''selectors=>{const errors=[];if(document.documentElement.scrollWidth>innerWidth+1||document.documentElement.scrollHeight>innerHeight+1)errors.push('page overflow');for(const selector of selectors){for(const e of document.querySelectorAll(selector)){if(!e.checkVisibility())continue;const r=e.getBoundingClientRect();if(r.width<5||r.height<5||r.left<-.5||r.top<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5)errors.push([selector,{x:r.x,y:r.y,w:r.width,h:r.height}]);if(e.tagName==='BUTTON'&&!e.disabled){const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);if(hit&&!e.contains(hit))errors.push('covered '+selector);}}}return errors;}''',selectors)
 assert not problems,(page.viewport_size,problems)
def snap(page,name):page.screenshot(path=str(OUT/(name+'.png')))
def settle(page,side=0):page.evaluate('(side)=>{const e=ArenaApp.engine;e.endBattle(side===null?null:e.game.teams[side],side===null?null:e.game.teams[1-side]);ArenaApp.advanceSteps(0)}',side)
def played(page):return page.evaluate('ArenaTournament.tournamentProgress(ArenaTournamentUI.run.bracket).playedCount')
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(headless=True)
  for prefix in ['/', '/Games/']:
   context=browser.new_context(viewport={'width':1440,'height':900},reduced_motion='reduce');page=context.new_page();errors=[];missing=[]
   page.on('pageerror',lambda e:errors.append(str(e)));page.on('response',lambda r:missing.append(r.url) if r.status>=400 else None)
   page.goto(BASE+prefix+'games/ball_arena/',wait_until='networkidle');assert page.locator('#home').is_visible();assert page.locator('#version').inner_text()=='v'+page.evaluate('GAME_VERSION');assert page.locator('.hall-link').count()==0
   for w,h in SIZES:
    page.set_viewport_size({'width':w,'height':h});fit(page,['#home-duel','.home-arena','.home-ticket','#home-play','#home-studio','#home-club','#home-free','#home-tournament','#version','#help','#sound']);assert page.evaluate("(()=>{const e=document.querySelector('.home-arena');return Math.abs(e.clientWidth-e.clientHeight)<2})()");snap(page,f'home-{prefix.strip("/") or "root"}-{w}x{h}')
   # Start the featured duel, restore the exact paused session, then keep its winner.
   page.set_viewport_size({'width':844,'height':390})
   before=page.evaluate('JSON.stringify(ArenaApp.state)')
   pair=page.evaluate("Object.values(document.querySelector('#home-arena').dataset)")
   assert page.locator('#home-demo-label small').count()==2
   if prefix!='/':
    page.click('#home-shuffle')
    previous=pair
    pair=page.evaluate("Object.values(document.querySelector('#home-arena').dataset)")
    assert sorted(previous)!=sorted(pair)
   page.click('#home-duel');page.click('#pause')
   # Match the starters only. Some fighters add summons to game.balls at spawn.
   assert page.evaluate('ArenaApp.engine.game.teams.map(team=>team.balls[0].id)')==pair
   seed=page.evaluate('ArenaApp.seed')
   page.click('#home-back');snap(page,'duel-pause')
   assert page.locator('#home-continue-free').is_visible()
   page.click('#home-continue-free');page.click('#pause')
   assert page.evaluate('ArenaApp.seed')==seed
   settle(page,1)
   for w,h in [(844,390),(390,844)]:
    page.set_viewport_size({'width':w,'height':h});fit(page,['#defend','#edit-result','#reverse-result','#rematch']);snap(page,'duel-end-'+str(w))
   opponent=page.inner_text('#defend')
   page.click('#replay-result');page.click('#pause');settle(page,1)
   assert page.is_visible('#defend') and page.inner_text('#defend')==opponent
   assert page.evaluate('ArenaApp.series.scores')==[0,1]
   page.click('#challenge-champion')
   page.wait_for_function("ArenaStudio.trial?.sim.session.steps>3")
   assert page.input_value('#forge-opponent')==pair[1]
   page.click('#home-back')
   assert page.is_visible('#result') and page.evaluate('ArenaApp.seed')==seed
   assert page.evaluate('ArenaApp.settled && ArenaApp.session !== null') and page.inner_text('#defend')==opponent
   page.click('#defend');page.click('#pause')
   newpair=page.evaluate('ArenaApp.engine.game.teams.map(team=>team.balls[0].id)')
   assert newpair[1]==pair[1] and newpair[0] not in pair
   page.click('#back')
   assert page.evaluate('JSON.stringify(ArenaApp.state)')==before
   page.click('#home-back')
   if prefix=='/':
    # Play to the actual finish as well. Resizing should preserve the selected pair.
    pair=page.evaluate("Object.values(document.querySelector('#home-arena').dataset)")
    for i in range(17):
     page.set_viewport_size({'width':390+66*i,'height':844-28*i})
     fit(page,['#home-duel','.home-arena','#home-demo-label','#home-play','#home-shuffle','#home-free','#home-studio','#home-club','#home-tournament'])
    assert page.evaluate("Object.values(document.querySelector('#home-arena').dataset)")==pair
    page.click('#home-play')
    page.evaluate('ArenaApp.advanceSteps(14400)')
    assert page.is_visible('#result') and page.inner_text('#result-subtitle')
    report=page.inner_text('#result')
    page.click('#replay-result');page.evaluate('ArenaApp.advanceSteps(14400)')
    page.keyboard.press('Escape');page.click('#battle-note')
    assert page.inner_text('#result')==report and page.evaluate('ArenaApp.series.history.length')==1
    for w,h in SIZES:
     page.set_viewport_size({'width':w,'height':h})
     fit(page,['#result-subtitle','#defend','#challenge-champion','#edit-result','#reverse-result','#rematch'])
     snap(page,f'featured-end-{w}')
    page.click('#edit-result');page.click('#home-back')
   page.click('#home-tournament');assert page.locator('[data-tournament-size]').count()==6
   assert page.is_checked('#tournament-filter-elite') and '197 球' in page.inner_text('#tournament-capacity')
   assert '只占 1 个名额' in page.inner_text('#tournament-rule')
   page.click('[data-tournament-size="16"]');assert not page.is_checked('#tournament-filter-elite')
   page.click('[data-tournament-size="128"]');assert page.is_checked('#tournament-filter-elite')
   assert page.locator('#random-setting').is_hidden();page.select_option('#physics','bounce');assert page.evaluate('ArenaApp.state.physics')=='bounce'
   page.click('[data-tournament-size="64"]');page.click('[data-team-size="3"]');assert page.locator('[data-tournament-size="64"]').is_enabled();assert page.locator('[data-tournament-size="128"]').is_disabled();assert page.locator('#tournament-play').is_enabled();assert '67 队' in page.locator('#tournament-capacity').inner_text()
   page.check('#tournament-filter-elite');assert '65 队' in page.locator('#tournament-capacity').inner_text();page.uncheck('#tournament-filter-elite')
   page.click('[data-team-size="2"]');assert page.locator('[data-tournament-size="64"]').is_enabled();assert page.locator('[data-tournament-size="128"]').is_disabled()
   page.click('[data-team-size="1"]');page.click('[data-tournament-size="128"]')
   assert not page.is_checked('#tournament-filter-elite') and '200 球' in page.inner_text('#tournament-capacity')
   page.click('#map-settings');page.select_option('#map-preset','custom');page.fill('#map-width','340');page.fill('#map-height','180');page.click('#map-dialog [data-close]')
   for w,h in SIZES:
    page.set_viewport_size({'width':w,'height':h});page.wait_for_timeout(70);fit(page,['#home-back','#tournament-teams button','#tournament-sizes button','#tournament-play','#tournament-filter-elite']);snap(page,f'setup-{prefix.strip("/") or "root"}-{w}x{h}')
   page.click('#tournament-play');assert page.evaluate('ArenaTournamentUI.run.bracket.size')==128;assert page.locator('#physics').is_disabled();assert page.locator('#seed').is_disabled();assert page.locator('#settings-lock').is_visible();assert page.locator('[data-tournament-match]').count()==64
   page.click('#map-settings');assert page.locator('#map-width').is_disabled();assert page.locator('#map-dimensions').inner_text()=='340 × 180';page.click('#map-dialog [data-close]')
   for w,h in SIZES:
    page.set_viewport_size({'width':w,'height':h});page.wait_for_timeout(70);fit(page,['#home-back','#tournament-heading','#tournament-rounds','#tournament-matches','#tournament-play']);before=page.locator('.tournament-heading').bounding_box();page.locator('#tournament-matches').evaluate('(e)=>e.scrollTop=e.scrollHeight');assert page.locator('.tournament-heading').bounding_box()==before;snap(page,f'bracket128-{prefix.strip("/") or "root"}-{w}x{h}')
   page.set_viewport_size({'width':1440,'height':900});page.click('#tournament-play');page.click('#pause');page.evaluate('ArenaApp.advanceSteps(30)');firstseed=page.evaluate('ArenaApp.seed');steps=page.evaluate('ArenaApp.session.steps')
   assert page.evaluate('[ArenaApp.engine.arena.width,ArenaApp.engine.arena.height]')==[340,180]
   page.click('#back');assert page.locator('#tournament').is_visible();assert page.locator('#tournament-play').inner_text()=='继续当前比赛 ↗';page.wait_for_timeout(80);assert page.evaluate('ArenaApp.session.steps')==steps
   page.click('#home-back');assert page.locator('#home-continue-tournament').is_visible()
   page.click('#home-free');page.click('#home-back');page.click('#home-continue-tournament')
   assert page.inner_text('#tournament-play')=='继续当前比赛 ↗'
   assert page.evaluate('ArenaApp.paused && ArenaApp.session.steps')==steps
   page.click('#tournament-play');page.click('#pause')
   assert page.evaluate('ArenaApp.seed')==firstseed and page.evaluate('ArenaApp.session.steps')>=steps
   page.reload(wait_until='networkidle');page.click('#home-continue-tournament');page.click('#tournament-play');page.click('#pause');assert page.evaluate('ArenaApp.seed')==firstseed;assert page.evaluate('ArenaApp.session.steps')<30
   assert page.evaluate('[ArenaApp.engine.arena.width,ArenaApp.engine.arena.height]')==[340,180]
   settle(page);assert played(page)==1;page.click('#edit-result');page.click('[data-tournament-match="r0-m0"]');page.click('#tournament-detail-watch');page.click('#pause');settle(page);assert played(page)==1;page.click('#edit-result')
   # A replay is a transient session: leaving it must not block the next official match.
   assert page.evaluate('ArenaApp.session===null');assert page.evaluate('ArenaApp.context===null');assert page.evaluate('ArenaApp.replaying===false');assert page.locator('#tournament-play').inner_text()=='开始下一场 ↗'
   page.click('#tournament-play');page.click('#pause');assert page.evaluate('ArenaApp.replaying===false');page.click('#back');assert page.locator('#tournament-play').inner_text()=='继续当前比赛 ↗'
   # Reset is explicitly confirmed and cancel preserves results.
   page.click('#tournament-reset');page.click('#tournament-reset-dialog [data-close]');assert played(page)==1;page.click('#tournament-reset');page.click('#tournament-reset-confirm');assert page.locator('#tournament-setup').is_visible()
   page.click('[data-team-size="3"]');page.click('[data-tournament-size="4"]');page.click('#tournament-play');assert page.evaluate('ArenaTournamentUI.run.bracket.teamSize')==3
   page.click('#tournament-play');page.click('#pause');firstseed=page.evaluate('ArenaApp.seed');settle(page,None);assert played(page)==0;assert page.locator('#next-round').inner_text()=='平局重赛'
   page.click('#replay-result');page.click('#pause');settle(page,None);assert played(page)==0;page.click('#edit-result');assert page.evaluate('ArenaApp.session===null');assert page.locator('#tournament-play').inner_text()=='开始下一场 ↗';page.click('#tournament-play');page.click('#pause');assert page.evaluate('ArenaApp.seed')!=firstseed;settle(page,0);assert played(page)==1
   # Replay from the result dialog also ends on exit and leaves the next match available.
   page.click('#replay-result');page.click('#pause');settle(page,0);assert played(page)==1;assert page.evaluate('ArenaApp.replaying===true');page.click('#edit-result')
   assert page.evaluate('ArenaApp.session===null');assert page.evaluate('ArenaApp.replaying===false');assert page.locator('#tournament-play').inner_text()=='开始下一场 ↗'
   page.click('#tournament-play');page.click('#pause');assert page.evaluate('ArenaApp.replaying===false');settle(page,0);assert played(page)==2
   for n in [3]:
    # Pause in the same turn as starting so combat cannot damage entrants before the reset assertion.
    page.evaluate("document.querySelector('#next-round').click();ArenaApp.pause(true)");assert page.evaluate('ArenaApp.engine.game.balls.every(b=>b.hp===b.maxHp)');settle(page,0);assert played(page)==n
   assert '夺冠' in page.locator('#result-title').inner_text();page.click('#next-round');assert page.locator('#tournament-champion').is_visible()
   for w,h in SIZES:
    page.set_viewport_size({'width':w,'height':h});page.wait_for_timeout(70);fit(page,['#tournament-champion','#tournament-rounds','#tournament-matches','#tournament-play']);snap(page,f'champion-{prefix.strip("/") or "root"}-{w}x{h}')
   page.reload(wait_until='networkidle');assert page.locator('#home-continue-tournament').inner_text()=='查看锦标赛结果';page.click('#home-continue-tournament');assert played(page)==3;assert page.locator('#tournament-champion').is_visible()
   # Wheel tournament: six slots, current combatant HUD, complete skills and persistence.
   page.click('#tournament-reset');page.click('#tournament-reset-confirm')
   page.click('[data-battle-mode="wheel"]');assert page.locator('#retain-dead-skills').is_checked();page.uncheck('#retain-dead-skills');page.click('[data-team-size="6"]');page.check('#tournament-filter-elite');page.click('[data-tournament-size="4"]')
   for w,h in SIZES:
    page.set_viewport_size({'width':w,'height':h});page.wait_for_timeout(70);fit(page,['#wheel-setting','#tournament-modes button','#tournament-teams button','#tournament-sizes button','#tournament-play']);snap(page,f'wheel-setup-{prefix.strip("/") or "root"}-{w}x{h}')
   page.click('#tournament-play');page.evaluate("document.querySelector('#tournament-play').click();ArenaApp.pause(true)")
   assert page.evaluate('ArenaApp.engine.game.config.mode')=='wheel';assert page.locator('#timer').inner_text().endswith('/ 10:00')
   assert page.locator('#score-left .hp-data').inner_text().endswith('HP');assert '人存活' not in page.locator('#score-left').inner_text()
   first=page.evaluate('ArenaApp.engine.game.competitiveMode.activeFor("left").name')
   page.evaluate("window.skillButton=document.querySelector('#skills');ArenaApp.advanceSteps(1);ArenaApp.pause(true)")
   assert page.evaluate("window.skillButton===document.querySelector('#skills')")
   page.click('[data-team-roster="0"]');assert page.locator('#lineup-detail-body .skills-row').count()==1;assert page.locator('#lineup-detail-body .skills-desc').inner_text();page.click('#lineup-detail [data-close]')
   page.evaluate("const c=ArenaApp.engine.game.competitiveMode;c.activeFor('left').hp=0;c.advanceTeam('left');ArenaApp.pause(true)")
   assert first not in page.locator('#score-left .names').inner_text()
   for w,h in SIZES:
    page.set_viewport_size({'width':w,'height':h});page.wait_for_timeout(70);fit(page,['#skills','#scoreboard','#pause','#arena-wrap']);snap(page,f'wheel-battle-{prefix.strip("/") or "root"}-{w}x{h}')
    page.click('#skills');assert page.locator('#skills-body .skills-row').count()==12;assert page.locator('#skills-body .current-active').count()==2;fit(page,['#skills-dialog']);snap(page,f'wheel-skills-{prefix.strip("/") or "root"}-{w}x{h}');page.click('#skills-dialog [data-close]');assert page.evaluate('ArenaApp.paused')
   page.evaluate("const e=ArenaApp.engine;for(const b of e.game.teams[0].balls)b.hp=0;e.game.competitiveMode.advanceTeam('left');ArenaApp.pause(true)")
   assert '无上场角色' in page.locator('#score-left').inner_text();assert '0 / 0 HP' in page.locator('#score-left').inner_text()
   page.click('[data-team-roster="0"]');assert page.locator('#lineup-detail-body').inner_text()=='无上场角色';page.click('#lineup-detail [data-close]')
   page.reload(wait_until='networkidle');page.click('#home-continue-tournament');page.evaluate("document.querySelector('#tournament-play').click();ArenaApp.pause(true)")
   assert page.evaluate('ArenaApp.engine.game.config.mode')=='wheel'
   settle(page,0);assert played(page)==1;page.click('#replay-result');page.click('#pause');settle(page,0);assert played(page)==1;page.click('#edit-result')
   # Existing free play and main-menu resume remain usable after a tournament.
   page.click('#home-back');page.click('#home-free');assert page.locator('#selection').is_visible();page.click('#start');page.click('#pause');steps=page.evaluate('ArenaApp.session.steps');page.click('#home-back');assert page.locator('#home-continue-free').is_visible();page.click('#home-continue-free');page.click('#pause');assert page.evaluate('ArenaApp.session.steps')>=steps
   assert not errors,errors;assert not missing,missing;context.close();print('PASS tournament:',prefix,flush=True)
  # Denied storage works with direct-file touch interaction.
  context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True);context.add_init_script("Storage.prototype.getItem=function(){throw Error('denied')};Storage.prototype.setItem=function(){throw Error('denied')};Storage.prototype.removeItem=function(){throw Error('denied')}");page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto((ROOT/'games/ball_arena/index.html').as_uri(),wait_until='networkidle');page.click('#home-tournament');page.click('[data-tournament-size="4"]');page.click('#tournament-play');page.click('#tournament-play');page.click('#pause');settle(page,0);assert played(page)==1;assert not errors,errors;context.close()
  # Ordinary browser Back returns directly to the hall; in-game menus add no history entries.
  context=browser.new_context();page=context.new_page();page.goto(BASE+'/',wait_until='networkidle');page.goto(BASE+'/games/ball_arena/',wait_until='networkidle');page.click('#home-tournament');page.click('#home-back');page.click('#home-free');page.go_back(wait_until='networkidle');assert page.url==BASE+'/';context.close();browser.close();print('PASS menu, 4–128 brackets, weighted teams, capacity, draw retry, replay, champion, persistence, browser Back and touch; screenshots:',OUT)
finally:server.shutdown();server.server_close()
