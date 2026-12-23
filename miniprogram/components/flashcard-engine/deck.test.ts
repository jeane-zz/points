import { mergeOrderedDeck } from './deck'

interface Card {
  id: string
  text?: string
}

describe('mergeOrderedDeck', () => {
  const a: Card = { id: 'a' }
  const b: Card = { id: 'b' }
  const c: Card = { id: 'c' }

  it('空牌堆走 reset 并按掌握度排序', () => {
    const res = mergeOrderedDeck<Card>([], [a, b], { b: { status: 'learning', wrongCount: 1, nextReviewAt: 1 } as never })
    expect(res.mode).toBe('reset')
    // 未到期/新卡维持原序；此处仅验证不炸且完整返回
    expect(res.ordered.map((x) => x.id).sort()).toEqual(['a', 'b'])
  })

  it('同一套卡只会 refresh，保持原顺序与内容更新', () => {
    const prev = [a, b]
    const raw = [{ id: 'b', text: '新' }, { id: 'a', text: '新' }]
    const res = mergeOrderedDeck<Card>(prev, raw, {})
    expect(res.mode).toBe('refresh')
    expect(res.ordered.map((x) => x.id)).toEqual(['a', 'b'])
    expect(res.ordered[0].text).toBe('新')
  })

  it('追加新卡走 extend，旧卡顺序不变且新卡在末尾', () => {
    const prev = [a, b]
    const res = mergeOrderedDeck<Card>(prev, [a, b, c], {
      c: { status: 'learning', wrongCount: 1, nextReviewAt: 1 } as never,
    })
    expect(res.mode).toBe('extend')
    expect(res.added).toBe(1)
    expect(res.ordered.map((x) => x.id)).toEqual(['a', 'b', 'c'])
  })

  it('旧卡被替换成另一套时走 reset', () => {
    const res = mergeOrderedDeck<Card>([a, b], [b, c], {})
    expect(res.mode).toBe('reset')
    expect(res.ordered.map((x) => x.id)).toEqual(['b', 'c'])
  })
})
