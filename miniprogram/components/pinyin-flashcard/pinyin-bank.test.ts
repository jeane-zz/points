import { PINYIN_BANK, PinyinCard } from './pinyin-bank'

const HANZI_ONLY = /^[\u4e00-\u9fa5]+$/

describe('拼音四级内容库', () => {
  it('四级卡片齐全，id 唯一，字段完整', () => {
    const counts = { 1: 0, 2: 0, 3: 0, 4: 0 }
    const ids = new Set<string>()
    for (const card of PINYIN_BANK) {
      counts[card.level] += 1
      expect(ids.has(card.id)).toBe(false)
      ids.add(card.id)
      expect(card.main).toBeTruthy()
      expect(card.tip).toBeTruthy()
      expect(card.example).toBeTruthy()
      expect(card.words.length).toBeGreaterThan(0)
    }
    expect(counts[1]).toBe(23) // 声母
    expect(counts[2]).toBeGreaterThanOrEqual(24) // 韵母 + 四声调
    expect(counts[3]).toBe(16) // 整体认读
    expect(counts[4]).toBeGreaterThanOrEqual(16) // 两拼/三拼
  })

  it('朗读文本与例字均为汉字，避免中文 TTS 直接读拼音字母', () => {
    for (const card of PINYIN_BANK) {
      expect(HANZI_ONLY.test(card.example)).toBe(true)
      expect(card.speakText).toBe(card.example)
      card.words.forEach((w) => expect(HANZI_ONLY.test(w)).toBe(true))
    }
  })

  it('按库顺序分级单调（L1 → L2 → L3 → L4）', () => {
    let last = 1
    for (const card of PINYIN_BANK) {
      expect(card.level).toBeGreaterThanOrEqual(last)
      last = card.level
    }
    expect(PINYIN_BANK[0].main).toBe('b')
    expect(PINYIN_BANK.find((c) => c.level === 3)?.main).toBe('zhi')
  })
})
