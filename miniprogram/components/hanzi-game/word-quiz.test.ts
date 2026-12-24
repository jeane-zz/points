import { HANZI_CARDS } from '../hanzi-flashcard/cards'
import { SENTENCE_BLANK } from './sentences'
import { WORD_QUIZ_INDEX, makeBlankWord } from './word-quiz'

describe('组词选字题面唯一性', () => {
  it('配置的组词下标有效，且只挖空目标字一次', () => {
    Object.keys(WORD_QUIZ_INDEX).forEach((char) => {
      const card = HANZI_CARDS.find((c) => c.char === char)
      expect(card).toBeDefined()
      const blank = makeBlankWord(card!)
      expect(blank).toBeTruthy()
      expect(blank!.split(SENTENCE_BLANK).length - 1).toBe(1)
      expect(blank!.replace(SENTENCE_BLANK, char)).toBe(card!.words[WORD_QUIZ_INDEX[char]])
    })
  })

  it('不同字的题面不重复', () => {
    const blanks = HANZI_CARDS.map((c) => makeBlankWord(c)).filter((b): b is string => !!b)
    expect(new Set(blanks).size).toBe(blanks.length)
  })

  it('在全部字卡范围内，每个题面只有目标字能组成有效组词', () => {
    const allWords = new Set(HANZI_CARDS.flatMap((c) => c.words))
    HANZI_CARDS.forEach((card) => {
      const blank = makeBlankWord(card)
      if (!blank) return
      HANZI_CARDS.forEach((candidate) => {
        const filled = blank.replace(SENTENCE_BLANK, candidate.char)
        if (candidate.char === card.char) {
          expect(allWords.has(filled)).toBe(true)
        } else {
          expect(allWords.has(filled)).toBe(false)
        }
      })
    })
  })
})
