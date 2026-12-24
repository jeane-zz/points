/**
 * 数学 17 级参数化题目生成器（北师大版一上 9 单元 + 一下 8 单元）。
 * 纯本地逻辑：不写库、不计分、不挂钩打卡。
 *
 * 设计要点：
 * - 每题有确定性 cardId（形如 L3:add:2+3 → 实际用 L3:add:2:3），作为掌握度与作答主键；
 * - questionFromId 可从 cardId 无损重建原题，使错卡复习能精确复现；
 * - 图片题单元（L2/L5/L6/L8/L11/L13/L15）标为二期，首期不产生空关卡题池。
 */
export type MathAnswerMode = 'choice' | 'input'

export interface MathQuestion {
  /** 确定性主键：L{level}:{type}:{payload...} */
  id: string
  level: number
  type: string
  prompt: string
  options?: string[]
  answer: string
  answerMode: MathAnswerMode
  tip?: string
}

export interface MathLevelMeta {
  level: number
  unit: string
  title: string
  supported: boolean
}

/** 北师大版 17 单元权威级别表（来源：幼小衔接内容清单.md §2） */
export const MATH_LEVELS: MathLevelMeta[] = [
  { level: 1, unit: '生活中的数', title: '0~10 认识 · 比大小', supported: true },
  { level: 2, unit: '比较', title: '比长短 · 高矮 · 轻重', supported: false },
  { level: 3, unit: '加与减（一）', title: '5 以内加减法', supported: true },
  { level: 4, unit: '分类', title: '按标准分类', supported: true },
  { level: 5, unit: '位置与顺序', title: '上下 · 前后 · 左右', supported: false },
  { level: 6, unit: '认识图形', title: '立体图形', supported: false },
  { level: 7, unit: '加与减（二）', title: '6~10 加减 · 连加连减', supported: true },
  { level: 8, unit: '认识钟表', title: '整时 · 半时', supported: false },
  { level: 9, unit: '20 以内的进位加法', title: '凑十法', supported: true },
  { level: 10, unit: '加与减（一）', title: '20 以内退位减法', supported: true },
  { level: 11, unit: '观察物体', title: '前后左右观察', supported: false },
  { level: 12, unit: '生活中的数', title: '100 以内认识 · 组成 · 比大小', supported: true },
  { level: 13, unit: '有趣的图形', title: '平面图形', supported: false },
  { level: 14, unit: '加与减（二）', title: '100 以内不进位/不退位加减', supported: true },
  { level: 15, unit: '认识人民币', title: '元角分 · 简单购物', supported: false },
  { level: 16, unit: '加与减（三）', title: '100 以内进位加 · 退位减', supported: true },
  { level: 17, unit: '找规律', title: '数字简单规律', supported: true },
]

export function getLevelMeta(level: number): MathLevelMeta | null {
  return MATH_LEVELS.find((m) => m.level === level) || null
}

export function getSupportedLevels(): number[] {
  return MATH_LEVELS.filter((m) => m.supported).map((m) => m.level)
}

export function isLevelSupported(level: number): boolean {
  const meta = getLevelMeta(level)
  return Boolean(meta && meta.supported)
}

function hashOf(str: string): number {
  let h = 5381
  for (let i = 0; i < str.length; i += 1) {
    h = ((h << 5) + h + str.charCodeAt(i)) >>> 0
  }
  return h
}

/** 确定性生成 4 个数值选项：正确答案 + 3 个邻近干扰项，答案位置按 id 轮换 */
function numberOptions(answer: number, id: string, min: number, max: number): string[] {
  const deltas = [1, -1, 2, -2, 10, -10, 3, -3, 5, -5]
  const rot = hashOf(id) % deltas.length
  const distractors: number[] = []
  for (let i = 0; i < deltas.length && distractors.length < 3; i += 1) {
    const v = answer + deltas[(i + rot) % deltas.length]
    if (v >= min && v <= max && v !== answer && !distractors.includes(v)) distractors.push(v)
  }
  for (let v = min; distractors.length < 3 && v <= max; v += 1) {
    if (v !== answer && !distractors.includes(v)) distractors.push(v)
  }
  const shift = hashOf(`pos:${id}`) % 4
  return Array.from({ length: 4 }, (_, i) =>
    String(i === shift ? answer : distractors.splice(0, 1)[0])
  )
}

