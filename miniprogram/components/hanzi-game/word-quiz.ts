// 组词选字题面：按字指定唯一可判的组词下标，把目标字挖空成横线。
// 数字字（一~八）的两字词多为「X个 / X月 / 第X」，换成别的数字照样成立，因此不参与组词题型。
import { HanziCard } from '../hanzi-flashcard/cards'
import { SENTENCE_BLANK } from './sentences'

export const WORD_QUIZ_INDEX: Record<string, number> = {
  天: 0, // 天空 → ＿空
  地: 1, // 土地 → 土＿
  人: 0, // 人们 → ＿们
  日: 0, // 日出 → ＿出
  月: 0, // 月亮 → ＿亮
  水: 0, // 喝水 → 喝＿
  火: 0, // 火车 → ＿车
  山: 1, // 山羊 → ＿羊
}

export function makeBlankWord(target: HanziCard): string | null {
  const index = WORD_QUIZ_INDEX[target.char]
  if (index === undefined) return null
  const word = target.words[index]
  if (!word || !word.includes(target.char)) return null
  return word.replace(target.char, SENTENCE_BLANK)
}
