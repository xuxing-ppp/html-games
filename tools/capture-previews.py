"""Capture actual game screens. Requires Playwright, Chromium and cwebp, not game dependencies.
Run the root server first; PLAYWRIGHT_BROWSERS_PATH can select an existing browser cache.
"""
import argparse
import os
import subprocess
import tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BASE = os.environ.get('GAMES_TEST_URL', 'http://127.0.0.1:8000/').rstrip('/') + '/'
GAMES = ['car_racing', 'function_missel', 'game_of_life', 'ming_magistrate',
         'neon_survivor_mobile', 'war_simulator', 'xiangqi_beyond_the_river', 'ball_arena']
parser=argparse.ArgumentParser(description='Capture all games, or only the selected games.')
parser.add_argument('--games', nargs='+', choices=GAMES, default=GAMES)
args=parser.parse_args()
with sync_playwright() as p, tempfile.TemporaryDirectory(prefix='game-previews-') as temporary:
    browser = p.chromium.launch(headless=True, args=['--enable-webgl','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width':1120,'height':700}, reduced_motion='reduce', device_scale_factor=1)
    for game in args.games:
        page.goto(BASE + 'games/' + game + '/index.html', wait_until='networkidle')
        page.wait_for_timeout(400)
        if game == 'ball_arena':
            page.locator('#home-studio').click()
            page.locator('#forge-stage').wait_for()
            page.wait_for_timeout(500)
        elif game == 'car_racing':
            page.locator('#startBtn').click()
            page.keyboard.down('ArrowUp')
            page.evaluate("async()=>{window.racer=await import('./src/game.js')}")
            page.wait_for_function('racer.raceTime >= 2.95')
            page.keyboard.up('ArrowUp')
        elif game == 'function_missel':
            page.locator('#levels').click()
            page.locator('#expedition').click()
            page.locator('#routes button').last.click()
            page.locator('#timing').fill('25')
            page.wait_for_timeout(350)
        elif game == 'game_of_life':
            page.locator('#title-start').wait_for()
            page.wait_for_timeout(400)
        elif game == 'ming_magistrate':
            page.locator('#town-start').click()
            page.locator('.town-map').wait_for()
            page.wait_for_timeout(450)
        elif game == 'neon_survivor_mobile':
            page.locator('[data-lang="zh-CN"]').click()
            for selector in ['[data-act=start]', '[data-stage=rail]', '[data-act=toChar]', '[data-char=spark]',
                             '[data-act=toWeapon]', '[data-weapon=tether]', '[data-act=beginRun]']:
                page.locator(selector).click()
            page.mouse.move(12, 12)
            page.wait_for_function('SV.Game.state.rail && !SV.Game.state.rail.fired', timeout=40000)
            page.keyboard.down('w')
            page.wait_for_timeout(510)
            page.keyboard.up('w')
        elif game == 'xiangqi_beyond_the_river':
            page.locator('[data-action="dream"]').click()
            page.locator('[data-action="dream-list"]').click()
            page.locator('[data-dream="8"]').click()
            page.locator('[data-spirit="soul:knight"]').click()
            page.mouse.move(12, 12)
            page.wait_for_timeout(350)
        elif game == 'war_simulator':
            page.locator('#modeSiege').click()
            page.locator('#siegeRole').select_option('dawn')
            page.locator('#btnEnter').click()
            page.locator('#pilotHud').wait_for()
            page.keyboard.down('d')
            page.wait_for_function('W.Lab.time >= 2')
            page.keyboard.up('d')
            page.keyboard.down('j')
            page.wait_for_function('W.Lab.time >= 2.35')
            page.keyboard.press('e')
            page.wait_for_function('W.Lab.time >= 2.51')
            page.keyboard.up('j')
        image = Path(temporary) / (game + '.png')
        page.screenshot(path=str(image))
        subprocess.run(['cwebp','-quiet','-q','78',str(image),'-o',str(ROOT/'hall'/'previews'/(game+'.webp'))],check=True)
        print('Captured', game, flush=True)
    browser.close()