/** 确定性轮换固定选项顺序 */
function rotateOptions(options: string[], id: string): string[] {
  const shift = hashOf(id) % options.length
  return options.slice(shift).concat(options.slice(0, shift))
}

const COMPARE_OPTIONS = ['<', '>', '=']

const CLASSIFY_ITEMS: Array<{ words: string; category: string; options: string[] }> = [
  { words: '苹果、香蕉、梨', category: '水果', options: ['水果', '蔬菜', '文具', '动物'] },
  { words: '白菜、萝卜、土豆', category: '蔬菜', options: ['水果', '蔬菜', '文具', '动物'] },
  { words: '铅笔、橡皮、尺子', category: '文具', options: ['玩具', '文具', '衣服', '餐具'] },
  { words: '小猫、小狗、小兔', category: '动物', options: ['水果', '动物', '植物', '交通工具'] },
  { words: '汽车、火车、轮船', category: '交通工具', options: ['交通工具', '文具', '家具', '动物'] },
  { words: '衬衫、裤子、帽子', category: '衣物', options: ['食物', '衣物', '家具', '文具'] },
  { words: '桌子、椅子、衣柜', category: '家具', options: ['家具', '动物', '水果', '文具'] },
  { words: '米饭、面条、馒头', category: '主食', options: ['水果', '主食', '衣物', '文具'] },
  { words: '太阳、月亮、星星', category: '天体', options: ['天体', '动物', '蔬菜', '家具'] },
  { words: '篮球、足球、跳绳', category: '体育用品', options: ['体育用品', '文具', '衣物', '餐具'] },
  { words: '杯子、碗、勺子', category: '餐具', options: ['餐具', '家具', '动物', '水果'] },
  { words: '松树、柳树、荷花', category: '植物', options: ['植物', '交通工具', '文具', '主食'] },
  { words: '红色、黄色、蓝色', category: '颜色', options: ['颜色', '水果', '文具', '动物'] },
  { words: '圆形、正方形、三角形', category: '形状', options: ['形状', '衣物', '家具', '餐具'] },
  { words: '医生、老师、警察', category: '职业', options: ['职业', '动物', '蔬菜', '文具'] },
  { words: '钢琴、小提琴、鼓', category: '乐器', options: ['乐器', '体育用品', '天体', '主食'] },
  { words: '晴天、下雨、下雪', category: '天气', options: ['天气', '植物', '家具', '衣物'] },
  { words: '眼睛、鼻子、小手', category: '身体部位', options: ['身体部位', '水果', '交通工具', '文具'] },
  { words: '牛奶、果汁、白开水', category: '饮料', options: ['饮料', '蔬菜', '动物', '餐具'] },
  { words: '蚂蚁、蜜蜂、蝴蝶', category: '昆虫', options: ['昆虫', '天体', '主食', '家具'] },
]

function intOf(raw: string | undefined): number | null {
  if (raw === undefined || !/^\d+$/.test(raw)) return null
  const n = Number(raw)
  return Number.isSafeInteger(n) ? n : null
}

function cmpAnswer(a: number, b: number): '<' | '>' | '=' {
  return a < b ? '<' : a > b ? '>' : '='
}

