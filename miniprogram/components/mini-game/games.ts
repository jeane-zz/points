// 两分钟小游戏：预设亲子互动游戏，全部本地硬编码，安全筛选，排除危险动作（闭眼旋转、单脚跳跃等）。

export type MiniGameType =
  | 'action'
  | 'reaction'
  | 'expression'
  | 'imagination'
  | 'counting';

export interface MiniGame {
  id: string;
  emoji: string;
  title: string;
  type: MiniGameType;
  description: string;
  duration: number; // 建议时长（分钟），固定 3
  minPlayers: number; // 最少玩家人数，固定 2
  image?: string; // 可选的游戏内容图片（本地资源路径）
  words?: string[]; // 可选的词语列表（如"听到动物请举手"）
}

export const PRESET_GAMES: MiniGame[] = [
  // —— 🕺 动作指令型 (10) ——
  { id: 'game_001', emoji: '🐾', title: '模仿小动物', type: 'action', description: '家长说一个动物名字，小朋友模仿它的叫声和动作。', duration: 3, minPlayers: 2 },
  { id: 'game_002', emoji: '🚦', title: '红绿灯指令', type: 'action', description: '家长喊"绿灯"大家一起动，"红灯"立刻定住不许动。', duration: 3, minPlayers: 2 },
  { id: 'game_003', emoji: '🪞', title: '镜像模仿', type: 'action', description: '家长做动作，小朋友当镜子一模一样跟着做。', duration: 3, minPlayers: 2 },
  { id: 'game_004', emoji: '🗿', title: '木头人', type: 'action', description: '听到"不许动"立刻定格成雕塑，谁先动谁输。', duration: 3, minPlayers: 2 },
  { id: 'game_005', emoji: '👂', title: '我说你做', type: 'action', description: '家长说"摸头/蹲下/摸膝盖"，小朋友快速照做。', duration: 3, minPlayers: 2 },
  { id: 'game_006', emoji: '🐍', title: '动物爬行赛', type: 'action', description: '像蛇一样在地上扭动前进，看谁先到终点线。', duration: 3, minPlayers: 2 },
  { id: 'game_007', emoji: '🤸', title: '快乐体操', type: 'action', description: '一起做三个伸展动作：伸懒腰、转圈、蹦三下。', duration: 3, minPlayers: 2 },
  { id: 'game_008', emoji: '🐱', title: '猫步轻轻走', type: 'action', description: '踮起脚尖像小猫一样轻轻走路，不能发出声音。', duration: 3, minPlayers: 2 },
  { id: 'game_009', emoji: '💃', title: '自由舞动', type: 'action', description: '放一段音乐，家长和小朋友各自即兴跳舞。', duration: 3, minPlayers: 2 },
  { id: 'game_010', emoji: '🤖', title: '机器人走路', type: 'action', description: '变成机器人，动作要僵硬卡顿地一步一步走。', duration: 3, minPlayers: 2 },

  // —— ⚡ 反应挑战型 (10) ——
  { id: 'game_011', emoji: '🍎', title: '听到水果拍手', type: 'reaction', description: '家长说词语，听到水果名就拍手，其他词不动。', duration: 3, minPlayers: 2 },
  { id: 'game_012', emoji: '🔤', title: '词语接龙', type: 'reaction', description: '家长说一个词，小朋友接最后一个字开头的新词。', duration: 3, minPlayers: 2 },
  { id: 'game_013', emoji: '🔁', title: '反着说', type: 'reaction', description: '家长说"举左手"，小朋友要做相反动作（举右手）。', duration: 3, minPlayers: 2 },
  { id: 'game_014', emoji: '⏱', title: '倒计时猜谜', type: 'reaction', description: '家长倒计时 3-2-1，数到 1 时抢答一个颜色。', duration: 3, minPlayers: 2 },
  { id: 'game_015', emoji: '🔍', title: '我说你找', type: 'reaction', description: '家长说"找红色的东西"，小朋友快速指向房间里红色物品。', duration: 3, minPlayers: 2 },
  { id: 'game_016', emoji: '👏', title: '拍手接力', type: 'reaction', description: '家长拍两下，小朋友要拍三下，交替进行。', duration: 3, minPlayers: 2 },
  { id: 'game_017', emoji: '🐰', title: '快速变脸', type: 'reaction', description: '家长说情绪（开心/生气/惊讶），小朋友立刻做出表情。', duration: 3, minPlayers: 2 },
  { id: 'game_018', emoji: '🎯', title: '指五官', type: 'reaction', description: '家长说"鼻子"，小朋友快速指自己的鼻子。', duration: 3, minPlayers: 2 },
  { id: 'game_019', emoji: '📛', title: '名字拍腿', type: 'reaction', description: '听到自己的名字就拍一下腿，其他名字不动。', duration: 3, minPlayers: 2 },
  { id: 'game_020', emoji: '🌟', title: '星星眨眼', type: 'reaction', description: '家长说"星星"就眨眨眼，说"月亮"就拍手。', duration: 3, minPlayers: 2 },

  // —— 🎭 表达表演型 (10) ——
  { id: 'game_021', emoji: '😆', title: '表情模仿大赛', type: 'expression', description: '家长做一个夸张表情，小朋友模仿得越像越好。', duration: 3, minPlayers: 2 },
  { id: 'game_022', emoji: '🐘', title: '用动作猜动物', type: 'expression', description: '小朋友用动作表演一种动物，家长来猜。', duration: 3, minPlayers: 2 },
  { id: 'game_023', emoji: '📖', title: '一分钟故事', type: 'expression', description: '围绕一个主题，小朋友讲一分钟的小故事。', duration: 3, minPlayers: 2 },
  { id: 'game_024', emoji: '🔊', title: '声音模仿秀', type: 'expression', description: '模仿下雨、火车、小猫等声音，家长猜是什么。', duration: 3, minPlayers: 2 },
  { id: 'game_025', emoji: '🎤', title: '小小主持人', type: 'expression', description: '小朋友当主持人，介绍"今晚的亲子节目"。', duration: 3, minPlayers: 2 },
  { id: 'game_026', emoji: '🦁', title: '动物发布会', type: 'expression', description: '假装自己是某种动物，向大家介绍自己的本领。', duration: 3, minPlayers: 2 },
  { id: 'game_027', emoji: '🎬', title: '默剧表演', type: 'expression', description: '不说话，用动作表演"刷牙""睡觉"让家长猜。', duration: 3, minPlayers: 2 },
  { id: 'game_028', emoji: '💬', title: '情绪剧场', type: 'expression', description: '抽一张情绪卡，用身体演出来，家长猜情绪。', duration: 3, minPlayers: 2 },
  { id: 'game_029', emoji: '🎙', title: '绕口令挑战', type: 'expression', description: '一起念一句简单的绕口令，越顺溜越好。', duration: 3, minPlayers: 2 },
  { id: 'game_030', emoji: '🌟', title: '才艺展示', type: 'expression', description: '小朋友展示一个拿手才艺（唱歌/背诗/跳舞）。', duration: 3, minPlayers: 2 },

  // —— 🌈 想象力型 (10) ——
  { id: 'game_031', emoji: '🦸', title: '如果我有超能力', type: 'imagination', description: '说说自己最想要的超能力，会怎么用。', duration: 3, minPlayers: 2 },
  { id: 'game_032', emoji: '🌲', title: '假装在森林里', type: 'imagination', description: '想象在森林探险，描述看到了什么动物。', duration: 3, minPlayers: 2 },
  { id: 'game_033', emoji: '☁️', title: '云朵像什么', type: 'imagination', description: '一起看窗外云朵，说出它像什么形状。', duration: 3, minPlayers: 2 },
  { id: 'game_034', emoji: '🎒', title: '魔法背包', type: 'imagination', description: '背包里能掏出任何东西，说说你掏出了什么。', duration: 3, minPlayers: 2 },
  { id: 'game_035', emoji: '🚀', title: '太空旅行', type: 'imagination', description: '假装坐火箭去星球，描述外星人长什么样。', duration: 3, minPlayers: 2 },
  { id: 'game_036', emoji: '🏰', title: '城堡建筑师', type: 'imagination', description: '用想象力盖一座城堡，介绍每个房间。', duration: 3, minPlayers: 2 },
  { id: 'game_037', emoji: '🐉', title: '神奇宠物', type: 'imagination', description: '设计一只属于自己的神奇宠物，描述它的本领。', duration: 3, minPlayers: 2 },
  { id: 'game_038', emoji: '🍳', title: '奇怪料理', type: 'imagination', description: '发明一道从没见过的菜，说说用什么做的。', duration: 3, minPlayers: 2 },
  { id: 'game_039', emoji: '🌈', title: '颜色王国', type: 'imagination', description: '每个颜色是一个国家，讲讲红色国发生了什么。', duration: 3, minPlayers: 2 },
  { id: 'game_040', emoji: '🔮', title: '假如变小了', type: 'imagination', description: '假如你变得像蚂蚁一样小，会发生什么有趣的事。', duration: 3, minPlayers: 2 },

  // —— 🔢 计数观察型 (10) ——
  { id: 'game_041', emoji: '🔢', title: '数数水果', type: 'counting', description: '家长快速说几个水果名，小朋友数一共说了几个。', duration: 3, minPlayers: 2 },
  { id: 'game_042', emoji: '🔵', title: '找圆形', type: 'counting', description: '在房间里找出 5 个圆形的东西。', duration: 3, minPlayers: 2 },
  { id: 'game_043', emoji: '🌈', title: '颜色大寻宝', type: 'counting', description: '家长说一种颜色，小朋友找出 3 个该颜色的物品。', duration: 3, minPlayers: 2 },
  { id: 'game_044', emoji: '👣', title: '数脚步', type: 'counting', description: '从客厅走到房间，数一数一共走了多少步。', duration: 3, minPlayers: 2 },
  { id: 'game_045', emoji: '👀', title: '找不同', type: 'counting', description: '观察两样物品，说出不一样的地方。', duration: 3, minPlayers: 2 },
  { id: 'game_046', emoji: '🔍', title: '句子找不同', type: 'reaction', description: '家长读句子，孩子复述句子，并说出不同之处。第1组不同："荷叶上"和"石头上"，第2组不同："公园里"和"操场上"，第3组不同："草丛里"和"树林里"。', duration: 3, minPlayers: 2, words: ['小青蛙在荷叶上练习跳水。', '小青蛙在石头上练习跳水。', '小朋友们在公园里放风筝。', '小朋友们在操场上放风筝。', '小刺猬在草丛里找果子。', '小刺猬在树林里找果子。'] },
  { id: 'game_047', emoji: '🟡', title: '黄色探险', type: 'counting', description: '找出房间里所有黄色的东西并数一数。', duration: 3, minPlayers: 2 },
  { id: 'game_048', emoji: '👃', title: '闻一闻猜', type: 'counting', description: '闭眼闻三种东西（水果/肥皂），猜是什么。', duration: 3, minPlayers: 2 },
  { id: 'game_049', emoji: '📚', title: '数书本', type: 'counting', description: '数一数书架上有几本书。', duration: 3, minPlayers: 2 },
  { id: 'game_050', emoji: '🔎', title: '隐藏数字', type: 'counting', description: '在房间里找出带数字的物品（钟表/遥控器）并念出来。', duration: 3, minPlayers: 2 },

  // —— 🎁 用户新增 ——
  { id: 'game_051', emoji: '🖐', title: '听到动物请举手', type: 'reaction', description: '家长依次读出下方词语，小朋友听到动物名就举手，不是动物则不动。', duration: 3, minPlayers: 2, words: ['小猫', '桌子', '大象', '尺子', '兔子', '老虎', '沙发', '小鸟', '橡皮', '猴子', '金鱼', '板凳', '铅笔', '画笔', '青蛙', '小熊', '书包', '鸭子', '书本', '水杯', '椅子', '台灯', '小狗', '积木', '老鹰', '斑马', '花盆', '公鸡', '水杯', '凳子', '雨伞', '海豚', '小羊', '剪刀', '纸巾', '被子', '枕头', '天鹅', '蜡笔', '蜗牛', '刺猬', '小猪', '玩具', '盘子', '瓢虫', '裤子', '衣服', '孔雀', '蚯蚓', '勺子'] },
  { id: 'game_052', emoji: '👏', title: '听到颜色请拍手', type: 'reaction', description: '家长依次读出下方词语，小朋友听到颜色名就拍手，不是颜色则不动。', duration: 3, minPlayers: 2, words: ['红色', '书包', '大树', '蓝色', '皮球', '桌子', '黄色', '铅笔', '草地', '紫色', '黑色', '尺子', '沙发', '白色', '雨伞', '杯子', '粉色', '花朵', '灰色', '积木', '橙色', '书本', '椅子', '绿色', '毛巾', '帽子', '棕色', '石头', '青色', '画笔', '深蓝', '玩具', '浅黄', '衣柜', '浅红', '皮球', '米白', '窗帘', '墨绿', '盘子', '天蓝', '手帕', '枣红', '花盆', '金黄', '衣柜', '橘色', '橡皮', '雪白', '树叶'] },
  { id: 'game_053', emoji: '🦶', title: '听到水果跺跺脚', type: 'reaction', description: '家长依次读出下方词语，小朋友听到水果名就跺脚，不是水果则不动。', duration: 3, minPlayers: 2, words: ['苹果', '尺子', '沙发', '香蕉', '皮球', '桌子', '橙子', '书本', '小狗', '葡萄', '梨子', '椅子', '橡皮', '西瓜', '汽车', '水杯', '桃子', '积木', '草莓', '电视', '芒果', '书包', '小猫', '荔枝', '枕头', '菠萝', '画笔', '大树', '蓝莓', '雨伞', '石榴', '盘子', '花朵', '杏子', '衣柜', '锤子', '椰子', '小鸟', '西瓜', '窗帘', '木瓜', '玩具', '马路', '榴莲', '手帕', '樱桃', '衣服', '石头', '龙眼', '花盆'] },
  { id: 'game_054', emoji: '🙆', title: '听到职业点点头', type: 'reaction', description: '家长依次读出下方词语，小朋友听到职业名就点头，不是职业则不动。', duration: 3, minPlayers: 2, words: ['医生', '皮球', '老师', '沙发', '尺子', '司机', '书本', '警察', '水杯', '小猫', '椅子', '厨师', '护士', '玩具', '大树', '消防员', '橡皮', '农民', '雨伞', '花朵', '理发师', '书包', '宇航员', '盘子', '汽车', '清洁工', '画笔', '运动员', '衣柜', '小鸟', '画家', '手帕', '飞行员', '石头', '积木', '主持人', '窗帘', '木匠', '衣服', '铅笔', '收银员', '花盆', '保安', '马路', '皮球', '理发师', '剪刀', '导游', '枕头', '水杯'] },
  { id: 'game_055', emoji: '🙅', title: '听到文具摇摇头', type: 'reaction', description: '家长依次读出下方词语，小朋友听到文具名就摇头，不是文具则不动。', duration: 3, minPlayers: 2, words: ['铅笔', '苹果', '尺子', '小狗', '沙发', '橡皮', '桌子', '书包', '花朵', '水杯', '本子', '香蕉', '彩笔', '汽车', '大树', '卷笔刀', '椅子', '蜡笔', '兔子', '毛巾', '文具盒', '西瓜', '直尺', '蝴蝶', '雨伞', '胶水', '桃子', '钢笔', '小鸟', '积木', '订书机', '梨子', '桌子', '圆规', '盘子', '画笔', '草莓', '垫板', '老虎', '衣服', '涂改液', '芒果', '鸭子', '书签', '皮球', '三角板', '葡萄', '便利贴', '金鱼', '枕头'] },
  { id: 'game_056', emoji: '⤴️', title: '听到5跳一下', type: 'reaction', description: '家长依次读出下方数字，小朋友听到5就跳一下，不是5则不动。', duration: 3, minPlayers: 2, words: ['3', '7', '5', '9', '2', '1', '5', '4', '8', '6', '5', '0', '2', '7', '1', '9', '3', '6', '5', '4', '2', '8', '5', '1', '0', '7', '5', '3', '9', '6', '4', '1', '2', '5', '8', '6', '0', '5', '3', '7', '5', '9', '1', '4', '2', '8', '2', '7', '1', '5'] },
  { id: 'game_057', emoji: '🔄', title: '正话反说', type: 'reaction', description: '家长说一个短句或数字，小朋友把顺序完全倒过来说。例如：家长说"12345"，宝宝说"54321"；家长说"我爱你"，宝宝说"你爱我"。', duration: 3, minPlayers: 2 },
  { id: 'game_058', emoji: '🏃', title: '根据指令做动作', type: 'action', description: '家长依次发出下方动作指令，小朋友听到后立刻做出对应动作。', duration: 3, minPlayers: 2, words: ['拍拍手', '跺跺脚', '抬右手', '抬左手', '抬右手', '扭扭腰', '点点头', '跺跺脚', '摸摸头', '拍拍手', '转圈圈', '摸脑袋', '跺跺脚', '点点头', '抬抬头', '抬左手', '转圈圈', '抬右手', '扭扭腰', '拍拍手', '手举高', '手放下', '摸耳朵', '摸摸头', '跺跺脚', '扭扭腰', '抬下头', '摸脑袋', '摸脑袋', '抬右手', '抬抬头', '手举高', '点点头', '跺跺脚', '转圈圈', '摸耳朵', '抬左手', '抬右手', '摸下巴', '手放下'] },
  { id: 'game_059', emoji: '🔢', title: '正听反说', type: 'reaction', description: '家长依次读出下方两位数，小朋友把两个数字颠倒顺序复述出来（如读"82"，答"28"；读"30"，答"03"）。注意每个数字要单独念，例如"八、二"而不是"八十二"。', duration: 3, minPlayers: 2, words: ['82', '30', '98', '23', '75', '01', '84', '20', '37', '60', '92', '84', '01', '14', '80', '38', '59', '02', '37', '85', '89', '01', '84', '09', '23', '42', '14', '08', '64', '89', '04', '65', '41', '19', '48', '23', '98', '57', '70', '18'] },
  { id: 'game_060', emoji: '👂', title: '听觉干扰', type: 'counting', description: '家长依次读出每行词语（念快一点增加干扰），念完一行后提问。第1行问"念了几次芹菜？"（4次），第2行问"念了几次草莓？"（4次），第3行问"念了几次犀牛？"（3次），第4行问"念了几次雨伞？"（5次）。', duration: 3, minPlayers: 2, words: ['芹菜', '大葱', '芹菜', '香菜', '大蒜', '芹菜', '香菜', '大蒜', '芹菜', '草莓', '火龙果', '草莓', '柿子', '草莓', '柿子', '草莓', '火龙果', '麋鹿', '熊猫', '犀牛', '熊猫', '猩猩', '犀牛', '麋鹿', '熊猫', '犀牛', '雨伞', '浴巾', '雨伞', '浴巾', '雨伞', '雨伞', '浴巾', '雨伞', '浴巾'] },
  { id: 'game_061', emoji: '🔁', title: '哪个数字重复了？', type: 'reaction', description: '家长按组依次读出6个数字（匀速念出），小朋友听完后找出并说出重复出现的数字。第1组答案：8，第2组答案：3，第3组答案：1，第4组答案：4，第5组答案：9。', duration: 3, minPlayers: 2, words: ['8', '0', '6', '3', '8', '2', '7', '0', '3', '5', '2', '3', '1', '0', '6', '3', '1', '8', '4', '8', '0', '4', '1', '9', '3', '8', '9', '7', '5', '9'] },
  { id: 'game_062', emoji: '↔️', title: '反口令', type: 'reaction', description: '家长依次读出下方动作指令，小朋友要做出相反的动作。例如：说"踢左腿"就踢右腿，说"举右手"就举左手，说"向前走"就向后退。', duration: 3, minPlayers: 2, words: ['踢左腿', '举右手', '向后走', '向前跳', '低下头', '向右走', '跺左脚', '向前走', '摸左脸', '伸右手', '摸摸头', '遮左眼'] },
  { id: 'game_063', emoji: '🧠', title: '逻辑推理练习', type: 'reaction', description: '家长先读下方短文，读完后依次提问三个问题，孩子根据听到的内容推理回答。答案：问题一"嗑瓜子声"，问题二"瓜子壳堆和半块蛋糕"，问题三"在嗑瓜子"。', duration: 3, minPlayers: 2, words: ['小鹦鹉站在鸟笼上，听到"咯咯"声，是主人在嗑瓜子，瓜子壳在桌子上堆成小堆，桌上还有半块没吃完的蛋糕。', '问题一：小鹦鹉听到的声音是什么发出的？', '问题二：桌上有什么？', '问题三：主人在做什么？'] },
];
