/* The hall describes games; each game's version.js owns its release version. */
globalThis.GamesCatalog = [
  { id: 'ball_arena', title: '小球擂台', genre: '自动对战', input: '鼠标／触屏 · 创造与观战', accent: '#b78135', description: '让两颗武装小球决出擂主，再请下一位挑战者上场。也可以亲手造一座擂台，倒回五秒画墙救场。', runtime: { 'src': ['.js', '.svg', '.ttf', '.woff2'], 'web': ['.js', '.css'] } },
  { id: 'car_racing', title: '街机赛车', genre: '竞速', input: '键盘 · 本地双人', accent: '#a04424', description: '开上四驱拉力车或方程式赛车，穿过吊桥和霓虹隧道。单人或双人分屏挑战四座巡回杯。', runtime: { 'src': ['.js'], 'styles': ['.css'], 'lib': ['.js', '.txt'] } },
  { id: 'function_missel', title: '函数导弹', genre: '弹道解谜', input: '键盘与鼠标 · 单人／本地多人', accent: '#b7462b', description: '画出导弹的弧线，穿星破盾，为曙光号开路。护送它穿过 18 关，借虫洞和引力突破机神封锁。', runtime: { 'web': ['.js', '.css'], 'sound': ['.mp3'] } },
  { id: 'game_of_life', title: '生命游戏', genre: '生态模拟', input: '鼠标／键盘／触屏', accent: '#375c45', description: '从两朵花苞开始，解开 12 道播种谜题。把亲手种出的草丛带到河湾，看看兔群和狐狸怎样改变这片草地。', runtime: { 'web': ['.js', '.css'] } },
  { id: 'ming_magistrate', title: '大明县令', genre: '叙事解谜', input: '鼠标／触屏 · 单人', accent: '#855137', description: '走进净水县的街巷，听百姓说话，升堂时拿证物追问。春天落下的一纸判词，入秋还能看见后果。', runtime: { 'js': ['.js'], 'css': ['.css'], 'assets/runtime': ['.webp'] } },
  { id: 'neon_survivor_mobile', title: '霓虹幸存者', genre: '动作生存', input: '键盘／触屏 · 单人', accent: '#655392', description: '躲过怪潮，捡晶体，让武器进化融合。在极光磁轨上试试横移扫出电网，把追兵留在放电的轨道上。', runtime: { 'js': ['.js'], 'css': ['.css'], 'audio': ['.mp3'] }, files: ['manifest.json', 'icon.svg', 'sw.js', 'retire-offline.js'] },
  { id: 'war_simulator', title: '战争沙盘', genre: '战术模拟', input: '鼠标与键盘', accent: '#46643c', description: '在城墙前布阵，附身领主亲自破城，或切换到守军保卫主堡。随时回到高空俯瞰战局。', runtime: { 'js': ['.js'], 'css': ['.css'] } },
  { id: 'xiangqi_beyond_the_river', title: '楚河行', genre: '卡牌战棋', input: '鼠标与键盘 · 单人', accent: '#8c6a32', description: '唤出棋魂，让马给炮搭架，与师父合招破阵。可以闯荡江湖，也能直入九局残局幻境。', runtime: { 'game': ['.js', '.css'] } }
];
