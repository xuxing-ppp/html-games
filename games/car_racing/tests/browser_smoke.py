"""Terrain driving regression. Run against a local server."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
OUTPUT=Path(os.environ.get('KART_TEST_OUTPUT','/tmp/kart-rush-test'));OUTPUT.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True,**({'executable_path':os.environ['KART_BROWSER_PATH']} if os.environ.get('KART_BROWSER_PATH') else {}),args=['--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1440,'height':900});page.add_init_script('window.requestAnimationFrame=()=>0');errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(os.environ.get('KART_TEST_URL','http://localhost:8000'),wait_until='networkidle')
    page.evaluate("localStorage.setItem('kart-club-v2',JSON.stringify({races:7,coins:123,records:{'8:time:0:false:0:normal:1':12.3,'arcade-v4:8:drift:0:0:hard:2':5250}}))")
    page.reload(wait_until='networkidle')
    page.evaluate("async()=>{window.g=await import(new URL('src/game.js',location.href).href);window.d=await import(new URL('src/world/driving.js',location.href).href);window.c=await import(new URL('src/world/course.js',location.href).href)}")
    assert '相位' not in page.locator('body').inner_text()
    page.keyboard.press('Enter')
    assert page.evaluate("g.state==='countdown'")
    page.evaluate('g.backToMenu()')
    for arrow,track in [('trackNext',1),('trackPrev',8)]:
        page.locator('#'+arrow).click()
        assert '回车发车' in page.inner_text('#quickKeys')
        page.keyboard.press('Enter')
        assert page.evaluate('[g.state,g.GAME.track]')==['countdown',track]
        page.evaluate('g.backToMenu()')
    page.locator('#setupOpen').click()
    page.locator('#setupClose').click()
    page.keyboard.press('Enter')
    assert page.evaluate("g.state==='countdown'")
    page.evaluate('g.backToMenu()')
    page.locator('#menuHelpBtn').click();assert page.locator('#drivingGuide').is_visible();page.keyboard.press('Escape');assert page.locator('#drivingGuide').is_hidden()
    # Escape restores the invoking button. Enter must activate it, never start a race behind it.
    assert '回车发车' not in page.inner_text('#quickKeys')
    page.keyboard.press('Enter');assert page.locator('#drivingGuide').is_visible()
    page.keyboard.press('Escape');assert page.evaluate("g.state==='menu'")
    page.locator('#setupOpen').click()
    page.locator('[data-event="drift"]').click()
    assert page.inner_text('#record')=='5250 分'
    page.locator('[data-event="time"]').click();assert page.locator('#record').inner_text()=='暂无纪录'
    # The opening right turn on the coast should teach both halves of the drift input.
    def drive(n):
        page.evaluate('n=>{for(let i=0;i<n;i++)g.updateSimulation(1/60);g.renderScene(1)}',n)
        return page.locator('#feedback1').inner_text()
    page.locator('#startBtn').click()
    # A saved pose 35% through the old beach shortcut, before the road height changed.
    page.evaluate("""async()=>{
        const {createGhost}=await import('./src/features/ghost.js');
        const THREE=await import('./lib/three.module.js');
        const scene=new THREE.Scene(),ghost=createGhost(scene,g.karts[0]);
        const course=g.world.course,branch=course.routes.shortcut;
        const frame=c.sampleRoute(branch,branch.length*.35);
        const old=[17936,1942,-5655,100,49,-23,993,18800];
        const main=c.sampleRoute(course.main,.33*course.length);
        const line=c.roadPoint(main,3.2).toArray().map(n=>Math.round(n*100))
          .concat(c.roadQuaternion(main).toArray().map(n=>Math.round(n*1000)),16500);
        const jump=line.slice();jump[1]+=220;
        const saved=JSON.stringify({time:30,poses:[old,line,jump,jump]});
        localStorage.setItem('ghost:legacy',saved);
        ghost.start('legacy',30,course);
        const car=scene.getObjectByName('个人最佳圈');
        ghost.step(0);
        if(car.position.distanceTo(c.roadPoint(frame,3.2))>.04||
           new THREE.Vector3(0,1,0).applyQuaternion(car.quaternion).dot(frame.up)<.9999)
          throw Error('legacy shortcut pose does not follow the new surface');
        ghost.step(.1);
        if(car.position.distanceTo(c.roadPoint(main,3.2))>.01)throw Error('main line changed');
        ghost.step(.2);
        if(Math.abs(car.position.y-jump[1]/100)>.001)throw Error('airborne main line changed');
        ghost.start('legacy',30,{...course,index:9});ghost.step(0);
        if(Math.abs(car.position.y-19.42)>.001||localStorage.getItem('ghost:legacy')!==saved)
          throw Error('unrelated track or original storage changed');
        localStorage.setItem('ghost:legacy',JSON.stringify({version:2,time:30,poses:[old,old]}));
        ghost.start('legacy',30,course);ghost.step(0);
        if(Math.abs(car.position.y-19.42)>.001)throw Error('versioned ghost was migrated');
        localStorage.removeItem('ghost:legacy');
    }""")
    assert '加速' in drive(210) and page.locator('#item1').is_hidden()
    page.keyboard.down('ShiftLeft');assert '提速' in drive(1);page.keyboard.up('ShiftLeft')
    page.keyboard.down('ArrowUp')
    assert '→ + Shift' in drive(40) and '右弯' in page.locator('#cue1').inner_text()
    page.keyboard.down('ShiftLeft');assert '同时按 →' in drive(2)
    page.keyboard.down('ArrowRight');assert '蓄力' in drive(7)
    assert '松 Shift 喷射' in drive(19)
    page.keyboard.up('ShiftLeft');drive(1);assert page.evaluate('g.karts[0].boostTimer>0')
    page.keyboard.up('ArrowRight');page.keyboard.up('ArrowUp')
    page.evaluate('''()=>{
        const cc=g.world.course, branch=cc.routes.shortcut, k=g.karts[0];
        d.resetDriver(k,cc,branch.entry-120,branch.side*3);
        k.speed=76;g.updateKart(k,0);g.renderScene(1);
    }''')
    assert '右侧捷径' in page.locator('#cue1').inner_text()
    page.evaluate('''()=>{
        const cc=g.world.course, branch=cc.routes.shortcut, k=g.karts[0];
        d.resetDriver(k,cc,branch.entry-1,branch.side*3);k.speed=76;
        for(let n=0;n<75;n++)g.updateSimulation(1/120);
        if(k.routeId!=='shortcut')throw Error('did not enter beach shortcut');
        g.renderScene(1);
    }''')
    page.screenshot(path=str(OUTPUT/'beach-shortcut.png'))
    page.keyboard.press('Escape');page.locator('#toMenuBtn').click()
    assert not page.locator('#toast.show').count() and '道具' not in page.locator('#quickKeys').inner_text()
    page.locator('[data-event="race"]').click();page.evaluate('g.renderScene(1)');page.screenshot(path=str(OUTPUT/'menu.png'))
    for i in range(12):
        page.locator(f'[data-track-jump="{i}"]').click();page.locator('#startBtn').click()
        page.evaluate('for(let n=0;n<220;n++)g.updateSimulation(1/60)')
        info=page.evaluate('''()=>{const course=g.world.course,k=g.karts[0];d.resetDriver(k,course,course.main.jumps[0].s-22);k.speed=48;g.updateKart(k,0);g.updateCamera(g.cam1,k,1);return {jumps:course.main.jumps.length,range:Math.max(...course.main.samples.map(f=>f.pos.y))-Math.min(...course.main.samples.map(f=>f.pos.y))}}''')
        assert info['range']>9 and info['jumps']>=2
        page.evaluate('g.renderScene(1)');page.screenshot(path=str(OUTPUT/f'track-{i:02d}.png'));page.evaluate('g.backToMenu()')
    print('PASS 12 courses render from driving camera',flush=True)
    page.locator('[data-track-jump="0"]').click();page.locator('#startBtn').click();page.evaluate('for(let n=0;n<220;n++)g.updateSimulation(1/60)')
    page.keyboard.down('ArrowUp');page.wait_for_timeout(200);page.evaluate('for(let n=0;n<60;n++)g.updateSimulation(1/60)');page.keyboard.up('ArrowUp');assert page.evaluate('g.karts[0].speed')>8
    page.keyboard.press('Escape');frozen=page.evaluate('g.raceTime');page.evaluate('g.updateSimulation(.2)');assert page.evaluate('g.raceTime')==frozen;page.locator('#resumeBtn').click()
    checks=page.evaluate('''()=>{
      const k=g.karts[0],course=g.world.course,j=course.main.jumps[0];d.resetDriver(k,course,j.s-1);k.speed=45;g.keys.ArrowUp=true;g.keys.ShiftRight=true;
      for(let n=0;n<20;n++)g.updateSimulation(1/120);
      const held=k.motion==='airborne'&&!k.trick;g.keys.ShiftRight=false;g.updateSimulation(1/120);g.keys.ShiftRight=true;g.updateSimulation(1/120);const fresh=k.trick;g.keys.ShiftRight=false;
      for(let n=0;n<200;n++)g.updateSimulation(1/120);
      g.keys.ArrowUp=false;return {held,fresh,landed:k.landingCount===1,scored:k.driftScore>=180};
    }''');assert all(checks.values()),checks
    print('PASS keyboard driving, pause, actual takeoff and trick landing',flush=True)
    layers=page.evaluate('''()=>{
      const a=g.karts[0],b=g.karts[1];b.mesh.visible=true;a.routeId=b.routeId='main';a.motion=b.motion='grounded';a.pos.set(0,10,0);b.pos.set(0,40,0);a.speed=30;b.speed=50;
      g.kartKartCollisions();const cars=a.speed===30&&b.speed===50;
      const box=g.itemBoxes[0];a.item=null;a.pos.copy(box.basePos);a.pos.y+=20;g.updateItems(.01);const item=a.item===null;
      return {cars,item};
    }''');assert all(layers.values()),layers
    frames=page.evaluate('''()=>{
      const results=[];g.GAME.event='time';
      for(const hz of [30,60,144]){g.startGame();for(let n=0;n<240;n++)g.updateSimulation(1/60);
        const k=g.karts[0];d.resetDriver(k,g.world.course,g.world.course.main.jumps[0].s-20);k.speed=45;g.keys.ArrowUp=true;
        for(let n=0;n<hz*2;n++)g.updateSimulation(1/hz);
        results.push({s:k.roadS,speed:k.speed,y:k.pos.y,landing:k.landingCount});g.keys.ArrowUp=false;g.backToMenu();
      }return results;
    }''');assert all(abs(r[key]-frames[0][key])<1e-6 for r in frames for key in r),frames
    print('PASS height-separated interactions and 30/60/144Hz determinism',flush=True)

    page.evaluate('g.backToMenu()');page.locator('[data-event="time"]').click();page.locator('#startBtn').click();page.evaluate('for(let n=0;n<220;n++)g.updateSimulation(1/60)')
    result=page.evaluate('''()=>{const k=g.karts[0];k.isPlayer=false;k.isAI=true;g.karts[7].isPlayer=true;
      for(let i=0;i<120*240&&!k.finished;i++)g.updateSimulation(1/120);
      k.isPlayer=true;k.isAI=false;g.karts[7].isPlayer=false;g.updateSimulation(1/60);return {finished:k.finished,state:g.state,lap:k.lap};}''')
    assert result['finished'] and result['state']=='finished',result
    profile=page.evaluate("JSON.parse(localStorage.getItem('kart-club-v2'))");assert profile['races']==8 and profile['coins']>=123
    assert profile['records']['8:time:0:false:0:normal:1']==12.3
    assert any(key.startswith('arcade-v4:') for key in profile['records'])
    page.evaluate('g.renderScene(1)');page.screenshot(path=str(OUTPUT/'results.png'));print('PASS full lap, finish and save compatibility',flush=True)
    page.locator('#resultsMenuBtn').click();page.locator('[data-event="drift"]').click();page.locator('[data-mode="2p"]').click();page.locator('#startBtn').click();page.evaluate('for(let n=0;n<220;n++)g.updateSimulation(1/60)')
    page.evaluate('''()=>{for(const k of g.karts.slice(0,2)){d.resetDriver(k,g.world.course,g.world.course.main.jumps[0].s-1);k.speed=45;}g.keys.ArrowUp=true;g.keys.KeyW=true;for(let n=0;n<20;n++)g.updateSimulation(1/120);}''')
    page.keyboard.down('ShiftLeft');page.evaluate('g.updateSimulation(1/60)');page.keyboard.up('ShiftLeft');assert page.evaluate('g.karts[1].trick&&!g.karts[0].trick')
    page.evaluate('g.keys.ArrowUp=false;g.keys.KeyW=false');page.evaluate('g.renderScene(1)');page.screenshot(path=str(OUTPUT/'split.png'))
    page.evaluate('for(let n=0;n<5500;n++)g.updateSimulation(1/60)');assert page.evaluate('g.state')=='finished'
    assert 'P2' in page.locator('#resultExtra').inner_text();print('PASS independent split-screen tricks and 90-second challenge',flush=True)
    page.locator('#resultsMenuBtn').click()
    page.locator('[data-track-jump="8"]').click()
    page.locator('[data-mode="1p"]').click()
    page.locator('[data-event="time"]').click()
    page.locator('#startBtn').click()
    page.keyboard.down('ArrowUp')
    result=page.evaluate('''()=>{
        for(let i=0;i<2400 && g.state!=='finished';i++)g.updateSimulation(1/60);
        const k=g.karts[0];
        return [k.finished,k.rescues,k.lap,!!localStorage.getItem('ghost:'+g.club.recordKey())];
    }''')
    page.keyboard.up('ArrowUp')
    assert result==[True,0,1,True],result
    assert page.evaluate("JSON.parse(localStorage.getItem('ghost:'+g.club.recordKey())).version") == 2
    assert page.locator('#lapTime').is_visible() and page.locator('#resultTable').is_hidden()
    assert '挑战影子车' in page.inner_text('#againBtn')
    page.locator('#againBtn').click()
    page.evaluate('for(let n=0;n<265;n++)g.updateSimulation(1/60);g.renderScene(1)')
    assert page.evaluate("g.scene.getObjectByName('个人最佳圈').visible && g.karts[0].lap===0")
    assert '落后' in page.locator('#gold1').inner_text()
    page.screenshot(path=str(OUTPUT/'ghost.png'))
    print('PASS normal player finishes the coast with throttle, saved ghost runs on restart',flush=True)
    page.evaluate('g.backToMenu()')
    page.locator('[data-event="race"]').click()
    page.locator('[data-mode="2p"]').click()
    page.locator('#startBtn').click()
    draft=page.evaluate('''()=>{
        for(let n=0;n<210;n++)g.updateSimulation(1/60);
        const [a,b]=g.karts;
        for(const k of g.karts.slice(2))k.mesh.visible=false;
        for(const [k,s] of [[a,50],[b,69]]){
            d.resetDriver(k,g.world.course,s,0);
            k.speed=45;k.boostTimer=0;k.draft=0;k.draftCooldown=0;
        }
        g.keys.KeyW=g.keys.ArrowUp=true;
        for(let n=0;n<96;n++)g.updateSimulation(1/120);
        return [a.draftCooldown>0,a.boostTimer>0];
    }''')
    assert all(draft),draft
    print('PASS slipstream rewards following a rival',flush=True)
    assert not errors,errors;browser.close()
