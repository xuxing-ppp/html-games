function cockpit(i) {
  return `<div class="cockpit" id="driver${i}">
    <div id="p${i}panel" class="standing">
      <span class="pilot">P${i}</span> <span id="lap${i}"></span>
      <strong id="pos${i}"></strong>
      <time id="time${i}"></time><span id="gold${i}"></span>
    </div>
    <div class="routeCue" id="cue${i}"></div>
    <div class="speedometer">
      <div class="dial"><b id="speedP${i}">0</b> <span><i id="gear${i}"></i>KM/H</span></div>
      <div class="driver-feedback" id="feedback${i}"></div>
      <div class="gauge"><div id="boost${i}"></div></div>
    </div>
    <div class="pickup" id="item${i}"></div>
  </div>`;
}

export function mountLayout() {
  document.body.innerHTML = `
<div id="game"></div>
<div id="splitter"></div>

<!-- HUD -->
<div id="hud" class="hidden">
  ${cockpit(1)}${cockpit(2)}
  <div id="minimapWrap"><canvas id="minimap" width="240" height="186"></canvas></div>
</div>

<div id="countdown" class="hidden"><div class="num" id="cdNum">3</div></div>

<!-- Pause button (HUD) -->
<button id="pauseBtn" class="hidden" title="暂停 (Esc)" aria-label="暂停比赛"><span class="bars"><span></span><span></span></span></button>

<!-- Menu -->
<div id="menu" class="overlay quick-grid" data-page="track">
  <header class="club-header"><span class="game-version" data-game-version="car_racing">v${globalThis.GAME_VERSION}</span><div class="menu-tools"><button id="garageOpen" class="utility" aria-expanded="false">车库</button><button id="menuHelpBtn" class="utility">驾驶手册</button><button id="menuSettingsBtn" class="utility">设置</button></div></header>
  <main class="lobby">
    <section class="hero-copy"><h1>街机<em>赛车</em></h1><div class="preview-label"><strong id="previewName">蔚蓝海岸</strong><small id="trackInfo"></small></div><div id="garagePreview" class="garage-preview" role="slider" tabindex="0" aria-label="旋转赛车预览" aria-valuemin="0" aria-valuemax="360" aria-valuenow="52"><span>↔ 拖动看车</span></div></section>
    <section class="race-config" aria-label="赛前准备">
      <section id="showroom" aria-label="我的车库" hidden>
        <div class="shop-heading"><b id="shopWallet"></b><button id="garageClose">返回备赛 ×</button></div>
        <div class="model-names" id="modelNames"></div>
        <div class="model-head"><strong id="modelName"></strong><span id="modelType"></span></div>
        <div id="modelStats"></div><p id="modelNote"></p>
        <button id="buyModel"></button>
        <div class="shop-heading"><b>通用改装件</b><small>选装一件</small></div>
        <div id="partNames"></div><p id="partNote"></p>
        <button id="buyPart"></button>
      </section>
      <nav class="setup-tabs" aria-label="配置分类"><button data-page="track" class="on" aria-pressed="true">赛道</button><button data-page="car" aria-pressed="false">座驾</button><button data-page="rules" aria-pressed="false">规则</button><button id="setupClose" aria-label="收起比赛选项">×</button></nav>
      <div class="config-pages" id="racePages">
        <section class="config-page" data-config="track"><div id="cupSelection" hidden>
          <div id="cupList"></div><div id="itinerary"></div><div id="cupProgress"></div>
        </div><div class="section-label"><span id="raceKind">选择赛道</span><span id="trackGoal"></span><button id="resumeCup" hidden></button></div><div class="track-selector"><button id="trackPrev" class="track-arrow" aria-label="上一条赛道">←</button><div id="trackGrid" class="track-grid"></div><button id="trackNext" class="track-arrow" aria-label="下一条赛道">→</button></div><div class="track-pagination" id="trackPagination" aria-label="赛道编号"></div></section>
        <section class="config-page" data-config="car" hidden><div class="section-label">选择调校<button id="tuneModel"></button></div><div id="garage" class="garage"></div><div class="setup-bottom"><div id="paintPicker"></div><span id="carInfo"></span></div></section>
        <section class="config-page" data-config="rules" hidden><div class="section-label" id="ruleTitle"></div><p class="driving-summary" id="ruleSummary"></p><button id="weatherBtn" class="utility">天气：晴朗 ↻</button></section>
      </div>
      <button id="setupOpen" aria-expanded="false" aria-controls="racePages">比赛模式、双人和座驾 <span>❯</span></button>
      <div class="event-grid" aria-label="比赛模式"><button class="event on" data-event="race"><b>竞速</b></button><button class="event" data-event="cup"><b>巡回杯</b></button><button class="event" data-event="time"><b>计时</b></button><button class="event" data-event="drift"><b>技巧</b></button></div>
      <div class="players-row"><span>上场人数</span><div class="seg"><button class="segbtn on" data-mode="1p">单人</button><button class="segbtn" data-mode="2p">双人</button></div></div>
    </section>
  </main>
  <footer class="launch-row"><div class="quick-keys" id="quickKeys"></div><div><small id="recordLabel">个人最佳</small><strong id="record">暂无纪录</strong></div><button class="btn" id="startBtn"><b id="launchLabel">开始比赛</b> <span>❯❯</span></button></footer>
</div>

<!-- Pause -->
<div id="pause" class="overlay small hidden">
  <div class="card">
    <h1 style="font-size:38px"><span>进站休息</span></h1>
    <div class="sub">Esc 继续比赛</div>
    <div class="menuList">
      <button class="menuBtn primary" id="resumeBtn"><span class="ic">▶</span>继续比赛</button>
      <button class="menuBtn" id="pauseSettingsBtn"><span class="ic">⚙️</span>设置</button>
      <button class="menuBtn" id="restartBtn"><span class="ic">🔄</span>重新开始</button>
      <button class="menuBtn danger" id="toMenuBtn"><span class="ic">🏠</span>回到主菜单</button>
    </div>
  </div>
</div>

<!-- Settings -->
<div id="settings" role="dialog" aria-modal="true" aria-label="设置" class="overlay small hidden">
  <div class="card settingsCard">
    <h1 style="font-size:34px">⚙️ <span>设置</span></h1>
    <div class="settingRow">
      <div class="label">主音量</div>
      <div class="ctl"><input type="range" id="volMaster" aria-label="主音量" min="0" max="100" value="50"><div class="val" id="volMasterVal">50</div></div>
    </div>
    <div class="settingRow">
      <div class="label">静音</div>
      <div class="ctl"><button class="toggleSw" id="muteToggle" aria-label="静音" aria-pressed="false"></button></div>
    </div>
    <div class="settingRow">
      <div class="label">圈数 <span id="lapsLock" class="hidden" style="color:#ff9090;font-size:11px;">(比赛中锁定)</span></div>
      <div class="ctl">
        <div class="pillGroup" id="lapsGroup">
          <button class="pill" data-laps="1">1</button>
          <button class="pill" data-laps="2">2</button>
          <button class="pill on" data-laps="3">3</button>
          <button class="pill" data-laps="4">4</button>
          <button class="pill" data-laps="5">5</button>
        </div>
      </div>
    </div>
    <div class="settingRow">
      <div class="label">AI 难度 <small id="diffLock" hidden>(比赛中锁定)</small></div>
      <div class="ctl">
        <div class="pillGroup" id="diffGroup">
          <button class="pill" data-diff="novice">新手</button>
          <button class="pill" data-diff="easy">简单</button>
          <button class="pill on" data-diff="normal">普通</button>
          <button class="pill" data-diff="hard">困难</button>
          <button class="pill" data-diff="expert">极限</button>
        </div>
      </div>
    </div>
    <details id="advancedSettings">
      <summary>分项音量、画质与动态效果</summary>
    <div class="settingRow">
      <div class="label">音乐音量</div>
      <div class="ctl"><input type="range" id="volMusic" aria-label="音乐音量" min="0" max="100" value="40"><div class="val" id="volMusicVal">40</div></div>
    </div>
    <div class="settingRow">
      <div class="label">音效音量</div>
      <div class="ctl"><input type="range" id="volSfx" aria-label="音效音量" min="0" max="100" value="70"><div class="val" id="volSfxVal">70</div></div>
    </div>
    <div class="settingRow">
      <div class="label">画质</div>
      <div class="ctl">
        <div class="pillGroup" id="qualGroup">
          <button class="pill" data-qual="low">低</button>
          <button class="pill on" data-qual="mid">中</button>
          <button class="pill" data-qual="high">高</button>
        </div>
      </div>
    </div>
    <div class="settingRow"><label for="motionToggle">减少动态效果</label><input type="checkbox" id="motionToggle"></div>
    </details>
    <div class="backRow">
      <button class="menuBtn primary" id="settingsBackBtn" style="min-width:200px"><span class="ic">✓</span>返回</button>
    </div>
  </div>
</div>

<!-- Results -->
<div id="results" class="overlay hidden">
  <div class="card wide">
    <h1 id="resultTitle"></h1><strong id="lapTime" hidden></strong>
    <div id="podium" class="podium"></div>
    <table id="resultTable"></table>
    <div id="resultExtra"></div>
    <div class="backRow">
      <button class="btn" id="againBtn">再来一局 (R)</button>
      <button class="menuBtn" id="resultsGarageBtn">进车库 ↗</button>
      <button class="menuBtn" id="resultsMenuBtn">返回备赛</button>
    </div>
  </div>
</div>

<div id="toast"></div>
<div id="loading">正在启动街机赛车…</div>

<div id="drivingGuide" class="overlay small hidden"><div class="card"><h1>驾驶手册</h1><div class="driving-instructions">
<p><b id="guideTitle"></b><br><span id="guideGoal"></span></p>
<p><b>起步</b><br><span id="guideKeys"></span><br>按住油门加速，松开方向键就会顺着赛道回正。</p>
<p><b>过弯</b><br>车速超过 <span id="guideSpeed"></span> 后，按住转向键和漂移键。看车速表下的蓄力条，变蓝后松开漂移键就能喷射。出弯时先松方向键，趁车尾还在滑动时松开漂移键，喷射会更久。擦到护栏会丢失蓄力。</p>
<p><b>飞跃</b><br>冲上黄色跳台，腾空后重新按一下漂移键翻转。顺着道路落地可加速。</p>
<details><summary>选路与车库</summary><p>黄色岔道通向捷径，青色路缘能吸住车辆通过倒挂路段。雨雪天路面更滑。金色圆环能短时加速，完赛后金币可用于购买车型和改装件。双人共用车库与调校。</p></details>
<p>C 切换视角　Esc 暂停　R 重开　M 静音</p>
</div><button id="drivingHelpClose" class="btn">返回准备</button></div></div>`;
}
