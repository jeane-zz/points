const {
  DAY_MS,
  dayKey,
  nextMasteryState,
  deriveLevel,
  aggregateWeekly,
} = require('../lib/learning')

const T0 = Date.parse('2026-12-23T02:00:00+08:00')

describe('learning 掌握度与进度纯逻辑', () => {
  test('dayKey 按东八区归日', () => {
    expect(dayKey(Date.parse('2026-12-22T16:00:00Z'))).toBe('2026-12-23')
    expect(dayKey(Date.parse('2026-12-22T15:59:59Z'))).toBe('2026-12-22')
  })

  test('答错标记错卡并次日复现，清零连胜', () => {
    const s = nextMasteryState({ status: 'mastered', streak: 3, knownCount: 3, wrongCount: 0 }, false, T0)
    expect(s.status).toBe('learning')
    expect(s.streak).toBe(0)
    expect(s.wrongCount).toBe(1)
    expect(s.nextReviewAt).toBe(T0 + DAY_MS)
  })

  test('跨 ≥2 天连续 3 次认识才进入 mastered，且按 3 天间隔复现', () => {
    let s = nextMasteryState(null, true, T0)
    expect(s.status).toBe('learning')
    s = nextMasteryState(s, true, T0 + 60 * 1000)
    expect(s.streak).toBe(1) // 同日重复不计新一天
    s = nextMasteryState(s, true, T0 + DAY_MS)
    expect(s.streak).toBe(2)
    s = nextMasteryState(s, true, T0 + 2 * DAY_MS)
    expect(s.status).toBe('mastered')
    expect(s.nextReviewAt).toBe(T0 + 2 * DAY_MS + 3 * DAY_MS)
    expect(s.masteredAt).toBe(T0 + 2 * DAY_MS)
  })

  test('进度自动升级双条件：作答 ≥15 且正确率 ≥80%', () => {
    expect(deriveLevel(1, 14, 14)).toBe(1)
    expect(deriveLevel(1, 15, 11)).toBe(1) // 73.3%
    expect(deriveLevel(1, 15, 12)).toBe(2) // 80%
    expect(deriveLevel(2, 20, 20)).toBe(3)
  })

  test('周报学习块：识字量去重、正确率题量加权、学习时长求和', () => {
    const answers = [
      { cardId: '一', correct: true, duration: 1200 },
      { cardId: '二', correct: true, duration: 1800 },
      { cardId: '三', correct: false, duration: 600 },
      { cardId: '一', correct: true, duration: 400 },
    ]
    const masteries = [
      { cardId: '一', status: 'mastered', masteredAt: Date.parse('2026-12-22T10:00:00+08:00') },
      { cardId: '一', status: 'mastered', masteredAt: Date.parse('2026-12-22T11:00:00+08:00') },
      { cardId: '二', status: 'mastered', masteredAt: Date.parse('2026-12-23T10:00:00+08:00') },
      { cardId: '三', status: 'learning', masteredAt: null },
    ]
    expect(aggregateWeekly(answers, masteries, '2026-12-21', '2026-12-27')).toEqual({
      literacyCount: 2,
      accuracy: 0.75,
      studyDuration: 4000,
      answerCount: 4,
    })
  })
})
