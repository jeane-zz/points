/**
 * 生成 1078 字全量详卡种子：
 * - 字序/字表取自 miniprogram/components/hanzi-flashcard/wordbank.ts（HANZI_LEARNING_ORDER）
 * - 已有 16 张手写详卡保留（cards.ts），其余字用开源字库补齐：
 *   pinyin-pro 取拼音、cnchar-words 取含该字的常用词（优先双字词）
 * - meaning/example/emoji 保留既有种子中已补齐的内容（见 scripts/apply-hanzi-*.js）
 * 运行：node scripts/generate-hanzi-cards.js
 */
const fs = require('fs')
const path = require('path')
const ts = require('typescript')
const pinyin = require('pinyin-pro').pinyin
const cncharWords = require('cnchar-words')

const ROOT = path.resolve(__dirname, '..')
const WORDBANK = path.join(ROOT, 'miniprogram/components/hanzi-flashcard/wordbank.ts')
const CARDS = path.join(ROOT, 'miniprogram/components/hanzi-flashcard/cards.ts')
const OUT = path.join(ROOT, 'cloud-content/hanziCards.seed.json')

// CC-CEDICT 补充词表：仅在 cnchar-words 无词时回退使用
const cedict = require(path.join(ROOT, 'node_modules/cc-cedict/data/dictionary.json'))
const cedictByChar = new Map()
for (const entry of cedict.all || []) {
  const simp = entry && entry[1]
  if (typeof simp !== 'string' || simp.length < 2 || simp.length > 3) continue
  if (!/^[\u4e00-\u9fa5]+$/.test(simp)) continue
  for (const ch of new Set(simp)) {
    let arr = cedictByChar.get(ch)
    if (!arr) {
      arr = []
      cedictByChar.set(ch, arr)
    }
    if (arr.indexOf(simp) < 0) arr.push(simp)
  }
}

function loadTsModule(file) {
  const src = fs.readFileSync(file, 'utf8')
  const js = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 },
  }).outputText
  const mod = { exports: {} }
  new Function('exports', 'module', js)(mod.exports, mod)
  return mod.exports
}

// cnchar-words 未收录的 89 字：手工补适龄常用词（避免 CC-CEDICT 生僻/成人化词）
const WORD_OVERRIDES = {
  哥: ['哥哥', '大哥', '表哥'],
  狗: ['小狗', '猎狗', '狗窝'],
  兔: ['兔子', '白兔', '小兔'],
  霜: ['霜冻', '白霜', '秋霜'],
  嫂: ['嫂子', '大嫂', '嫂嫂'],
  侄: ['侄子', '侄女', '侄儿'],
  肚: ['肚子', '肚皮', '肚脐'],
  鼻: ['鼻子', '鼻尖', '鼻孔'],
  杨: ['杨树', '杨柳', '白杨'],
  杏: ['杏子', '杏仁', '杏花'],
  菊: ['菊花', '秋菊', '野菊'],
  粽: ['粽子', '粽叶', '包粽子'],
  驴: ['小驴', '毛驴', '驴子'],
  鹅: ['白鹅', '天鹅', '鹅毛'],
  鸽: ['鸽子', '白鸽', '和平鸽'],
  狮: ['狮子', '雄狮', '舞狮'],
  豹: ['豹子', '猎豹', '金钱豹'],
  鹿: ['小鹿', '梅花鹿', '鹿角'],
  猴: ['猴子', '小猴', '猴王'],
  狐: ['狐狸', '白狐', '小狐狸'],
  蚊: ['蚊子', '蚊虫', '蚊香'],
  蚁: ['蚂蚁', '白蚁', '工蚁'],
  蝶: ['蝴蝶', '彩蝶', '蝶泳'],
  蜓: ['蜻蜓', '蜻蜓点水'],
  蛙: ['青蛙', '蛙泳', '田蛙'],
  龟: ['乌龟', '海龟', '龟壳'],
  伞: ['雨伞', '打伞', '伞柄'],
  勺: ['勺子', '汤勺', '铁勺'],
  桶: ['水桶', '木桶', '桶装'],
  酱: ['酱油', '果酱', '豆酱'],
  葱: ['大葱', '小葱', '葱花'],
  姜: ['生姜', '姜片', '姜茶'],
  蒜: ['大蒜', '蒜头', '蒜苗'],
  汤: ['喝汤', '汤圆', '鸡汤'],
  琴: ['钢琴', '弹琴', '口琴'],
  棵: ['一棵', '两棵', '几棵'],
  瓢: ['水瓢', '瓢虫', '木瓢'],
  炒: ['炒菜', '炒饭', '炒豆'],
  踩: ['踩水', '踩踏', '踩泥巴'],
  扛: ['扛起', '扛着', '肩扛'],
  晒: ['晒太阳', '晒干', '晒被子'],
  吗: ['好吗', '是吗', '对吗'],
  吧: ['好吧', '走吧', '来吧'],
  臭: ['臭味', '发臭', '臭豆腐'],
  崖: ['悬崖', '山崖', '崖壁'],
  砖: ['砖头', '红砖', '砖块'],
  溪: ['小溪', '溪水', '山溪'],
  亭: ['凉亭', '亭子', '报亭'],
  颈: ['颈部', '头颈', '颈椎'],
  膝: ['膝盖', '护膝', '屈膝'],
  臂: ['手臂', '双臂', '臂膀'],
  肘: ['手肘', '肘部', '胳膊肘'],
  秃: ['秃头', '光秃秃', '秃顶'],
  朱: ['朱红', '朱砂', '朱门'],
  桐: ['梧桐', '桐树', '油桐'],
  枫: ['枫树', '枫叶', '红枫'],
  杉: ['杉树', '水杉', '杉木'],
  柑: ['柑橘', '蜜柑', '柑子'],
  橙: ['橙子', '橙色', '橙汁'],
  椰: ['椰子', '椰树', '椰汁'],
  柚: ['柚子', '西柚', '蜜柚'],
  莓: ['草莓', '蓝莓', '莓果'],
  穗: ['稻穗', '麦穗', '穗子'],
  藤: ['藤蔓', '藤椅', '葡萄藤'],
  茄: ['茄子', '番茄', '茄果'],
  芝: ['芝麻', '灵芝', '芝士'],
  菇: ['蘑菇', '香菇', '金针菇'],
  壶: ['水壶', '茶壶', '酒壶'],
  槽: ['水槽', '槽口', '马槽'],
  秤: ['台秤', '秤砣', '磅秤'],
  弓: ['弓箭', '拉弓', '弓身'],
  帆: ['帆船', '风帆', '扬帆'],
  猩: ['猩猩', '黑猩猩', '大猩猩'],
  猬: ['刺猬', '小刺猬'],
  骆: ['骆驼', '骆驼队', '骆马'],
  狸: ['狐狸', '狸猫', '果子狸'],
  鸦: ['乌鸦', '寒鸦', '鸦雀'],
  鹊: ['喜鹊', '鹊桥', '山鹊'],
  莺: ['黄莺', '夜莺', '莺啼'],
  鸥: ['海鸥', '白鸥', '鸥鸟'],
  鹭: ['白鹭', '鹭鸟', '苍鹭'],
  蝗: ['蝗虫', '飞蝗', '蝗灾'],
  蝇: ['苍蝇', '蚊蝇', '灭蝇'],
  蟹: ['螃蟹', '大闸蟹', '蟹肉'],
  蛛: ['蜘蛛', '蛛网', '蛛丝'],
  劈: ['劈柴', '劈开', '劈成'],
  揪: ['揪住', '揪心', '揪出'],
  掐: ['掐指', '掐断', '掐住'],
  锄: ['锄头', '锄草', '锄地'],
}

