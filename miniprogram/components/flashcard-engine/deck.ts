/**
 * 闪卡牌堆合并逻辑（纯函数，便于单测）。
 * 支持三种变化：
 * - reset：全新卡组，按掌握度重排并重置进度
 * - refresh：同一套卡（id 集合一致），只替换卡面内容，保持顺序与当前位置
 * - extend：旧卡全部保留并追加新卡，只对新卡做掌握度排序后接在末尾
 */
import { MasteryState, orderCardsByMastery } from '../../utils/mastery'

export type DeckMergeMode = 'reset' | 'refresh' | 'extend'

export interface DeckMergeResult<T> {
  mode: DeckMergeMode
  ordered: T[]
  added: number
}

export function mergeOrderedDeck<T extends { id: string }>(
  prev: T[],
  raw: T[],
  states: Record<string, MasteryState>,
  now: number = Date.now()
): DeckMergeResult<T> {
  const list = Array.isArray(raw) ? raw : []
  const old = Array.isArray(prev) ? prev : []

  if (!old.length) {
    return { mode: 'reset', ordered: orderCardsByMastery(list, states, now), added: list.length }
  }

  const rawById = new Map<string, T>()
  list.forEach((card) => rawById.set(card.id, card))

  // 同一套卡：只刷新卡面，不改变顺序与当前位置
  if (list.length === old.length && old.every((card) => rawById.has(card.id))) {
    const ordered = old.map((card) => rawById.get(card.id) as T)
    return { mode: 'refresh', ordered, added: 0 }
  }

  // 旧卡全部保留且出现新卡：新卡按掌握度排序后追加到末尾
  if (list.length > old.length && old.every((card) => rawById.has(card.id))) {
    const oldIds = new Set(old.map((card) => card.id))
    const fresh = orderCardsByMastery(
      list.filter((card) => !oldIds.has(card.id)),
      states,
      now
    )
    const ordered = old.map((card) => rawById.get(card.id) as T).concat(fresh)
    return { mode: 'extend', ordered, added: fresh.length }
  }

  return { mode: 'reset', ordered: orderCardsByMastery(list, states, now), added: list.length }
}
