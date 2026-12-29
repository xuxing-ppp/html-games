/* The hall describes games; each game's version.js owns its release version. */
globalThis.GamesCatalog = [
  { id: 'ball_arena', title: '小球擂台', genre: '自动对战', input: '鼠标／触屏 · 创造与观战', accent: '#b78135', description: '给小球装上武器和绝招，亲手摆一座擂台。试打输了？倒回五秒，画一道墙试着逆转战局。', runtime: { 'src': ['.js', '.svg', '.ttf', '.woff2'], 'web': ['.js', '.css'] } },
  { id: 'car_racing', title: '街机赛车', genre: '竞速', input: '键盘 · 本地双人', accent: '#a04424', description: '开上四驱拉力车或方程式赛车，穿过吊桥和霓虹隧道。单人或双人分屏挑战四座巡回杯。', runtime: { 'src': ['.js'], 'styles': ['.css'], 'lib': ['.js', '.txt'] } },
  { id: 'function_missel', title: '函数导弹', genre: '弹道解谜', input: '键盘与鼠标 · 单人／本地多人', accent: '#b7462b', description: '让导弹穿过传送门，借引力拐弯，打穿巨型机神的护盾。还能自己造关，分享挑战码。', runtime: { 'web': ['.js', '.css'], 'sound': ['.mp3'] } },
  { id: 'game_of_life', title: '生命游戏', genre: '生态模拟', input: '鼠标与键盘', accent: '#375c45', description: '造一片草地，放入野兔与狐狸，追踪一个家族如何适应四季。也能挑战萤火花园或玩经典生命游戏。', runtime: { 'web': ['.js', '.css'] } },
  { id: 'ming_magistrate', title: '大明县令', genre: '叙事解谜', input: '鼠标／触屏 · 单人', accent: '#855137', description: '走进净水县的街巷，听百姓说话，升堂时拿证物追问。春天落下的一纸判词，入秋还能看见后果。', runtime: { 'js': ['.js'], 'css': ['.css'], 'assets/runtime': ['.webp'] } },
  { id: 'neon_survivor_mobile', title: '霓虹幸存者', genre: '动作生存', input: '键盘／触屏 · 单人', accent: '#655392', description: '在怪潮中进化武器，或赶上末班列车。点亮两座信标就能撤离，下一批幸存者还在城里等你。', runtime: { 'js': ['.js'], 'css': ['.css'], 'audio': ['.mp3'] }, files: ['manifest.json', 'icon.svg', 'sw.js', 'retire-offline.js'] },
  { id: 'war_simulator', title: '战争沙盘', genre: '战术模拟', input: '鼠标与键盘', accent: '#46643c', description: '在城墙前布阵，附身领主亲自破城，或切换到守军保卫主堡。随时回到高空俯瞰战局。', runtime: { 'js': ['.js'], 'css': ['.css'] } },
  { id: 'xiangqi_beyond_the_river', title: '楚河行', genre: '卡牌战棋', input: '鼠标与键盘 · 单人', accent: '#8c6a32', description: '唤出棋魂，让马给炮搭架，与师父合招破阵。可以闯荡江湖，也能直入九局残局幻境。', runtime: { 'game': ['.js', '.css'] } }
];
