import { pickNextBatch, splitDueChars } from './schedule'
import { MasteryState } from '../../utils/mastery'

const NOW = Date.parse('2026-12-23T10:00:00+08:00')
const DAY_MS = 24 * 60 * 60 * 1000
const ORDER = Array.from('一二三四五六七八九十')

function known(char: string, patch: Partial<MasteryState> = {}): MasteryState {
  return {
    status: 'learning',
    knownCount: 1,
    streak: 1,
    lastKnownDate: '2026-12-23',
    wrongCount: 0,
    reviewRound: 0,
    masteredAt: null,
    nextReviewAt: NOW + DAY_MS,
    ...patch,
  }
}

function wrong(char: string): MasteryState {
  return known(char, {
    status: 'learning',
    knownCount: 0,
    streak: 0,
    wrongCount: 1,
    lastWrongAt: NOW - 1000,
    nextReviewAt: NOW + DAY_MS,
  })
}

describe('汉字闪卡连续队列调度 schedule', () => {
  test('不按天分组：从全量序列取未学新字，已认识未到期的字自动让位', () => {
    const states: Record<string, MasteryState> = {}
    Array.from('一二三四五六七八').forEach((c) => { states[c] = known(c) })
    const next = pickNextBatch(states, new Set<string>(), NOW, ORDER, 8)
    expect(next.chars).toEqual(Array.from('九十'))
    expect(next.reviewCount).toBe(0)
    expect(next.hasMore).toBe(false)
  })

  test('答「不认识」的字不会因下次复习时间未到被跳过：始终到期并排在队首', () => {
    const states: Record<string, MasteryState> = {}
    Array.from('一二三四五六七八').forEach((c) => { states[c] = known(c) })
    // 「二」上次点了不认识：nextReviewAt 在明天，但还没掌握，必须继续出现
    states['二'] = wrong('二')
    const next = pickNextBatch(states, new Set<string>(), NOW, ORDER, 8)
    expect(next.chars[0]).toBe('二')
    expect(next.chars).toEqual(['二', '九', '十'])
    expect(next.reviewCount).toBe(1)
  })

  test('错卡优先 > 到期复习 > 新字，未到期复习卡与未知字不混入', () => {
    const states: Record<string, MasteryState> = {
      一: known('一', { nextReviewAt: NOW + DAY_MS }),
      三: known('三', { nextReviewAt: NOW - 1000 }),
      五: wrong('五'),
      六: known('六', { nextReviewAt: NOW - 2000 }),
    }
    const split = splitDueChars(states, null, NOW, ORDER)
    expect(split.review).toEqual(['五', '三', '六'])
    expect(split.fresh).toEqual(Array.from('二四七八九十'))
    const next = pickNextBatch(states, new Set<string>(), NOW, ORDER, 4)
    expect(next.chars).toEqual(['五', '三', '六', '二'])
    expect(next.reviewCount).toBe(3)
    expect(next.hasMore).toBe(true)
  })

  test('已取进本会话的字不重复取回；整轮学完且无到期卡时返回空队列', () => {
    const states: Record<string, MasteryState> = {}
    ORDER.forEach((c) => { states[c] = known(c) })
    const loaded = new Set(Array.from('一二三'))
    const next = pickNextBatch(states, loaded, NOW, ORDER, 8)
    expect(next.chars).toEqual([])
    expect(next.hasMore).toBe(false)
  })

  test('到期时间一到，已认识的字重新回到复习队列', () => {
    const states: Record<string, MasteryState> = {}
    ORDER.forEach((c) => { states[c] = known(c) })
    states['四'] = known('四', { nextReviewAt: NOW + 1000 })
    expect(pickNextBatch(states, new Set<string>(), NOW, ORDER, 8).chars).toEqual([])
    const later = pickNextBatch(states, new Set<string>(), NOW + 1000, ORDER, 8)
    expect(later.chars).toEqual(['四'])
    expect(later.reviewCount).toBe(1)
  })
})
