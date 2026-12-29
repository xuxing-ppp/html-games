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
            # The main menu contains a live demonstration of the actual battle engine.
            page.wait_for_function('!!globalThis.ArenaApp')
            page.wait_for_timeout(500)
        elif game == 'car_racing':
            page.locator('#startBtn').click()
            page.keyboard.down('ArrowUp')
            page.evaluate("async()=>{window.racer=await import('./src/game.js')}")
            page.wait_for_function('racer.raceTime >= 2.3')
            page.keyboard.up('ArrowUp')
        elif game == 'function_missel':
            page.locator('#campaign').click()
            page.locator('#handles input').first.fill('7')
            page.wait_for_timeout(250)
        elif game == 'game_of_life':
            page.locator('#garden-start').wait_for()
        elif game == 'neon_survivor_mobile':
            # The title shows the actual game identity without altering a saved run.
            pass
        elif game == 'war_simulator':
            page.locator('#modeExperiment').click()
            page.locator('#scenario').select_option('legion')
            page.locator('#btnEnter').click()
            page.locator('#btnStart').click()
            page.locator('#btnTrack').click()
            page.wait_for_function('W.Lab.time >= 5.9')
        image = Path(temporary) / (game + '.png')
        page.screenshot(path=str(image))
        subprocess.run(['cwebp','-quiet','-q','78',str(image),'-o',str(ROOT/'hall'/'previews'/(game+'.webp'))],check=True)
        print('Captured', game, flush=True)
    browser.close()
