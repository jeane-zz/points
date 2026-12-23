// 汉字闪卡字库：按《幼小衔接学前1000字识字计划》125 天字表整理，另附常用字补充批次。
// 纯学习内容数据：不写库、不计分、不挂钩打卡/积分。
// 分层约定：本文件存「汉字 + 天数 + 主题分组 / 补充批次」；拼音/释义/组词/配图见 cards.ts，按天逐步补齐。
// 来源约定：HANZI_DAYS 为原计划字表（保持原序原字数）；SUPPLEMENT_BATCHES 为按阅读频次补充的常用字，非原计划内容。

export interface HanziGroup {
  id: string
  title: string
  startDay: number
  endDay: number
}

export interface HanziDay {
  day: number
  chars: string[]
  groupId: string
}

/** 14 个主题分组（按原计划天数连续切分，共 125 天） */
export const HANZI_GROUPS: HanziGroup[] = [
  { id: 'number', title: '数字与数量', startDay: 1, endDay: 3 },
  { id: 'nature', title: '天地自然 · 方位时间 · 山水地貌', startDay: 4, endDay: 15 },
  { id: 'people', title: '场所 · 亲属 · 职业', startDay: 16, endDay: 23 },
  { id: 'body', title: '身体部位', startDay: 24, endDay: 27 },
  { id: 'opposite', title: '颜色 · 性质 · 反义对比', startDay: 28, endDay: 45 },
  { id: 'plant', title: '植物 · 花果 · 农作物 · 食物', startDay: 46, endDay: 53 },
  { id: 'object', title: '衣物 · 文具 · 家具 · 器物 · 钱财 · 餐具', startDay: 54, endDay: 65 },
  { id: 'society', title: '军政 · 武器 · 交通 · 行政区划', startDay: 66, endDay: 71 },
  { id: 'feeling', title: '饮食味觉 · 情绪感受 · 医疗', startDay: 72, endDay: 77 },
  { id: 'art', title: '语文科艺 · 乐器艺术', startDay: 78, endDay: 81 },
  { id: 'measure', title: '量词', startDay: 82, endDay: 87 },
  { id: 'math', title: '运算 · 图形', startDay: 88, endDay: 89 },
  { id: 'animal', title: '动物', startDay: 90, endDay: 96 },
  { id: 'action', title: '动作与认知动词', startDay: 97, endDay: 125 },
]