function pickWords(char) {
  let all = []
  try {
    all = cncharWords(char)
  } catch (e) {
    all = []
  }
  const clean = Array.from(new Set((all || []).filter((w) => typeof w === 'string' && /^[\u4e00-\u9fa5]+$/.test(w) && w.includes(char))))
  const two = clean.filter((w) => w.length === 2)
  const three = clean.filter((w) => w.length === 3)
  let result = two.concat(three).slice(0, 3)
  if (result.length < 3) {
    const extra = (cedictByChar.get(char) || []).filter((w) => result.indexOf(w) < 0)
    const extraTwo = extra.filter((w) => w.length === 2)
    result = result.concat(extraTwo).slice(0, 3)
  }
  return result
}

function pickPinyin(char) {
  try {
    const arr = pinyin(char, { toneType: 'symbol', type: 'array' })
    const first = Array.isArray(arr) ? arr[0] : ''
    return typeof first === 'string' ? first : ''
  } catch (e) {
    return ''
  }
}

const bank = loadTsModule(WORDBANK)
const cardsMod = loadTsModule(CARDS)
const existing = new Map(cardsMod.HANZI_CARDS.map((c) => [c.char, c]))
const order = bank.HANZI_LEARNING_ORDER

if (!Array.isArray(order) || !order.length) {
  throw new Error('未读取到 HANZI_LEARNING_ORDER')
}
if (new Set(order).size !== order.length) {
  throw new Error('字表存在重复字')
}

// 保留既有种子中已补齐的文字释义（避免重新生成时丢失）
const existingMeanings = new Map()
const existingExamples = new Map()
const existingEmojis = new Map()
try {
  if (fs.existsSync(OUT)) {
    const prev = JSON.parse(fs.readFileSync(OUT, 'utf8'))
    for (const c of prev) {
      if (!c || !c.char) continue
      if (c.meaning) existingMeanings.set(c.char, c.meaning)
      if (c.example) existingExamples.set(c.char, c.example)
      if (c.emoji) existingEmojis.set(c.char, c.emoji)
    }
  }
} catch (e) {
  // 既有种子不可读时按空释义/空例句/空配图生成
}

const cards = order.map((char) => {
  const manual = existing.get(char)
  if (manual) {
    return { ...manual, version: 2, source: 'manual' }
  }
  return {
    char,
    pinyin: pickPinyin(char),
    meaning: existingMeanings.get(char) || '',
    example: existingExamples.get(char) || '',
    words: WORD_OVERRIDES[char] || pickWords(char),
    emoji: existingEmojis.get(char) || '',
    version: 2,
    source: 'pinyin-pro+cnchar-words',
  }
})

fs.mkdirSync(path.dirname(OUT), { recursive: true })
fs.writeFileSync(OUT, JSON.stringify(cards, null, 2) + '\n', 'utf8')

const missingPinyin = cards.filter((c) => !c.pinyin).map((c) => c.char)
const noWords = cards.filter((c) => !c.words.length).map((c) => c.char)
console.log('total', cards.length)
console.log('unique', new Set(cards.map((c) => c.char)).size)
console.log('missingPinyin', missingPinyin.length, missingPinyin.slice(0, 30))
console.log('noWords', noWords.length, noWords.slice(0, 30))
console.log('sample', JSON.stringify(cards.slice(16, 22)))
