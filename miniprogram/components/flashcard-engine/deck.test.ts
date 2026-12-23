import { buildSessionDeck, isCardDue, mergeSessionDeck } from './deck'
import { MasteryState } from '../../utils/mastery'

interface Card {
  id: string
  text?: string
}

const NOW = Date.parse('2026-12-23T10:00:00+08:00')

const state = (patch: Partial<MasteryState>): MasteryState => ({
  status: 'learning',
  knownCount: 1,
  streak: 1,
  lastKnownDate: '2026-12-23',
  wrongCount: 0,
  reviewRound: 0,
  masteredAt: null,
  nextReviewAt: NOW + 24 * 3600 * 1000,
  ...patch,
})

describe('闪卡会话牌堆 deck', () => {
  const a: Card = { id: 'a' }
  const b: Card = { id: 'b' }
  const c: Card = { id: 'c' }

  test('isCardDue：新卡/无记录/到期卡/答不认识的错卡可学，已认识未到期不出现', () => {
    expect(isCardDue(undefined, NOW)).toBe(true)
    expect(isCardDue(state({ status: 'new', nextReviewAt: NOW + 1000 }), NOW)).toBe(true)
    expect(isCardDue(state({ nextReviewAt: NOW - 1 }), NOW)).toBe(true)
    expect(isCardDue(state({ nextReviewAt: NOW }), NOW)).toBe(true)
    expect(isCardDue(state({ nextReviewAt: NOW + 1 }), NOW)).toBe(false)
    // 答「不认识」后 nextReviewAt 落在次日，但未掌握前仍须出现在学习队列
    expect(isCardDue(state({ wrongCount: 1, nextReviewAt: NOW + 24 * 3600 * 1000 }), NOW)).toBe(true)
  })

  test('buildSessionDeck：过滤未到期卡，错卡优先、到期复习次之、新卡保序', () => {
    const states: Record<string, MasteryState> = {
      a: state({ wrongCount: 1, nextReviewAt: NOW - 10 }),
      b: state({ nextReviewAt: NOW - 5 }),
      c: state({ nextReviewAt: NOW + 1000 }),
    }
    const cards: Card[] = [{ id: 'n1' }, c, b, a, { id: 'n2' }]
    expect(buildSessionDeck(cards, states, NOW).map((x) => x.id)).toEqual(['a', 'b', 'n1', 'n2'])
  })

  test('buildSessionDeck：答不认识的错卡即使未到次日复习时间也保留在牌堆', () => {
    const states: Record<string, MasteryState> = {
      a: state({ wrongCount: 2, nextReviewAt: NOW + 24 * 3600 * 1000 }),
      b: state({ nextReviewAt: NOW + 1000 }),
    }
    expect(buildSessionDeck([a, b, { id: 'n1' }], states, NOW).map((x) => x.id)).toEqual(['a', 'n1'])
  })

  test('buildSessionDeck：全部未到期时返回空牌堆', () => {
    const states: Record<string, MasteryState> = {
      a: state({ nextReviewAt: NOW + 1000 }),
      b: state({ nextReviewAt: NOW + 1000 }),
    }
    expect(buildSessionDeck([a, b], states, NOW)).toEqual([])
  })

  test('mergeSessionDeck：刷新卡面不改顺序，新卡只追加新卡/到期卡', () => {
    const raw = [{ id: 'a', text: '新' }, { id: 'b', text: '新' }, c]
    const res = mergeSessionDeck<Card>([a, b], raw, [c], {}, NOW)
    expect(res.appended).toBe(1)
    expect(res.ordered.map((x) => x.id)).toEqual(['a', 'b', 'c'])
    expect(res.ordered[0].text).toBe('新')
  })

  test('mergeSessionDeck：新到达但未到期的卡不追加，刷新不会把已移除的卡加回', () => {
    const states: Record<string, MasteryState> = {
      c: state({ nextReviewAt: NOW + 1000 }),
    }
    // 牌堆里 a 已因「认识」被移除；raw 仍带着旧 a/b 并新增了未到期的 c
    const raw = [a, b, c]
    const res = mergeSessionDeck<Card>([b], raw, [c], states, NOW)
    expect(res.appended).toBe(0)
    expect(res.ordered.map((x) => x.id)).toEqual(['b'])
  })
})