/** 由确定性 cardId 无损重建原题；非法或越界参数返回 null */
export function questionFromId(id: string): MathQuestion | null {
  if (typeof id !== 'string') return null
  const parts = id.split(':')
  const levelMatch = /^L(\d+)$/.exec(parts[0] || '')
  if (!levelMatch || parts.length < 3) return null
  const level = Number(levelMatch[1])
  if (!isLevelSupported(level)) return null
  const type = parts[1]
  const p = parts.slice(2)

  switch (level) {
    case 1: {
      if (type === 'cmp' && p.length === 2) {
        const a = intOf(p[0]); const b = intOf(p[1])
        if (a === null || b === null || a > 10 || b > 10) return null
        const answer = cmpAnswer(a, b)
        return {
          id, level, type, prompt: `比一比：${a} ○ ${b}，○ 里填什么？`,
          options: rotateOptions(COMPARE_OPTIONS, id), answer, answerMode: 'choice',
        }
      }
      if (type === 'near' && p.length === 2 && (p[1] === 'prev' || p[1] === 'next')) {
        const n = intOf(p[0])
        if (n === null || n > 10) return null
        const dir = p[1]
        if (dir === 'prev' && n < 1) return null
        if (dir === 'next' && n > 9) return null
        return {
          id, level, type,
          prompt: dir === 'prev' ? `${n} 的前一个数是几？` : `${n} 的后一个数是几？`,
          answer: String(dir === 'prev' ? n - 1 : n + 1),
          answerMode: 'input',
          tip: dir === 'prev' ? '往前数一个数' : '往后数一个数',
        }
      }
      return null
    }
    case 3: {
      if (type === 'add' && p.length === 2) {
        const a = intOf(p[0]); const b = intOf(p[1])
        if (a === null || b === null || a < 1 || b < 1 || a > 5 || b > 5 || a + b > 5) return null
        return { id, level, type, prompt: `${a} + ${b} = ?`, answer: String(a + b), answerMode: 'input' }
      }
      if (type === 'sub' && p.length === 2) {
        const a = intOf(p[0]); const b = intOf(p[1])
        if (a === null || b === null || a < 1 || b < 1 || a > 5 || b > a) return null
        return { id, level, type, prompt: `${a} - ${b} = ?`, answer: String(a - b), answerMode: 'input' }
      }
      return null
    }
    case 4: {
      if (type === 'classify' && p.length === 1) {
        const idx = intOf(p[0])
        if (idx === null || idx >= CLASSIFY_ITEMS.length) return null
        const item = CLASSIFY_ITEMS[idx]
        return {
          id, level, type, prompt: `「${item.words}」都属于哪一类？`,
          options: rotateOptions(item.options, id), answer: item.category, answerMode: 'choice',
        }
      }
      return null
    }
    case 7: {
      if (type === 'add' && p.length === 2) {
        const a = intOf(p[0]); const b = intOf(p[1])
        if (a === null || b === null || a < 1 || b < 1 || a > 9 || b > 9) return null
        const sum = a + b
        if (sum < 6 || sum > 10) return null
        return { id, level, type, prompt: `${a} + ${b} = ?`, answer: String(sum), answerMode: 'input' }
      }
      if (type === 'sub' && p.length === 2) {
        const a = intOf(p[0]); const b = intOf(p[1])
        if (a === null || b === null || a < 6 || a > 10 || b < 1 || b > a || a - b < 1) return null
        return { id, level, type, prompt: `${a} - ${b} = ?`, answer: String(a - b), answerMode: 'input' }
      }
      if (type === 'chain' && p.length === 4 && (p[3] === '+' || p[3] === '-')) {
        const a = intOf(p[0]); const b = intOf(p[1]); const c = intOf(p[2])
        if (a === null || b === null || c === null || a < 1 || a > 10 || b < 1 || c < 1) return null
        const val = p[3] === '+' ? a + b + c : a - b - c
        if (val < 0 || val > 10) return null
        return {
          id, level, type,
          prompt: p[3] === '+' ? `${a} + ${b} + ${c} = ?` : `${a} - ${b} - ${c} = ?`,
          answer: String(val), answerMode: 'input',
          tip: p[3] === '+' ? '从左往右一步一步算' : '先算前两个数，再减第三个数',
        }
      }
      return null
    }
    case 9: {
      if (type === 'add' && p.length === 2) {
        const a = intOf(p[0]); const b = intOf(p[1])
        if (a === null || b === null || a < 2 || b < 2 || a > 9 || b > 9) return null
        const sum = a + b
        if (sum <= 10 || sum > 20) return null
        return {
          id, level, type, prompt: `${a} + ${b} = ?`,
          answer: String(sum), answerMode: 'input', tip: '先凑成 10，再加剩下的',
        }
      }
      return null
    }
    case 10: {
      if (type === 'sub' && p.length === 2) {
        const a = intOf(p[0]); const b = intOf(p[1])
        if (a === null || b === null || a < 11 || a > 20 || b < 2 || b > 9) return null
        if (a % 10 >= b || a - b < 1) return null
        return {
          id, level, type, prompt: `${a} - ${b} = ?`,
          answer: String(a - b), answerMode: 'input', tip: '个位不够减，先从十位借 1 凑成 10',
        }
      }
      return null
    }
    case 12: {
      if (type === 'cmp' && p.length === 2) {
        const a = intOf(p[0]); const b = intOf(p[1])
        if (a === null || b === null || a < 10 || b < 10 || a > 99 || b > 99) return null
        return {
          id, level, type, prompt: `比一比：${a} ○ ${b}，○ 里填什么？`,
          options: rotateOptions(COMPARE_OPTIONS, id), answer: cmpAnswer(a, b), answerMode: 'choice',
          tip: '先比十位，十位相同再比个位',
        }
      }
      if (type === 'compose' && p.length === 2) {
        const t = intOf(p[0]); const o = intOf(p[1])
        if (t === null || o === null || t < 1 || t > 9 || o < 0 || o > 9) return null
        const ans = t * 10 + o
        return {
          id, level, type, prompt: `${t} 个十和 ${o} 个一合起来是多少？`,
          options: numberOptions(ans, id, 10, 99), answer: String(ans), answerMode: 'choice',
        }
      }
      if (type === 'digit' && p.length === 2 && (p[1] === 'ten' || p[1] === 'one')) {
        const n = intOf(p[0])
        if (n === null || n < 10 || n > 99) return null
        const digit = p[1] === 'ten' ? Math.floor(n / 10) : n % 10
        return {
          id, level, type, prompt: p[1] === 'ten' ? `${n} 里面有几个十？` : `${n} 里面有几个一？`,
          options: numberOptions(digit, id, 0, 9), answer: String(digit), answerMode: 'choice',
        }
      }
      return null
    }
    case 14: {
      if (type === 'add' && p.length === 2) {
        const a = intOf(p[0]); const b = intOf(p[1])
        if (a === null || b === null || a < 10 || b < 10 || a > 99 || b > 99) return null
        if (a % 10 + b % 10 >= 10 || a + b > 99) return null
        return { id, level, type, prompt: `${a} + ${b} = ?`, answer: String(a + b), answerMode: 'input' }
      }
      if (type === 'sub' && p.length === 2) {
        const a = intOf(p[0]); const b = intOf(p[1])
        if (a === null || b === null || a < 10 || b < 10 || a > 99 || b > 99) return null
        if (a % 10 < b % 10 || a - b < 1) return null
        return { id, level, type, prompt: `${a} - ${b} = ?`, answer: String(a - b), answerMode: 'input' }
      }
      return null
    }
    case 16: {
      if (type === 'add' && p.length === 2) {
        const a = intOf(p[0]); const b = intOf(p[1])
        if (a === null || b === null || a < 10 || b < 10 || a > 99 || b > 99) return null
        if (a % 10 + b % 10 < 10 || a + b > 100) return null
        return {
          id, level, type, prompt: `${a} + ${b} = ?`,
          answer: String(a + b), answerMode: 'input', tip: '个位满十，向十位进 1',
        }
      }
      if (type === 'sub' && p.length === 2) {
        const a = intOf(p[0]); const b = intOf(p[1])
        if (a === null || b === null || a < 10 || b < 10 || a > 99 || b > 99) return null
        if (a % 10 >= b % 10 || a < b) return null
        return {
          id, level, type, prompt: `${a} - ${b} = ?`,
          answer: String(a - b), answerMode: 'input', tip: '个位不够减，向十位借 1',
        }
      }
      return null
    }
    case 17: {
      if (type === 'seq' && p.length === 3) {
        const start = intOf(p[0]); const step = intOf(p[1]); const idx = intOf(p[2])
        if (start === null || step === null || idx === null) return null
        if (start > 100 || step > 10 || idx > 4) return null
        const items = Array.from({ length: 5 }, (_, i) => start + step * i)
        if (items.some((v) => v < 0 || v > 100)) return null
        const shown = items.map((v, i) => (i === idx ? '？' : String(v)))
        return {
          id, level, type,
          prompt: `找规律填数：${shown.join('，')}`,
          answer: String(items[idx]), answerMode: 'input', tip: '看看相邻两个数相差多少',
        }
      }
      return null
    }
    default:
      return null
  }
}

function pickInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1))
}

/** 为指定级别随机抽一个合法 cardId */
function randomIdForLevel(level: number, rng: () => number): string | null {
  switch (level) {
    case 1: {
      const branch = rng()
      if (branch < 0.4) return `L1:cmp:${pickInt(rng, 0, 10)}:${pickInt(rng, 0, 10)}`
      const n = pickInt(rng, 1, 9)
      return `L1:near:${n}:${rng() < 0.5 ? 'prev' : 'next'}`
    }
    case 3:
      return rng() < 0.5
        ? `L3:add:${pickInt(rng, 1, 4)}:${pickInt(rng, 1, 4)}`
        : `L3:sub:${pickInt(rng, 1, 5)}:${pickInt(rng, 1, 5)}`
    case 4:
      return `L4:classify:${pickInt(rng, 0, CLASSIFY_ITEMS.length - 1)}`
    case 7: {
      const branch = rng()
      if (branch < 0.35) return `L7:add:${pickInt(rng, 1, 9)}:${pickInt(rng, 1, 9)}`
      if (branch < 0.7) return `L7:sub:${pickInt(rng, 6, 10)}:${pickInt(rng, 1, 9)}`
      if (branch < 0.85) return `L7:chain:${pickInt(rng, 1, 4)}:${pickInt(rng, 1, 3)}:${pickInt(rng, 1, 3)}:+`
      return `L7:chain:${pickInt(rng, 8, 10)}:${pickInt(rng, 1, 4)}:${pickInt(rng, 1, 3)}:-`
    }
    case 9:
      return `L9:add:${pickInt(rng, 2, 9)}:${pickInt(rng, 2, 9)}`
    case 10:
      return `L10:sub:${pickInt(rng, 11, 20)}:${pickInt(rng, 2, 9)}`
    case 12: {
      const branch = rng()
      if (branch < 0.35) return `L12:cmp:${pickInt(rng, 10, 99)}:${pickInt(rng, 10, 99)}`
      if (branch < 0.7) return `L12:compose:${pickInt(rng, 1, 9)}:${pickInt(rng, 0, 9)}`
      return `L12:digit:${pickInt(rng, 10, 99)}:${rng() < 0.5 ? 'ten' : 'one'}`
    }
    case 14:
      return rng() < 0.5
        ? `L14:add:${pickInt(rng, 10, 80)}:${pickInt(rng, 10, 80)}`
        : `L14:sub:${pickInt(rng, 20, 99)}:${pickInt(rng, 10, 80)}`
    case 16:
      return rng() < 0.5
        ? `L16:add:${pickInt(rng, 10, 90)}:${pickInt(rng, 10, 90)}`
        : `L16:sub:${pickInt(rng, 20, 99)}:${pickInt(rng, 10, 90)}`
    case 17:
      return `L17:seq:${pickInt(rng, 0, 20)}:${pickInt(rng, 0, 8)}:${pickInt(rng, 0, 4)}`
    default:
      return null
  }
}

export function generateQuestion(level: number, rng: () => number = Math.random): MathQuestion | null {
  if (!isLevelSupported(level)) return null
  for (let i = 0; i < 80; i += 1) {
    const id = randomIdForLevel(level, rng)
    if (!id) continue
    const q = questionFromId(id)
    if (q) return q
  }
  return null
}

/** 一轮不重复题；题池不足时返回实际可生成的数量 */
export function generateRound(
  level: number,
  count = 8,
  rng: () => number = Math.random
): MathQuestion[] {
  if (!isLevelSupported(level) || count <= 0) return []
  const seen = new Set<string>()
  const list: MathQuestion[] = []
  const maxAttempts = count * 60
  for (let i = 0; i < maxAttempts && list.length < count; i += 1) {
    const q = generateQuestion(level, rng)
    if (!q || seen.has(q.id)) continue
    seen.add(q.id)
    list.push(q)
  }
  return list
}
