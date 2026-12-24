import {
  MATH_LEVELS,
  getSupportedLevels,
  isLevelSupported,
  questionFromId,
  generateQuestion,
  generateRound,
} from './math-generator'

function seededRng(seed = 42): () => number {
  let s = seed >>> 0
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
}

const SUPPORTED = [1, 3, 4, 7, 9, 10, 12, 14, 16, 17]

describe('数学 17 级题目生成器', () => {
  it('17 级元数据与北师大版权威级别表一致', () => {
    expect(MATH_LEVELS).toHaveLength(17)
    expect(MATH_LEVELS.map((m) => m.level)).toEqual(Array.from({ length: 17 }, (_, i) => i + 1))
    expect(MATH_LEVELS[0]).toMatchObject({ level: 1, unit: '生活中的数', supported: true })
    expect(MATH_LEVELS[7]).toMatchObject({ level: 8, unit: '认识钟表', supported: false })
    expect(MATH_LEVELS[16]).toMatchObject({ level: 17, unit: '找规律', supported: true })
    expect(getSupportedLevels()).toEqual(SUPPORTED)
    SUPPORTED.forEach((lv) => expect(isLevelSupported(lv)).toBe(true))
    ;[2, 5, 6, 8, 11, 13, 15].forEach((lv) => {
      expect(isLevelSupported(lv)).toBe(false)
      expect(generateRound(lv, 8, seededRng())).toEqual([])
    })
  })

  it('每个支持级别生成 20 题：答案唯一、选项无重复、id 确定性可还原错卡', () => {
    for (const level of SUPPORTED) {
      const round = generateRound(level, 20, seededRng(level * 7))
      expect(round.length).toBe(20)
      const ids = new Set<string>()
      for (const q of round) {
        expect(q.id.startsWith(`L${level}:`)).toBe(true)
        expect(ids.has(q.id)).toBe(false)
        ids.add(q.id)
        expect(q.prompt).toBeTruthy()
        expect(q.answer).toBeTruthy()
        expect(q.answerMode === 'choice' || q.answerMode === 'input').toBe(true)
        if (q.answerMode === 'choice') {
          expect(q.options!.length).toBeGreaterThanOrEqual(3)
          expect(new Set(q.options).size).toBe(q.options!.length)
          expect(q.options).toContain(q.answer)
        } else {
          expect(q.options).toBeUndefined()
          expect(/^\d+$/.test(q.answer)).toBe(true)
        }
        // 错卡还原：由确定性 cardId 重建完全相同的题目
        expect(questionFromId(q.id)).toEqual(q)
      }
    }
  })

  it('L1 比大小与相邻数：数值在 0~10', () => {
    const q = questionFromId('L1:cmp:3:5')
    expect(q).toMatchObject({ level: 1, answer: '<', answerMode: 'choice' })
    expect(questionFromId('L1:cmp:8:8')?.answer).toBe('=')
    expect(questionFromId('L1:near:7:next')?.answer).toBe('8')
    expect(questionFromId('L1:near:7:prev')?.answer).toBe('6')
    expect(questionFromId('L1:near:0:prev')).toBeNull()
  })

  it('L3 5 以内加减：无超范围与负数', () => {
    expect(questionFromId('L3:add:2:3')?.answer).toBe('5')
    expect(questionFromId('L3:sub:5:2')?.answer).toBe('3')
    expect(questionFromId('L3:add:4:4')).toBeNull()
    expect(questionFromId('L3:sub:2:5')).toBeNull()
    for (const q of generateRound(3, 20, seededRng())) {
      const nums = q.id.split(':').slice(2).map(Number)
      expect(nums[0]).toBeLessThanOrEqual(5)
      expect(nums[1]).toBeLessThanOrEqual(5)
      expect(Number(q.answer)).toBeGreaterThanOrEqual(0)
      expect(Number(q.answer)).toBeLessThanOrEqual(5)
    }
  })

  it('L7 6~10 加减与连加连减：结果在 0~10', () => {
    expect(questionFromId('L7:add:6:4')?.answer).toBe('10')
    expect(questionFromId('L7:chain:2:3:1:+')?.answer).toBe('6')
    expect(questionFromId('L7:chain:10:3:2:-')?.answer).toBe('5')
    for (const q of generateRound(7, 20, seededRng())) {
      expect(Number(q.answer)).toBeGreaterThanOrEqual(0)
      expect(Number(q.answer)).toBeLessThanOrEqual(10)
    }
  })

  it('L9 进位加法、L10 退位减法：严格符合凑十/退位条件', () => {
    const add = questionFromId('L9:add:9:5')
    expect(add?.answer).toBe('14')
    expect(questionFromId('L9:add:2:3')).toBeNull() // 不进位
    expect(questionFromId('L9:add:9:9')?.answer).toBe('18')
    const sub = questionFromId('L10:sub:15:8')
    expect(sub?.answer).toBe('7')
    expect(questionFromId('L10:sub:15:3')).toBeNull() // 不退位
    for (const q of generateRound(9, 20, seededRng())) {
      const [a, b] = q.id.split(':').slice(2).map(Number)
      expect(a + b).toBeGreaterThan(10)
      expect(a + b).toBeLessThanOrEqual(20)
      expect(Number(q.answer)).toBe(a + b)
    }
    for (const q of generateRound(10, 20, seededRng())) {
      const [a, b] = q.id.split(':').slice(2).map(Number)
      expect(a % 10).toBeLessThan(b)
      expect(Number(q.answer)).toBe(a - b)
    }
  })

  it('L12 100 以内组成与比大小、L14 不进位/不退位、L16 进位/退位', () => {
    expect(questionFromId('L12:cmp:38:47')?.answer).toBe('<')
    expect(questionFromId('L12:compose:3:5')?.answer).toBe('35')
    expect(questionFromId('L12:digit:47:ten')?.answer).toBe('4')
    expect(questionFromId('L14:add:23:41')?.answer).toBe('64')
    expect(questionFromId('L14:add:28:43')).toBeNull() // 个位进位
    expect(questionFromId('L14:sub:58:23')?.answer).toBe('35')
    expect(questionFromId('L14:sub:52:28')).toBeNull() // 个位退位
    expect(questionFromId('L16:add:47:35')?.answer).toBe('82')
    expect(questionFromId('L16:add:23:41')).toBeNull() // 不进位
    expect(questionFromId('L16:sub:82:27')?.answer).toBe('55')
    expect(questionFromId('L16:sub:58:23')).toBeNull() // 不退位
  })

  it('L17 数字规律：等差与重复规律答案正确', () => {
    expect(questionFromId('L17:seq:2:2:4')?.answer).toBe('10')
    expect(questionFromId('L17:seq:1:0:4')?.answer).toBe('1')
    for (const q of generateRound(17, 20, seededRng())) {
      expect(Number(q.answer)).toBeGreaterThanOrEqual(0)
      expect(Number(q.answer)).toBeLessThanOrEqual(100)
    }
  })

  it('非法 id 返回 null，generateQuestion 不返回不支持的级别', () => {
    expect(questionFromId('')).toBeNull()
    expect(questionFromId('L99:add:1:1')).toBeNull()
    expect(questionFromId('L3:add:x:y')).toBeNull()
    expect(generateQuestion(8, seededRng())).toBeNull()
    const q = generateQuestion(3, seededRng())
    expect(q).not.toBeNull()
    expect(questionFromId(q!.id)).toEqual(q)
  })
})