/** 每行的下标即「第 N 天」，字符串按单字拆分 */
const DAY_CHARS: string[] = [
  '一二三四五六七八', // 第 1 天
  '九十半两几数大小', // 第 2 天
  '百千万亿多少单双', // 第 3 天
  '天地人金木水火土', // 第 4 天
  '日月星云山石田禾', // 第 5 天
  '东西南北上下左右', // 第 6 天
  '前后里外顶底中边', // 第 7 天
  '春夏秋冬年季周夜', // 第 8 天
  '早午晚昨明时分秒', // 第 9 天
  '江河湖海雨雪冰霜', // 第 10 天
  '雷电光风露雾虹霞', // 第 11 天
  '洋岛岭潭泉溪滩峡', // 第 12 天
  '池湾桥岸塘渠沟井', // 第 13 天
  '坡崖壁洞坑坝厂矿', // 第 14 天
  '亭窟墙梁砖沙泥瓦', // 第 15 天
  '城路店家校街院庙', // 第 16 天
  '爸妈爷奶姐妹哥弟', // 第 17 天
  '夫妻公婆伯叔姑姨', // 第 18 天
  '男女老幼儿孙嫂侄', // 第 19 天
  '孩子娃娘父母童伴', // 第 20 天
  '工农演导护渔驾售', // 第 21 天
  '旅消警邮助厨服顾', // 第 22 天
  '秘律匠机司作者', // 第 23 天：原文仅 7 字，待核对补齐
  '口目耳头脸舌牙发', // 第 24 天
  '嘴颈眼脑眉手足胸', // 第 25 天
  '背身脚股腿腰肚膝', // 第 26 天
  '指鼻肩臂皮心骨肘', // 第 27 天
  '黑白红黄蓝绿青紫', // 第 28 天
  '乌灰碧赤粉苍翠朱', // 第 29 天
  '冷热温凉干湿真假', // 第 30 天
  '对错好坏古今朝夕', // 第 31 天
  '长短远近高低深浅', // 第 32 天
  '粗细胖瘦宽窄暖冻', // 第 33 天
  '安危始终浓淡简复', // 第 34 天
  '完破枯荣胜败尖秃', // 第 35 天
  '弯直亮暗闹静快慢', // 第 36 天
  '出入正反松紧空满', // 第 37 天
  '忙闲无有是非主次', // 第 38 天
  '壮弱软硬新旧首尾', // 第 39 天
  '生死闭合清浑阴阳', // 第 40 天
  '难易厚薄轻重利害', // 第 41 天
  '净脏平曲全偏异同', // 第 42 天
  '陡缓巨微寒暑刚柔', // 第 43 天
  '矛盾饿饱晨暮善恶', // 第 44 天
  '亲疏祸福敌友你我', // 第 45 天
  '花草树林森丛坪园', // 第 46 天
  '杨桐枫柏棉杉柳桂', // 第 47 天
  '桃李杏苹柑橙柿枣', // 第 48 天
  '梨蕉椰柚莓瓜果免', // 第 49 天：「免」位于水果组，疑似错字，按原文保留待核对
  '梅兰竹菊荷仙谷麦', // 第 50 天
  '豆菜肉蛋饭粮米粽', // 第 51 天
  '秧芽苗穗根叶枝藤', // 第 52 天
  '植茄莲稻芝茶菇笋', // 第 53 天
  '衣裤鞋套裙帽衫领', // 第 54 天
  '书包纸笔本刀尺灯', // 第 55 天
  '伞表针扣巾旗剪秤', // 第 56 天
  '房屋楼塔舍牢场宿', // 第 57 天
  '室厅门窗台柱杆床', // 第 58 天
  '板炉壶杯槽席钟纱', // 第 59 天
  '桌椅柜帘被镜布丝', // 第 60 天
  '物影像景票币贝钱', // 第 61 天
  '钞元角财富贵穷货', // 第 62 天
  '铜银铁铅玉煤珠壳', // 第 63 天
  '锅碗勺盆盘篮桶袋', // 第 64 天
  '油盐酱醋葱姜蒜汤', // 第 65 天
  '军官兵将师战士令', // 第 66 天
  '弓箭枪炮炸烟仗灾', // 第 67 天
  '车舟船道帆舰甲绳', // 第 68 天
  '国省市州区县镇乡', // 第 69 天
  '村组队户居民丁员', // 第 70 天
  '图华京广川肥波原', // 第 71 天
  '吃喷饮咬吐品吞喂', // 第 72 天
  '味酸甜苦辣咸甘香', // 第 73 天
  '累疲渴痛急怕气愿', // 第 74 天
  '兴欢情吓谢忘恋感', // 第 75 天
  '喜怒哀乐惊恐悲爱', // 第 76 天
  '病医药疼伤望闻诊', // 第 77 天
  '字词句段诗歌文课', // 第 78 天
  '语英音科体美自理', // 第 79 天
  '锣鼓号筝笛琴胡铃', // 第 80 天
  '棋画法刻彩色声调', // 第 81 天
  '只位支朵条匹片盒', // 第 82 天
  '座张件架块团瓶滴', // 第 83 天
  '个册辆遍篇棵间阵', // 第 84 天
  '群堆处株扇把则幅', // 第 85 天
  '颗行粒种部节封轮', // 第 86 天
  '孔堵瓢串份列枚堂', // 第 87 天
  '加减乘除和差积商', // 第 88 天
  '点线面方圆梯球环', // 第 89 天
  '牛马羊猪狗驴猫兔', // 第 90 天
  '鸡鸭鹅鸽鸦鹊雀鹤', // 第 91 天
  '虎狮熊豹狼龙蛇象', // 第 92 天
  '鹿猴猩狐骆猬鼠狸', // 第 93 天
  '鸟鹰雁翁莺燕鸥鹭', // 第 94 天
  '虫蚊蚁蝶蜓蜂蛛蚕', // 第 95 天
  '蝗蝇蝉鱼蛙龟蟹虾', // 第 96 天
  '归离沉浮去来笑哭', // 第 97 天
  '开关买卖坐站推拉', // 第 98 天
  '升落立躺走停睡醒', // 第 99 天
  '伸缩收放呼吸穿脱', // 第 100 天
  '进退得失断续存亡', // 第 101 天
  '跳踢拍打喊叫采取', // 第 102 天
  '挑拿找搬握拖追拦', // 第 103 天
  '冲闯奔逃滚仰荡隆', // 第 104 天
  '飞飘擦摘送迎招炒', // 第 105 天
  '跑爬动闪烧摆泼转', // 第 106 天
  '投靠吹唱淋浇扔接', // 第 107 天
  '扫洗托砍拨敲挤压', // 第 108 天
  '刮削踩铺甩盖扛揪', // 第 109 天
  '扭刺绕盛造换埋运', // 第 110 天
  '登围拌摔夹贴骑裁', // 第 111 天
  '刷割捕躲晒洒扑游', // 第 112 天
  '掏抽叹盼摇栽抢劈', // 第 113 天
  '碰锄照弃训晃抓赶', // 第 114 天
  '滑蹲称织救吵披抖', // 第 115 天
  '引戴掉留住休散掐', // 第 116 天
  '往回跟变做现展起', // 第 117 天
  '折祝寻喘敬充丢含', // 第 118 天
  '提举捉挂拔捧抬抱', // 第 119 天
  '捡端牵翻尝猜射挖', // 第 120 天
  '垂吼遇倒玩交哄递', // 第 121 天
  '补带给过要使弄连', // 第 122 天
  '教学问答听说读写', // 第 123 天
  '记认思想看讲评懂', // 第 124 天
  '习奖劝告抄知识意', // 第 125 天
]

