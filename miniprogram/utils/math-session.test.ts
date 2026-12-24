import { appendDigit, buildQuestionQueue, effectiveDuration, MATH_ROUND_SIZE } from './math-session'
import { MasteryState } from './mastery'
import { questionFromId } from './math-generator'

function seededRng(seed = 7): () => number {
  let s = seed >>> 0
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
}

const T0 = Date.parse('2026-12-23T02:00:00+08:00')
const state = (patch: Partial<MasteryState>): MasteryState => ({
  status: 'new', knownCount: 0, streak: 0, lastKnownDate: '',
  wrongCount: 0, reviewRound: 0, masteredAt: null, ...patch,
})

describe('数学一轮会话调度', () => {
  it('时长只计「题目呈现 → 提交」，扣除强提醒弹窗暂停时间', () => {
    expect(MATH_ROUND_SIZE).toBe(8)
    expect(effectiveDuration(T0, T0 + 3200)).toBe(3200)
    expect(effectiveDuration(T0, T0 + 3200, 2000)).toBe(1200)
    expect(effectiveDuration(T0 + 1000, T0)).toBe(0)
    expect(effectiveDuration(T0, T0 + 500, 2000)).toBe(0)
  })

  it('错卡优先于到期复习，且由确定性 cardId 无损还原原题', () => {
    const wrong = questionFromId('L3:add:2:3')!
    const due = questionFromId('L3:sub:5:2')!
    const mastery: Record<string, MasteryState> = {
      'L3:add:2:3': state({ status: 'learning', wrongCount: 1, nextReviewAt: T0 - 1000 }),
      'L3:sub:5:2': state({ status: 'learning', nextReviewAt: T0 - 1000 }),
      'L3:add:4:1': state({ status: 'mastered', nextReviewAt: T0 + 86400000 }), // 未到期
      'L7:add:6:4': state({ status: 'learning', wrongCount: 2, nextReviewAt: T0 - 1000 }), // 别的级别
    }
    const queue = buildQuestionQueue({ level: 3, mastery, now: T0, count: 6, rng: seededRng() })
    expect(queue[0]).toEqual(wrong)
    expect(queue[1]).toEqual(due)
    expect(queue.map((q) => q.id)).not.toContain('L7:add:6:4')
    expect(new Set(queue.map((q) => q.id)).size).toBe(queue.length)
    expect(queue.every((q) => q.level === 3)).toBe(true)
  })

  it('按当前级别题池补足，级别不支持时返回空，且不修改 mastery 输入', () => {
    const mastery = {
      'L3:add:2:3': state({ status: 'learning', wrongCount: 1, nextReviewAt: T0 - 1000 }),
    }
    const snapshot = JSON.stringify(mastery)
    const queue = buildQuestionQueue({ level: 3, mastery, now: T0, count: 8, rng: seededRng() })
    expect(queue.length).toBe(8)
    expect(queue[0].id).toBe('L3:add:2:3')
    expect(JSON.stringify(mastery)).toBe(snapshot)
    expect(buildQuestionQueue({ level: 8, mastery, now: T0, count: 8, rng: seededRng() })).toEqual([])
  })

  it('数字键盘 dataset 为 number 或 string 时都能追加输入', () => {
    expect(appendDigit('', 6)).toBe('6')
    expect(appendDigit('', '6')).toBe('6')
    expect(appendDigit('7', 0)).toBe('70')
    expect(appendDigit('12', '3')).toBe('123')
    expect(appendDigit('123', 4)).toBe('123')
    expect(appendDigit('', '清空')).toBe('')
    expect(appendDigit('', -1)).toBe('')
  })

  it('同级补题按题型交错，相邻不连出同类型', () => {
    for (let seed = 1; seed <= 12; seed += 1) {
      const queue = buildQuestionQueue({ level: 7, mastery: {}, now: T0, count: 8, rng: seededRng(seed) })
      expect(queue.length).toBe(8)
      for (let i = 1; i < queue.length; i += 1) {
        expect(queue[i].type).not.toBe(queue[i - 1].type)
      }
    }
  })

  it('错卡/复习段与随机补题段交界同样交错，且单题型级别不丢题', () => {
    const mastery: Record<string, MasteryState> = {
      'L7:add:4:3': state({ status: 'learning', wrongCount: 1, nextReviewAt: T0 - 1000 }),
    }
    const queue = buildQuestionQueue({ level: 7, mastery, now: T0, count: 8, rng: seededRng(11) })
    expect(queue[0].id).toBe('L7:add:4:3')
    for (let i = 1; i < queue.length; i += 1) {
      expect(queue[i].type).not.toBe(queue[i - 1].type)
    }
    const single = buildQuestionQueue({ level: 4, mastery: {}, now: T0, count: 8, rng: seededRng(3) })
    expect(single.length).toBe(8)
    expect(single.every((q) => q.type === 'classify')).toBe(true)
    expect(new Set(single.map((q) => q.id)).size).toBe(8)
  })
})
