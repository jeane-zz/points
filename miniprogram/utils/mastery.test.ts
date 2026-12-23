import {
  DAY_MS,
  dayKey,
  nextMasteryState,
  deriveLevel,
  aggregateWeekly,
  getLocalMastery,
  recordMasteryLocal,
  orderCardsByMastery,
  MasteryState,
} from './mastery'

const T0 = Date.parse('2026-12-23T02:00:00+08:00')
const mockGetStorage = wx.getStorageSync as jest.Mock
const mockSetStorage = wx.setStorageSync as jest.Mock

describe('mastery 掌握度与周报纯逻辑', () => {
  beforeEach(() => {
    mockGetStorage.mockReturnValue(undefined)
    mockSetStorage.mockClear()
  })

  test('dayKey 按东八区归日', () => {
    expect(dayKey(Date.parse('2026-12-22T16:00:00Z'))).toBe('2026-12-23')
    expect(dayKey(Date.parse('2026-12-22T15:59:59Z'))).toBe('2026-12-22')
  })

  test('同日重复认识不累加连胜，跨 ≥2 天连续 3 次才 mastered', () => {
    let s = nextMasteryState(null, true, T0)
    expect(s.streak).toBe(1)
    s = nextMasteryState(s, true, T0 + 60 * 1000)
    expect(s.streak).toBe(1)
    s = nextMasteryState(s, true, T0 + DAY_MS)
    expect(s.streak).toBe(2)
    expect(s.status).toBe('learning')
    s = nextMasteryState(s, true, T0 + 2 * DAY_MS)
    expect(s.status).toBe('mastered')
    expect(s.masteredAt).toBe(T0 + 2 * DAY_MS)
    expect(s.nextReviewAt).toBe(T0 + 2 * DAY_MS + 3 * DAY_MS)
  })

  test('答错清零连胜并标记错卡，次日复现', () => {
    const s = nextMasteryState({ status: 'mastered', streak: 3, knownCount: 3, wrongCount: 0, reviewRound: 2, masteredAt: T0, lastKnownDate: '2026-12-23' }, false, T0)
    expect(s.status).toBe('learning')
    expect(s.streak).toBe(0)
    expect(s.wrongCount).toBe(1)
    expect(s.nextReviewAt).toBe(T0 + DAY_MS)
    expect(s.masteredAt).toBeNull()
  })

  test('进度升级双条件与周报聚合', () => {
    expect(deriveLevel(1, 14, 14)).toBe(1)
    expect(deriveLevel(1, 15, 12)).toBe(2)
    const answers = [
      { cardId: '一', correct: true, duration: 1200, at: T0 },
      { cardId: '二', correct: false, duration: 800, at: T0 },
    ]
    const masteries = [
      { cardId: '一', status: 'mastered', masteredAt: T0 },
      { cardId: '一', status: 'mastered', masteredAt: T0 + 1000 },
      { cardId: '三', status: 'learning', masteredAt: null },
    ]
    expect(aggregateWeekly(answers, masteries, '2026-12-21', '2026-12-27')).toEqual({
      literacyCount: 1,
      accuracy: 0.5,
      studyDuration: 2000,
      answerCount: 2,
    })
  })

  test('本地记录按 childId + moduleId 隔离', () => {
    const store: Record<string, unknown> = {}
    mockGetStorage.mockImplementation((k: string) => store[k])
    mockSetStorage.mockImplementation((k: string, v: unknown) => { store[k] = v })

    recordMasteryLocal('child_1', 'hanzi', '一', true, T0)
    recordMasteryLocal('child_2', 'hanzi', '一', false, T0)
    const c1 = getLocalMastery('child_1', 'hanzi')
    const c2 = getLocalMastery('child_2', 'hanzi')
    expect(c1['一'].streak).toBe(1)
    expect(c2['一'].wrongCount).toBe(1)
    expect(getLocalMastery('child_1', 'pinyin')).toEqual({})
  })

  test('错卡优先、到期优先于新卡、新卡保持原序', () => {
    const now = T0 + 5 * DAY_MS
    const states: Record<string, MasteryState> = {
      a: { status: 'learning', knownCount: 1, streak: 0, lastKnownDate: '', wrongCount: 1, reviewRound: 0, masteredAt: null, nextReviewAt: T0 },
      b: { status: 'learning', knownCount: 1, streak: 1, lastKnownDate: '', wrongCount: 0, reviewRound: 0, masteredAt: null, nextReviewAt: T0 },
      c: { status: 'learning', knownCount: 1, streak: 1, lastKnownDate: '', wrongCount: 0, reviewRound: 0, masteredAt: null, nextReviewAt: now + DAY_MS },
    }
    const cards = [{ id: 'd' }, { id: 'c' }, { id: 'b' }, { id: 'a' }]
    expect(orderCardsByMastery(cards, states, now).map((x) => x.id)).toEqual(['a', 'b', 'd', 'c'])
  })

  test('答不认识的错卡未到次日复习时间也按错卡排最前', () => {
    const now = T0
    const states: Record<string, MasteryState> = {
      a: { status: 'learning', knownCount: 0, streak: 0, lastKnownDate: '', wrongCount: 1, reviewRound: 0, masteredAt: null, nextReviewAt: now + DAY_MS },
    }
    expect(orderCardsByMastery([{ id: 'n' }, { id: 'a' }], states, now).map((x) => x.id)).toEqual(['a', 'n'])
  })
})
