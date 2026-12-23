/**
 * 汉字闪卡取卡调度（纯函数）。
 * 闪卡不按「第几天」分组：把全量 1078 字由易到难序列视为一条连续学习队列，
 * 每次按需从队列里取「到期复习卡（含上次答不认识的错卡）」+「还没学过的新卡」：
 * - 答「认识」的字到期前不再出现，nextReviewAt 到了才自动回到队列复习；
 * - 答「不认识」的字留在队列里（始终到期），下次打开闪卡会继续出现，不会被跳过；
 * - 新字严格按由易到难顺序依次进入，只跳过「已认识且未到期」的字；
 * - 牌堆只做分批加载（每批 8 字），批次不代表「第几天」，也不限制每天翻多少。
 */
import { isCardDue } from '../flashcard-engine/deck'
import { MasteryState } from '../../utils/mastery'
import { HANZI_LEARNING_ORDER } from './wordbank'

export const HANZI_FLASHCARD_BATCH = 8

export interface DueSplit {
  /** 到期复习字（错卡在前，其余保持由易到难顺序） */
  review: string[]
  /** 尚未学过的新字（保持由易到难顺序） */
  fresh: string[]
  /** 当前应出现的字总数 */
  total: number
}

/** 把全量序列里当前应出现的字拆成「到期复习」与「未学新字」 */
export function splitDueChars(
  states: Record<string, MasteryState>,
  loaded: Set<string> | null = null,
  now: number = Date.now(),
  order: string[] = HANZI_LEARNING_ORDER
): DueSplit {
  const review: string[] = []
  const wrong: string[] = []
  const fresh: string[] = []
  const skip = loaded || new Set<string>()
  order.forEach((char) => {
    if (skip.has(char)) return
    const state = states[char]
    if (!isCardDue(state, now)) return
    if (!state || state.status === 'new') {
      fresh.push(char)
    } else if (state.wrongCount > 0) {
      wrong.push(char)
    } else {
      review.push(char)
    }
  })
  return { review: wrong.concat(review), fresh, total: wrong.length + review.length + fresh.length }
}

export interface NextBatchResult {
  chars: string[]
  /** 本批里属于复习/错卡的数量 */
  reviewCount: number
  /** 取完这一批后队列里是否还剩应出现的字 */
  hasMore: boolean
}

/** 取下一批：错卡 > 到期复习 > 未学新字，未满一批按序补齐 */
export function pickNextBatch(
  states: Record<string, MasteryState>,
  loaded: Set<string>,
  now: number = Date.now(),
  order: string[] = HANZI_LEARNING_ORDER,
  batchSize: number = HANZI_FLASHCARD_BATCH
): NextBatchResult {
  const size = Math.max(0, batchSize)
  const { review, fresh, total } = splitDueChars(states, loaded, now, order)
  const chars = review.concat(fresh).slice(0, size)
  return {
    chars,
    reviewCount: Math.min(review.length, chars.length),
    hasMore: total > chars.length,
  }
}