function groupOfDay(day: number): string {
  const found = HANZI_GROUPS.find((g) => day >= g.startDay && day <= g.endDay)
  return found ? found.id : 'unknown'
}

/** 125 天计划字表（每天 8 字；第 23 天原文仅 7 字） */
export const HANZI_DAYS: HanziDay[] = DAY_CHARS.map((raw, index) => ({
  day: index + 1,
  chars: Array.from(raw),
  groupId: groupOfDay(index + 1),
}))

/** 全量字序列（保持原计划顺序，未去重） */
export const HANZI_ALL_CHARS: string[] = HANZI_DAYS.reduce<string[]>(
  (acc, item) => acc.concat(item.chars),
  []
)

/** 取某一天的字 */
export function getDayChars(day: number): string[] {
  const found = HANZI_DAYS.find((item) => item.day === day)
  return found ? found.chars.slice() : []
}

/** 取某个主题分组下的全部天 */
export function getGroupDays(groupId: string): HanziDay[] {
  return HANZI_DAYS.filter((item) => item.groupId === groupId)
}

export interface WordBankAudit {
  expectedDays: number
  actualDays: number
  totalChars: number
  uniqueChars: number
  /** 字数不等于 8 的天 */
  invalidDays: number[]
  /** 跨天重复出现的字（字 -> 天数列表） */
  duplicates: Array<{ char: string; days: number[] }>
}

