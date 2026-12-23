import { HANZI_CARDS } from '../hanzi-flashcard/cards'
import { SENTENCE_BANK, SENTENCE_BLANK, pickSentence, blankSentence } from './sentences'

describe('短句选字题库', () => {
  it('每个游戏字卡都有至少一条短句', () => {
    HANZI_CARDS.forEach((card) => {
      const list = SENTENCE_BANK[card.char]
      expect(Array.isArray(list)).toBe(true)
      expect(list!.length).toBeGreaterThan(0)
    })
  })

  it('每条短句只出现一次目标字，且为孩子能读的短句', () => {
    Object.keys(SENTENCE_BANK).forEach((char) => {
      SENTENCE_BANK[char].forEach((sentence) => {
        const hits = sentence.split(char).length - 1
        expect(hits).toBe(1)
        expect(sentence.length).toBeGreaterThanOrEqual(6)
        expect(sentence.length).toBeLessThanOrEqual(20)
        expect(sentence.endsWith('。')).toBe(true)
      })
    })
  })

  it('pickSentence 返回包含目标字的短句，无题库时返回 null', () => {
    for (let i = 0; i < 10; i += 1) {
      const s = pickSentence('山')
      expect(s).toBeTruthy()
      expect(s!.includes('山')).toBe(true)
    }
    expect(pickSentence('龘')).toBeNull()
  })

  it('blankSentence 只把目标字替换成横线', () => {
    const raw = '蓝蓝的天空飘着白云。'
    const blanked = blankSentence(raw, '天')
    expect(blanked).toBe(`蓝蓝的${SENTENCE_BLANK}空飘着白云。`)
    expect(blanked.split(SENTENCE_BLANK).length - 1).toBe(1)
    expect(blanked.replace(SENTENCE_BLANK, '天')).toBe(raw)
  })
})
