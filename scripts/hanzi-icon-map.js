/**
 * 汉字配图映射表（字 → 配图方案）
 *   字符串   : Tabler Icons (MIT) 的 outline 线性图标名，构建时栅格化为本地 PNG（简笔画风格）
 *   '@ai'    : 用 AI 生成的儿童简笔画线稿（见 build-hanzi-images.js，图片放 assets/hanzi-ai/）
 *   '@blank' : 不配图（虚词/语法字：清空 emoji，避免错配误导）
 *   '@keep'  : 保留现有 emoji（语义贴切、图案足够表意）
 */
module.exports = {
  // ===== 0-49：数字、方位、自然、人体 =====
  '一': 'circle-number-1', '二': 'circle-number-2', '三': 'circle-number-3', '四': 'circle-number-4',
  '五': 'circle-number-5', '六': 'circle-number-6', '七': 'circle-number-7', '八': 'circle-number-8',
  '九': 'circle-number-9', '十': 'number-10',
  '大': '@ai', '小': '@ai', '多': '@ai', '少': '@ai',
  '上': 'arrow-big-up', '下': 'arrow-big-down', '左': 'arrow-big-left', '右': 'arrow-big-right',
  '前': 'arrow-forward', '后': 'arrow-back', '里': 'box-padding', '外': 'door-exit',
  '中': 'focus-2', '天': 'cloud', '地': 'mountain', '人': 'user',
  '日': 'sun', '月': 'moon', '水': 'droplet', '火': '@ai', '山': 'mountain',
  '石': '@ai', '田': '@ai', '禾': '@ai', '金': '@ai', '木': 'tree',
  '土': '@ai', '风': 'wind', '雨': 'cloud-rain', '云': 'cloud', '电': 'bolt',
  '光': 'sun-high', '冰': 'snowflake', '雪': 'cloud-snow',
  '口': '@keep', '目': 'eye', '耳': 'ear', '手': 'hand-stop', '足': '@keep', '头': '@ai',

  // ===== 50-99：身体、家人、动物、颜色、基础动词 =====
  '心': 'heart', '牙': 'dental', '舌': '@keep',
  '爸': '@ai', '妈': '@ai', '爷': '@ai', '奶': '@ai', '哥': '@ai', '姐': '@ai', '弟': '@ai', '妹': '@ai',
  '牛': '@ai', '羊': '@ai', '马': 'horse', '猪': 'pig', '狗': 'dog', '猫': 'cat', '兔': '@ai',
  '花': 'flower', '草': 'clover', '树': 'tree', '叶': 'leaf', '果': 'apple', '米': '@ai', '豆': '@ai',
  '菜': 'carrot', '瓜': 'melon',
  '白': '@keep', '红': '@keep', '黄': '@keep', '蓝': '@keep', '黑': '@keep', '绿': '@keep',
  '来': '@ai', '去': '@ai', '出': 'door-exit', '入': 'door-enter', '开': 'lock-open', '关': 'lock',
  '坐': '@ai', '站': '@ai', '走': 'walk',
  '不': '@blank', '也': '@blank', '了': '@blank', '在': '@blank', '有': '@blank', '是': '@blank',
  '我': '@keep', '你': '@keep',

  // ===== 100-149：虚词、自然地理、亲属、数字、方位、季节、时间 =====
  '他': '@keep', '的': '@blank', '会': '@blank', '能': '@blank', '用': 'tools', '们': '@blank',
  '江': '@ai', '河': '@ai', '湖': '@ai', '海': '@ai', '家': 'home', '校': 'school',
  '叔': '@ai', '姑': '@ai', '姨': '@ai', '伯': '@ai',
  '半': 'circle-half-2', '两': '@ai', '几': '@blank', '数': 'number-123', '百': 'number-100-small',
  '千': '@keep', '万': '@keep', '亿': '@keep', '单': '@keep', '双': '@keep',
  '星': 'star', '东': 'compass', '西': 'sunset', '南': 'beach', '北': 'snowflake',
  '顶': 'arrow-big-up-line', '底': 'arrow-big-down-line', '边': 'border-outer',
  '春': 'flower', '夏': '@keep', '秋': 'leaf-maple', '冬': 'snowflake',
  '年': 'calendar', '季': '@keep', '周': 'calendar-week', '夜': 'moon-stars', '早': 'sun-low',
  '午': 'sun-high', '晚': 'sunset-2', '昨': 'history', '明': 'sun-moon',
  '时': 'clock', '分': 'clock-2', '秒': 'stopwatch',

  // ===== 150-199：天气、地形、建筑、人物称谓 =====
  '霜': 'snowflake', '雷': 'cloud-storm', '露': 'droplet', '雾': 'cloud-fog', '虹': 'rainbow', '霞': 'sunset',
  '洋': '@ai', '岛': '@ai', '岭': 'mountain', '泉': 'fountain', '池': 'pool', '湾': '@ai',
  '桥': 'building-bridge', '岸': 'beach', '塘': 'pool', '沟': 'ripple', '井': 'fountain',
  '坡': 'mountain', '洞': '@ai', '坑': 'circle-dashed', '厂': 'building-factory',
  '沙': 'beach', '泥': '@ai', '城': 'building-community', '路': 'road', '店': 'building-store',
  '街': 'building-community', '院': 'fence', '庙': 'building-church', '夫': 'man', '妻': 'woman',
  '公': 'old', '婆': '@keep', '男': 'gender-male', '女': 'gender-female', '老': 'old',
  '幼': 'seedling', '儿': 'baby-carriage', '孙': 'users', '嫂': 'woman', '侄': 'user',
  '孩': 'mood-smile', '子': 'user', '娃': 'mood-smile', '娘': 'woman', '父': 'man',
  '母': 'woman', '童': 'users', '伴': 'friends', '工': 'hammer',

  // ===== 200-249：职业、身体、植物、食物 =====
  '农': 'tractor', '演': 'theater', '导': 'route', '护': 'shield', '渔': 'fish-hook', '旅': 'luggage',
  '消': 'fire-extinguisher', '助': 'help', '服': 'shirt', '机': 'cpu', '作': '@keep',
  '脸': '@keep', '发': '@keep', '嘴': '@keep', '眼': 'eye', '眉': '@keep', '背': '@keep',
  '身': '@keep', '脚': '@keep', '腿': '@keep', '腰': '@keep', '肚': '@keep', '指': '@keep',
  '鼻': '@keep', '肩': '@keep', '皮': '@keep', '骨': '@keep',
  '林': '@ai', '森': '@ai', '丛': 'plant-2', '坪': '@keep', '园': '@ai',
  '杨': 'tree', '桃': '@keep', '李': '@keep', '杏': '@keep', '苹': 'apple', '梨': '@keep',
  '免': '@keep', '梅': '@keep', '兰': '@keep', '竹': '@keep', '菊': '@keep', '荷': 'flower', '仙': '@keep',
  '谷': '@keep', '麦': 'wheat', '肉': 'meat', '蛋': 'egg', '饭': 'bowl',

  // ===== 250-299：动物、虚词、交际 =====
  '粮': 'wheat', '粽': '@keep', '芽': 'seedling', '苗': 'plant', '根': '@keep', '枝': '@keep', '茶': '@keep',
  '驴': '@keep', '鸡': '@ai', '鸭': '@ai', '鹅': '@ai', '鸽': '@ai', '虎': '@ai', '狮': '@ai',
  '熊': '@ai', '豹': '@ai', '狼': '@ai', '龙': 'dragon', '蛇': '@ai', '象': '@ai', '鹿': 'deer',
  '猴': '@ai', '狐': '@ai', '鼠': 'mouse', '鸟': '@ai', '虫': 'bug', '蚊': '@keep', '蚁': '@keep',
  '蝶': 'butterfly', '蜓': '@keep', '蜂': '@keep', '鱼': 'fish', '蛙': '@ai', '龟': '@ai',
  '就': '@blank', '都': '@blank', '到': '@blank', '很': '@blank', '着': '@blank', '没': '@blank',
  '这': '@blank', '那': '@blank', '以': '@blank', '为': '@blank', '见': 'eye', '话': 'messages',
  '言': 'message-2', '名': 'tag', '事': 'clipboard-list', '成': '@blank',

  // ===== 300-349：年龄、交往、动作、学习、衣着、器物 =====
  '岁': 'cake', '帮': 'heart-handshake', '朋': 'friends', '等': 'hourglass', '各': '@blank', '些': '@blank',
  '或': '@blank', '如': '@blank', '吃': '@ai', '喝': 'glass', '看': 'eye', '听': 'ear', '读': 'book',
  '说': 'message-circle', '写': 'pencil', '问': 'help-circle', '答': 'message-check', '记': 'writing',
  '认': 'user-search', '思': 'brain', '想': 'bulb',
  '衣': 'shirt', '裤': '@keep', '鞋': 'shoe', '套': '@keep', '裙': '@keep', '帽': '@keep', '衫': '@keep',
  '领': 'tie', '书': 'book-2', '包': 'backpack', '纸': 'file-text', '笔': 'pencil', '本': 'notebook',
  '刀': '@keep', '尺': 'ruler', '灯': 'lamp', '伞': 'umbrella', '表': 'device-watch', '针': 'needle',
  '扣': '@keep', '巾': '@keep', '旗': 'flag', '房': 'home-2', '屋': 'building-cottage', '楼': 'building-skyscraper',
  '塔': 'tower', '舍': '@keep', '牢': 'prison', '场': 'soccer-field',
  '宿': 'tent', '室': '@keep', '厅': 'sofa', '门': 'door', '窗': 'window', '台': 'desk', '柱': '@keep',
  '杆': '@keep', '床': 'bed', '板': '@keep', '杯': 'mug', '钟': 'alarm', '桌': 'table', '椅': 'armchair',
  '被': '@keep', '布': '@keep', '丝': '@keep', '物': 'package', '影': 'movie', '像': 'photo', '景': '@keep',
  '票': 'ticket', '币': 'coins', '贝': '@keep', '钱': 'coin', '元': '@keep', '角': '@keep',
  '财': 'wallet', '富': '@keep', '贵': 'crown', '穷': '@keep', '货': 'shopping-cart', '玉': 'diamond',
  '锅': '@keep', '碗': 'bowl-spoon', '勺': '@keep', '盆': '@keep', '盘': '@keep', '篮': 'basket',
  '桶': 'bucket', '袋': 'paper-bag', '油': '@keep', '盐': 'salt', '酱': '@keep', '醋': '@keep',
  '葱': '@keep', '姜': '@keep', '蒜': '@keep', '汤': 'soup', '喷': '@keep',

  // ===== 400-449：饮食、情绪、医疗、语文 =====
  '饮': 'cup', '咬': '@keep', '吐': '@keep', '品': '@blank', '吞': '@keep', '喂': '@keep', '味': '@keep',
  '酸': '@keep', '甜': 'candy', '苦': '@keep', '辣': '@keep', '咸': '@keep', '甘': '@keep', '香': '@keep',
  '累': '@keep', '疲': '@keep', '渴': '@keep', '痛': '@keep', '急': '@keep', '怕': '@keep', '气': 'wind',
  '愿': '@keep', '兴': '@keep', '欢': '@keep', '情': '@keep', '吓': '@keep', '谢': '@keep', '忘': '@blank',
  '恋': '@keep', '感': '@blank', '喜': 'mood-smile', '怒': 'mood-angry', '哀': 'mood-sad', '乐': 'mood-happy',
  '惊': '@keep', '恐': '@keep', '悲': 'mood-cry', '爱': 'heart',
  '病': 'mood-sick', '医': 'stethoscope', '药': 'pill', '疼': '@keep', '伤': 'bandage',
  '望': '@keep', '闻': '@keep', '诊': 'stethoscope',
  '字': 'typography', '词': '@keep', '句': 'quote', '段': '@keep',

  // ===== 450-499：语文、艺体、量词 =====
  '诗': 'feather', '歌': 'music', '文': 'file-text', '课': 'presentation', '语': 'language', '英': 'abc',
  '音': 'volume', '科': 'flask', '体': '@keep', '美': '@keep', '自': '@keep', '理': '@blank',
  '锣': '@keep', '鼓': '@keep', '号': '@keep', '筝': '@keep', '笛': '@keep', '琴': '@keep', '胡': '@keep',
  '铃': 'bell', '棋': 'chess', '画': 'palette', '法': 'scale', '刻': '@keep', '彩': '@keep', '色': '@keep',
  '声': 'speakerphone', '调': '@keep', '只': '@blank', '位': '@keep', '支': '@keep', '朵': '@keep', '条': '@keep',
  '匹': '@keep', '片': '@keep', '盒': 'package', '座': '@keep', '张': '@keep', '件': '@keep', '架': '@keep',
  '块': '@keep', '团': 'users-group', '瓶': 'bottle', '滴': 'droplet', '个': '@blank', '册': 'books',
  '辆': '@keep', '遍': '@blank', '篇': 'article', '棵': '@keep',

  // ===== 500-549：量词、动作 =====
  '间': '@keep', '阵': '@keep', '群': 'users', '堆': '@keep', '处': '@blank', '株': 'seedling',
  '扇': '@keep', '把': '@blank', '则': '@blank', '幅': '@keep', '颗': '@keep', '行': '@keep',
  '粒': '@keep', '种': 'plant', '部': '@keep', '节': 'calendar-event', '封': 'mail', '轮': '@keep',
  '孔': '@keep', '堵': '@keep', '瓢': '@keep', '串': '@keep', '份': '@keep', '列': 'list', '枚': '@blank',
  '堂': '@keep', '归': 'home-move', '离': '@keep', '沉': '@keep', '浮': '@keep',
  '笑': 'mood-happy', '哭': 'mood-cry', '买': 'shopping-cart', '卖': 'building-store',
  '推': '@keep', '拉': '@keep', '升': 'trending-up', '落': 'trending-down', '立': '@keep', '躺': '@keep',
  '停': 'player-stop', '睡': '@keep', '醒': '@keep', '伸': '@keep', '缩': '@keep', '收': '@keep',
  '放': '@keep', '呼': '@keep', '吸': '@keep', '穿': 'hanger',

  // ===== 550-599：动作 =====
  '脱': '@keep', '进': 'arrow-right', '退': 'arrow-left', '得': '@keep', '失': '@keep', '断': 'cut', '续': '@keep',
  '存': 'archive', '亡': 'skull', '跳': 'jump-rope', '踢': '@keep', '拍': '@keep', '打': '@keep',
  '喊': '@keep', '叫': '@keep', '采': '@keep', '取': '@keep', '挑': '@keep', '拿': '@keep', '找': 'search',
  '搬': '@keep', '握': '@keep', '拖': '@keep', '追': '@keep', '拦': '@keep', '冲': '@keep', '闯': '@keep',
  '奔': '@keep', '逃': '@keep', '滚': '@keep', '仰': '@keep', '荡': '@keep', '隆': '@keep', '飞': '@keep',
  '飘': '@keep', '擦': '@keep', '摘': '@keep', '送': '@keep', '迎': '@keep', '招': '@keep', '炒': '@keep',
  '跑': '@keep', '爬': '@keep', '动': '@keep', '闪': '@keep', '烧': '@keep', '摆': '@keep', '泼': '@keep',
  '转': '@keep', '投': '@keep',

  // ===== 600-649：动作 =====
  '靠': '@keep', '吹': '@keep', '唱': 'microphone', '淋': '@keep', '浇': '@keep', '扔': '@keep', '接': '@keep',
  '扫': '@keep', '洗': 'wash', '托': '@keep', '砍': '@keep', '拨': '@keep', '敲': 'hammer', '挤': '@keep',
  '压': '@keep', '刮': '@keep', '削': '@keep', '踩': '@keep', '铺': '@keep', '甩': '@keep', '盖': '@keep',
  '扛': '@keep', '扭': '@keep', '刺': '@keep', '绕': '@keep', '盛': '@keep', '造': '@keep', '换': 'repeat',
  '埋': '@keep', '运': '@keep', '登': '@keep', '围': '@keep', '拌': '@keep', '夹': '@keep', '贴': 'pin',
  '骑': '@keep', '裁': 'scissors', '刷': 'brush', '割': '@keep', '捕': '@keep', '躲': '@keep', '晒': '@keep',
  '洒': '@keep', '扑': '@keep', '游': '@keep', '掏': '@keep', '抽': '@keep', '叹': '@keep', '盼': '@keep',
  '摇': '@keep',

  // ===== 650-699：动作、状态、学习 =====
  '栽': '@keep', '抢': '@keep', '碰': '@keep', '照': '@keep', '弃': '@keep', '训': '@keep', '抓': 'hand-grab',
  '赶': '@keep', '滑': '@keep', '引': '@keep', '留': '@keep', '住': '@blank', '休': 'sofa', '往': '@keep',
  '回': 'arrow-back-up', '跟': '@keep', '变': '@keep', '做': '@keep', '现': '@keep', '展': '@keep',
  '起': '@keep', '折': '@keep', '祝': '@keep', '寻': 'search', '丢': '@keep', '含': '@blank', '提': '@keep',
  '举': '@keep', '捉': '@keep', '挂': '@keep', '拔': '@keep', '捧': '@keep', '抬': '@keep', '抱': '@keep',
  '玩': '@keep', '交': 'arrows-exchange', '补': '@keep', '带': '@keep', '给': '@keep', '过': '@keep',
  '要': '@keep', '使': '@keep', '弄': '@blank', '连': 'link', '教': '@keep', '学': '@keep', '讲': '@keep',
  '评': '@keep', '懂': '@blank', '习': '@keep',

  // ===== 700-749：抽象、虚词、比较 =====
  '奖': 'award', '劝': '@keep', '告': '@keep', '抄': '@keep', '知': '@keep', '识': '@keep', '意': '@keep',
  '己': '@blank', '而': '@blank', '于': '@blank', '之': '@blank', '它': '@blank', '她': '@blank', '又': '@blank',
  '再': '@blank', '更': '@blank', '别': '@blank', '太': '@blank', '还': '@blank', '让': '@blank', '从': '@blank',
  '向': '@blank', '但': '@blank', '因': '@blank', '所': '@blank', '然': '@blank', '么': '@blank', '什': '@blank',
  '怎': '@blank', '呢': '@blank', '吗': '@blank', '吧': '@blank', '哪': '@blank', '谁': '@blank', '最': '@blank',
  '每': '@blank', '并': '@blank', '比': '@blank', '另': '@blank', '且': '@blank', '便': '@blank',
  '王': 'crown', '力': '@keep', '步': 'footsteps', '丑': '@keep', '臭': '@keep', '勤': '@keep', '懒': '@keep',
  '算': 'calculator', '量': 'ruler-2', '即': '@blank',

  // ===== 750-799：温度、性质、方位、颜色、程度 =====
  '冷': 'temperature-snow', '热': 'temperature-sun', '干': '@keep', '湿': '@keep', '真': 'circle-check', '假': '@keep',
  '对': '@keep', '错': '@keep', '好': 'thumb-up', '坏': 'thumb-down', '长': 'arrows-horizontal', '短': 'arrows-minimize',
  '远': '@keep', '近': '@keep', '高': '@keep', '低': '@keep', '深': '@keep', '浅': '@keep',
  '快': '@keep', '慢': '@keep', '新': '@keep', '旧': '@keep', '难': '@keep', '易': '@keep',
  '轻': '@keep', '重': '@keep', '异': '@keep', '同': '@keep', '平': 'equal', '全': '@keep',
  '偏': '@keep', '青': '@keep', '紫': '@keep', '乌': '@keep', '灰': '@keep', '粉': '@keep',
  '温': '@keep', '凉': '@keep', '古': '@keep', '今': '@keep', '朝': '@keep', '夕': '@keep',
  '粗': '@keep', '细': '@keep', '胖': '@keep', '瘦': '@keep', '宽': '@keep', '窄': '@keep', '暖': '@keep',

  // ===== 800-849：状态、性质、评价 =====
  '冻': '@keep', '安': '@keep', '危': '@keep', '始': '@keep', '终': '@keep', '浓': '@keep', '淡': '@keep',
  '简': '@keep', '复': '@keep', '完': '@keep', '破': '@keep', '胜': '@keep', '败': '@keep', '尖': '@keep',
  '弯': '@keep', '直': '@keep', '亮': '@keep', '暗': '@keep', '闹': '@keep', '静': '@keep', '正': '@keep',
  '反': '@keep', '松': '@keep', '紧': '@keep', '空': '@keep', '满': '@keep', '忙': '@keep', '闲': '@keep',
  '无': '@blank', '非': '@blank', '主': '@keep', '次': '@keep', '壮': 'barbell', '弱': 'battery-1', '软': '@keep',
  '硬': '@keep', '首': '@keep', '尾': '@keep', '生': '@keep', '死': '@keep', '闭': '@keep', '合': '@keep',
  '清': '@keep', '浑': '@keep', '阴': '@keep', '阳': '@keep', '厚': '@keep', '薄': '@keep', '利': '@keep', '害': '@keep',

  // ===== 850-899：状态、社会、人物 =====
  '净': 'sparkles', '脏': '@keep', '曲': '@keep', '饿': '@keep', '饱': '@keep', '晨': 'sunrise', '暮': '@keep',
  '善': '@keep', '恶': '@keep', '亲': '@keep', '友': 'friends', '军': '@keep', '官': '@keep', '兵': '@keep',
  '将': '@keep', '师': '@keep', '战': '@keep', '士': '@keep', '令': '@keep',
  '车': 'car', '舟': 'sailboat', '船': 'ship', '道': 'road', '绳': '@keep',
  '国': 'flag-3', '省': 'map', '市': 'building-skyscraper', '州': 'map-2', '区': 'map-pin', '县': '@keep',
  '镇': 'building-community', '乡': '@keep', '村': 'building-cottage', '组': 'users-group', '队': '@keep',
  '户': '@keep', '居': '@keep', '民': 'users', '丁': '@blank', '员': 'user',
  '图': 'photo', '华': '@keep', '京': '@keep', '广': '@keep', '川': 'ripple', '肥': '@keep',
  '波': 'wave-sine', '原': '@keep',
  '加': 'plus', '减': 'minus', '乘': '@keep', '除': '@keep', '和': '@blank', '差': '@keep',
  '积': '@keep', '商': 'building-store', '点': 'circle-dot', '线': 'line', '面': '@keep',
  '方': 'square', '圆': 'circle', '梯': 'ladder', '球': 'ball-football', '环': 'oval',
  '崖': '@keep', '壁': 'wall', '坝': '@keep', '矿': 'pick', '窟': '@keep', '墙': 'wall', '梁': '@keep',
  '砖': '@keep', '瓦': '@keep', '潭': 'pool', '溪': 'ripple', '滩': 'beach', '峡': '@keep', '渠': '@keep',
  '亭': 'building-pavilion', '秘': 'lock', '律': 'gavel', '匠': 'hammer', '司': '@blank', '者': '@blank',
  '厨': 'chef-hat', '顾': '@keep', '警': '@keep', '邮': 'mail', '售': 'shopping-cart', '驾': '@keep',
  '颈': '@keep', '脑': 'brain', '胸': '@keep', '股': '@keep', '膝': '@keep', '臂': '@keep', '肘': '@keep',
  '陡': '@keep', '缓': '@keep', '巨': '@keep',

  // ===== 950-999：细微、四季、植物、矿物 =====
  '微': 'zoom-in', '寒': 'temperature-snow', '暑': '@keep', '刚': '@keep', '柔': '@keep', '矛': '@keep',
  '盾': '@keep', '祸': '@keep', '福': '@keep', '疏': '@keep', '敌': '@keep', '枯': '@keep', '荣': '@keep',
  '秃': '@keep', '碧': '@keep', '赤': '@keep', '苍': '@keep', '翠': '@keep', '朱': '@keep',
  '桐': 'tree', '枫': '@keep', '柏': '@keep', '棉': '@keep', '杉': '@keep', '柳': '@ai', '桂': 'tree',
  '柑': '@keep', '橙': 'lemon', '柿': '@keep', '枣': '@keep', '椰': '@keep', '柚': '@keep', '莓': '@keep',
  '蕉': '@keep', '秧': '@keep', '穗': 'wheat', '藤': '@keep', '植': 'plant-2', '茄': '@keep', '莲': '@keep',
  '稻': '@ai', '芝': '@keep', '菇': 'mushroom', '笋': 'plant-2',
  '钞': '@keep', '铜': '@keep', '银': '@keep', '铁': '@keep', '铅': '@keep', '煤': '@keep',

  // ===== 1000-1049：器物、动物、动作 =====
  '珠': '@keep', '壳': 'egg-cracked', '炉': '@keep', '壶': '@keep', '槽': '@keep', '席': '@keep', '纱': '@keep',
  '帘': '@keep', '镜': '@keep', '柜': '@keep', '秤': 'scale', '剪': 'scissors', '弓': '@keep', '箭': '@keep',
  '枪': '@keep', '炮': '@keep', '炸': '@keep', '烟': '@keep', '仗': '@keep', '灾': '@keep', '舰': 'ship',
  '帆': 'sailboat', '甲': '@keep', '猩': '@keep', '猬': '@keep', '骆': '@keep', '狸': '@keep', '鸦': '@keep',
  '鹊': '@keep', '雀': '@keep', '鹤': '@keep', '鹰': '@keep', '雁': '@keep', '翁': '@keep', '莺': '@keep',
  '燕': '@keep', '鸥': '@keep', '鹭': '@keep', '蝗': '@keep', '蝇': '@keep', '蝉': '@keep', '蟹': '@keep',
  '虾': '@keep', '蛛': 'spider', '蚕': '@keep', '摔': '@keep', '劈': '@keep', '揪': '@keep', '掐': '@keep',
  '锄': 'shovel',

  // ===== 1050-1078：动作 =====
  '晃': '@keep', '蹲': '@keep', '称': '@keep', '织': '@keep', '救': 'lifebuoy', '吵': '@keep', '披': '@keep',
  '抖': '@keep', '戴': '@keep', '掉': '@keep', '散': '@keep', '喘': 'lungs', '敬': '@keep', '充': '@keep',
  '捡': '@keep', '端': '@keep', '牵': '@keep', '翻': '@keep', '尝': '@keep', '猜': '@keep', '射': '@keep',
  '挖': '@keep', '垂': '@keep', '吼': '@keep', '遇': '@keep', '倒': '@keep', '哄': '@keep', '递': '@keep',
}