/** 字库自检：校验天数、每天字数、重复字，供开发期与单测调用 */
export function validateWordBank(expectedPerDay = 8): WordBankAudit {
  const dayCount = new Map<string, number[]>()
  const invalidDays: number[] = []
  HANZI_DAYS.forEach((item) => {
    if (item.chars.length !== expectedPerDay) invalidDays.push(item.day)
    item.chars.forEach((char) => {
      const days = dayCount.get(char)
      if (days) days.push(item.day)
      else dayCount.set(char, [item.day])
    })
  })
  const duplicates: Array<{ char: string; days: number[] }> = []
  dayCount.forEach((days, char) => {
    if (days.length > 1) duplicates.push({ char, days })
  })
  return {
    expectedDays: 125,
    actualDays: HANZI_DAYS.length,
    totalChars: HANZI_ALL_CHARS.length,
    uniqueChars: dayCount.size,
    invalidDays,
    duplicates,
  }
}

export interface SupplementBatch {
  id: string
  title: string
  chars: string[]
}

/** 原计划偏具象名词/动词、几乎不收虚词，故按阅读频次补充 79 个常用字，分 3 批 */
export const SUPPLEMENT_BATCHES: SupplementBatch[] = [
  {
    id: 'core-function',
    title: '高频功能字 · 核心',
    chars: Array.from('的在了不就也都到会很着没这那们以为能用他'),
  },
  {
    id: 'extended-function',
    title: '高频功能字 · 扩展',
    chars: Array.from('己而于之它她又再更别太还让从向但因所然么什怎呢吗吧哪谁最每并'),
  },
  {
    id: 'reading-content',
    title: '阅读高频实词',
    chars: Array.from('见话言名比王力步事成岁喝帮丑臭朋勤懒算量等各另些且或如便即'),
  },
]

/** 补充字序列（按批次顺序，未去重） */
export const SUPPLEMENT_ALL_CHARS: string[] = SUPPLEMENT_BATCHES.reduce<string[]>(
  (acc, batch) => acc.concat(batch.chars),
  []
)

/** 完整字库：原 125 天计划字 + 补充常用字（共 1078 字） */
export const HANZI_WORDBANK_CHARS: string[] = HANZI_ALL_CHARS.concat(SUPPLEMENT_ALL_CHARS)

/** 取某补充批次的字 */
export function getSupplementBatch(batchId: string): string[] {
  const found = SUPPLEMENT_BATCHES.find((batch) => batch.id === batchId)
  return found ? found.chars.slice() : []
}

export interface SupplementAudit {
  plannedChars: number
  supplementChars: number
  totalChars: number
  uniqueChars: number
  /** 补充字内部重复 */
  internalDuplicates: string[]
  /** 与原 125 天计划字表重叠的字 */
  overlapWithPlan: string[]
}

/** 补充字自检：校验补充字不与原计划冲突、且自身无重复 */
export function validateSupplement(): SupplementAudit {
  const planned = new Set(HANZI_ALL_CHARS)
  const seen = new Set<string>()
  const internalDuplicates: string[] = []
  const overlapWithPlan: string[] = []
  SUPPLEMENT_ALL_CHARS.forEach((char) => {
    if (seen.has(char)) internalDuplicates.push(char)
    seen.add(char)
    if (planned.has(char)) overlapWithPlan.push(char)
  })
  return {
    plannedChars: HANZI_ALL_CHARS.length,
    supplementChars: SUPPLEMENT_ALL_CHARS.length,
    totalChars: HANZI_WORDBANK_CHARS.length,
    uniqueChars: new Set(HANZI_WORDBANK_CHARS).size,
    internalDuplicates,
    overlapWithPlan,
  }
}

// ============================================================
// 由易到难学习序列（打乱原 125 天主题顺序，仅重排学习先后）
// 依据：笔画少 / 独体象形 / 具象高频 在前；抽象功能字 / 复杂合体 / 低频书面字 在后。
// 不声称逐字精确笔画升序；档位与档内优先序均可按需调整。
// ============================================================

export type DifficultyTier = 1 | 2 | 3 | 4 | 5

export interface DifficultyTierInfo {
  tier: DifficultyTier
  title: string
  description: string
}

