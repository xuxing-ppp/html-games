/* The hall describes games; each game's version.js owns its release version. */
globalThis.GamesCatalog = [
  { id: 'ball_arena', title: '小球擂台', genre: '自动对战', input: '鼠标／触屏 · 创造与观战', accent: '#b78135', description: '挑两颗小球，看它们自动交手。谁能守住擂台？换一组对手，或倒回最后五秒，画道墙试试。', runtime: { 'src': ['.js', '.svg', '.ttf', '.woff2'], 'web': ['.js', '.css'] } },
  { id: 'car_racing', title: '街机赛车', genre: '竞速', input: '键盘 · 本地双人', accent: '#a04424', description: '按住 ↑ 冲上吊桥，飞出跳台时按 Shift 做特技。右边那条海滩近路，能帮你抢回几个名次？', runtime: { 'src': ['.js'], 'styles': ['.css'], 'lib': ['.js', '.txt'] } },
  { id: 'function_missel', title: '函数导弹', genre: '弹道解谜', input: '键盘与鼠标 · 单人／本地多人', accent: '#b7462b', description: '画出导弹的弧线，穿星破盾，为曙光号开路。护送它穿过 18 关，借虫洞和引力突破机神封锁。', runtime: { 'web': ['.js', '.css'], 'sound': ['.mp3'] } },
  { id: 'game_of_life', title: '生命游戏', genre: '生态模拟', input: '鼠标／键盘／触屏', accent: '#375c45', description: '从两朵花苞开始，解开 12 道播种谜题。把亲手种出的草丛带到河湾，看看兔群和狐狸怎样改变这片草地。', runtime: { 'web': ['.js', '.css'] } },
  { id: 'ming_magistrate', title: '大明县令', genre: '叙事解谜', input: '鼠标／触屏 · 单人', accent: '#855137', description: '吴秋娘刚交了粮，又收到一张催单。听她怎么说，翻开两张原件，找出账上哪里对不上。', runtime: { 'js': ['.js'], 'css': ['.css'], 'assets/runtime': ['.webp'] } },
  { id: 'neon_survivor_mobile', title: '霓虹幸存者', genre: '动作生存', input: '键盘／触屏 · 单人', accent: '#655392', description: '你来走位，武器自动开火。贴着怪潮边缘收集晶体，挑一件新武器，想办法撑到最后。', runtime: { 'js': ['.js'], 'css': ['.css'], 'audio': ['.mp3'] }, files: ['manifest.json', 'icon.svg', 'sw.js', 'retire-offline.js'] },
  { id: 'war_simulator', title: '战争沙盘', genre: '战术模拟', input: '鼠标与键盘', accent: '#46643c', description: '红军带着破城车过桥，蓝军能守住王城吗？点开就能观战，也可以自己布阵，或附身任意一方。', runtime: { 'js': ['.js'], 'css': ['.css'] } },
  { id: 'xiangqi_beyond_the_river', title: '楚河行', genre: '卡牌战棋', input: '鼠标与键盘 · 单人', accent: '#8c6a32', description: '带着命灯过河，借棋子的走法击退敌人。第一战试试把灯往前挪，唤出一匹能直接出击的馬。', runtime: { 'game': ['.js', '.css'] } }
];
