/**
 * 闪卡牌堆会话逻辑（纯函数，便于单测）。
 * 学习会话只展示「未掌握的新卡 + 错卡 + 到期复习卡」：
 * - 答「认识」后移出当前牌堆，nextReviewAt 未到期前不再出现，到期后才重新回来；
 * - 答「不认识」的卡（wrongCount > 0）始终视为到期，留在学习队列里继续重练，不会被跳过；
 * - 新卡/到期卡按掌握度排序：错卡优先 > 到期复习 > 新卡（保持原序）。
 */
import { MasteryState, orderCardsByMastery } from '../../utils/mastery'

/** 这张卡当前是否该出现在学习/复习牌堆里 */
export function isCardDue(state: MasteryState | undefined, now: number): boolean {
  if (!state || state.status === 'new') return true
  // 上次答「不认识」：还没掌握，无论 nextReviewAt 是否在次日，都应继续出现在学习队列
  if (state.wrongCount > 0) return true
  if (typeof state.nextReviewAt !== 'number') return true
  return state.nextReviewAt <= now
}

/** 构建学习会话牌堆：只保留新卡与到期卡，并按掌握度排优先级 */
export function buildSessionDeck<T extends { id: string }>(
  cards: T[],
  states: Record<string, MasteryState>,
  now: number = Date.now()
): T[] {
  const eligible = (Array.isArray(cards) ? cards : []).filter((card) => isCardDue(states[card.id], now))
  return orderCardsByMastery(eligible, states, now)
}

/**
 * 会话中追加新到达的一批卡（外层增量加载）：
 * - 已有牌堆只刷新卡面，不改变顺序与当前位置；
 * - 新卡里只追加「新卡或已到期」的卡，未到期的直接忽略；
 * - 已从牌堆移除的卡（外层 items 仍会带着它）不会因为刷新被重新加回。
 */
export function mergeSessionDeck<T extends { id: string }>(
  ordered: T[],
  raw: T[],
  newCards: T[],
  states: Record<string, MasteryState>,
  now: number = Date.now()
): { ordered: T[]; appended: number } {
  const rawById = new Map<string, T>()
  ;(Array.isArray(raw) ? raw : []).forEach((card) => rawById.set(card.id, card))
  const refreshed = (Array.isArray(ordered) ? ordered : []).map((card) => rawById.get(card.id) || card)
  const fresh = buildSessionDeck(Array.isArray(newCards) ? newCards : [], states, now)
  return { ordered: refreshed.concat(fresh), appended: fresh.length }
}