export const DIFFICULTY_TIERS: DifficultyTierInfo[] = [
  { tier: 1, title: '启蒙 · 最易', description: '1–5 画高频独体、象形、数字、方位、身体与常见具象字' },
  { tier: 2, title: '基础 · 具象', description: '常见名词、亲属、动物植物、核心功能字与基础动作' },
  { tier: 3, title: '进阶 · 常用', description: '高频动作、量词、扩展功能字、阅读实词、情绪与器物' },
  { tier: 4, title: '提高 · 抽象', description: '反义性质、运算图形、军政区划、学科艺术等抽象字' },
  { tier: 5, title: '挑战 · 难字', description: '笔画多、结构复杂或低频书面字，放在最后集中攻克' },
]

/** 各主题分组的默认难度档 */
const GROUP_DEFAULT_TIER: Record<string, DifficultyTier> = {
  number: 2,
  nature: 2,
  people: 2,
  body: 2,
  opposite: 4,
  plant: 2,
  object: 3,
  society: 4,
  feeling: 3,
  art: 3,
  measure: 3,
  math: 4,
  animal: 2,
  action: 3,
}

/** 补充字批次的默认难度档 */
const SUPPLEMENT_DEFAULT_TIER: Record<string, DifficultyTier> = {
  'core-function': 2,
  'extended-function': 3,
  'reading-content': 3,
}

/** 最易 101 字：按由易到难精排，优先于任何分组默认档 */
export const TIER1_PRIORITY =
  '一二三四五六七八九十' +
  '大小多少上下左右前后里外中' +
  '天地人日月水火山石田禾金木土' +
  '风雨云电光冰雪' +
  '口目耳手足头心牙舌' +
  '爸妈爷奶哥姐弟妹' +
  '牛羊马猪狗猫兔' +
  '花草树叶果米豆菜瓜' +
  '白红黄蓝黑绿' +
  '来去出入开关坐站走' +
  '不也了在有是我你他'

/** 笔画多 / 低频书面字：统一推到最后一档 */
export const TIER5_CHARS =
  '崖壁坝矿窟墙梁砖瓦潭溪滩峡渠亭' +
  '秘律匠司者厨顾警邮售驾' +
  '颈脑胸股膝臂肘' +
  '陡缓巨微寒暑刚柔矛盾祸福疏敌枯荣秃碧赤苍翠朱' +
  '桐枫柏棉杉柳桂柑橙柿枣椰柚莓蕉秧穗藤植茄莲稻芝菇笋' +
  '钞铜银铁铅煤珠壳炉壶槽席纱帘镜柜秤剪' +
  '弓箭枪炮炸烟仗灾舰帆甲' +
  '猩猬骆狸鸦鹊雀鹤鹰雁翁莺燕鸥鹭蝗蝇蝉蟹虾蛛蚕' +
  '摔劈揪掐锄晃蹲称织救吵披抖戴掉散喘敬充捡端牵翻尝猜射挖垂吼遇倒哄递'

/** 各档内部优先顺序（档内先按此顺序，其余字按原字库顺序稳定排列） */
const TIER_PRIORITY: Record<DifficultyTier, string> = {
  1: TIER1_PRIORITY,
  2: '的会能用们江河湖海家校书纸笔衣裤鞋帽车船门窗床桌椅碗勺叔姑姨伯',
  3: '见话言名事成岁帮朋等各些或如吃喝看听读说写问答记认思想',
  4: '冷热干湿真假对错好坏长短远近高低深浅快慢新旧难易轻重异同平行全偏',
  5: TIER5_CHARS,
}

function buildDefaultTierMap(): Map<string, DifficultyTier> {
  const map = new Map<string, DifficultyTier>()
  HANZI_DAYS.forEach((item) => {
    const tier = GROUP_DEFAULT_TIER[item.groupId] ?? 3
    item.chars.forEach((char) => map.set(char, tier))
  })
  SUPPLEMENT_BATCHES.forEach((batch) => {
    const tier = SUPPLEMENT_DEFAULT_TIER[batch.id] ?? 3
    batch.chars.forEach((char) => map.set(char, tier))
  })
  Array.from(TIER5_CHARS).forEach((char) => map.set(char, 5))
  Array.from(TIER1_PRIORITY).forEach((char) => map.set(char, 1))
  return map
}

const DEFAULT_TIER_BY_CHAR = buildDefaultTierMap()
const PRIORITY_INDEX: Record<DifficultyTier, Map<string, number>> = {
  1: new Map(),
  2: new Map(),
  3: new Map(),
  4: new Map(),
  5: new Map(),
}
const TIER_KEYS: DifficultyTier[] = [1, 2, 3, 4, 5]
TIER_KEYS.forEach((tier) => {
  Array.from(TIER_PRIORITY[tier]).forEach((char, index) => {
    PRIORITY_INDEX[tier].set(char, index)
  })
})
const ORIGINAL_INDEX = new Map<string, number>()
HANZI_WORDBANK_CHARS.forEach((char, index) => ORIGINAL_INDEX.set(char, index))

/** 取某字的难度档（1 最易，5 最难） */
export function getCharTier(char: string): DifficultyTier {
  return DEFAULT_TIER_BY_CHAR.get(char) ?? 3
}

/** 全量 1078 字按「由易到难」排列的学习序列 */
export const HANZI_LEARNING_ORDER: string[] = HANZI_WORDBANK_CHARS.slice().sort((a, b) => {
  const tierA = getCharTier(a)
  const tierB = getCharTier(b)
  if (tierA !== tierB) return tierA - tierB
  const priorityA = PRIORITY_INDEX[tierA].get(a) ?? Number.MAX_SAFE_INTEGER
  const priorityB = PRIORITY_INDEX[tierB].get(b) ?? Number.MAX_SAFE_INTEGER
  if (priorityA !== priorityB) return priorityA - priorityB
  return (ORIGINAL_INDEX.get(a) ?? 0) - (ORIGINAL_INDEX.get(b) ?? 0)
})

export interface LearningDay {
  day: number
  chars: string[]
  tier: DifficultyTier
}

/** 按每天 8 字切分的新学习日程（1078 字 → 135 天，末日 6 字） */
export function buildLearningDays(perDay = 8): LearningDay[] {
  const days: LearningDay[] = []
  for (let i = 0; i < HANZI_LEARNING_ORDER.length; i += perDay) {
    const chars = HANZI_LEARNING_ORDER.slice(i, i + perDay)
    days.push({ day: days.length + 1, chars, tier: getCharTier(chars[0]) })
  }
  return days
}

export const HANZI_LEARNING_DAYS: LearningDay[] = buildLearningDays()

/** 取新顺序下第 N 天应学的字 */
export function getLearningDay(day: number, perDay = 8): string[] {
  const start = (day - 1) * perDay
  if (day < 1 || start >= HANZI_LEARNING_ORDER.length) return []
  return HANZI_LEARNING_ORDER.slice(start, start + perDay)
}

export interface LearningOrderAudit {
  totalChars: number
  uniqueChars: number
  missingFromBank: string[]
  extraNotInBank: string[]
  tierCounts: Record<DifficultyTier, number>
  tiersMonotonic: boolean
}

/** 学习序列自检：覆盖完整、无重复、档位单调不减 */
export function validateLearningOrder(): LearningOrderAudit {
  const bankSet = new Set(HANZI_WORDBANK_CHARS)
  const seen = new Set<string>()
  const tierCounts: Record<DifficultyTier, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
  let tiersMonotonic = true
  let previousTier: DifficultyTier = 1
  HANZI_LEARNING_ORDER.forEach((char) => {
    seen.add(char)
    const tier = getCharTier(char)
    tierCounts[tier] += 1
    if (tier < previousTier) tiersMonotonic = false
    previousTier = tier
  })
  return {
    totalChars: HANZI_LEARNING_ORDER.length,
    uniqueChars: seen.size,
    missingFromBank: Array.from(bankSet).filter((char) => !seen.has(char)),
    extraNotInBank: Array.from(seen).filter((char) => !bankSet.has(char)),
    tierCounts,
    tiersMonotonic,
  }
}
