/**
 * 学习侧掌握度与周报聚合（客户端纯逻辑 + 本地缓存）。
 * 与 cloudfunctions/db/lib/learning.js 保持同一套状态机规则：
 * - 跨 ≥2 天连续 3 次认识 → mastered（同日重复认识不累加连胜）
 * - 答错 → learning、错卡 +1、次日复现
 * - 到期复习间隔 3 / 7 / 15 / 30 天；错卡优先
 * 本地先算保证离线翻卡可用，作答经云函数批量提交后以服务端为准。
 * 纯学习数据：不写打卡、不计积分。
 */
export type MasteryStatus = 'new' | 'learning' | 'mastered'

export interface MasteryState {
  status: MasteryStatus
  knownCount: number
  streak: number
  lastKnownDate: string
  wrongCount: number
  reviewRound: number
  masteredAt: number | null
  nextReviewAt?: number
  lastWrongAt?: number
}

export interface AnswerItem {
  cardId: string
  correct: boolean
  duration: number
  at: number
}

export interface OutcomeItem {
  cardId: string
  correct: boolean
  duration: number
}

export interface WeeklyLearningSummary {
  literacyCount: number
  accuracy: number | null
  studyDuration: number
  answerCount: number
}

export const DAY_MS = 24 * 60 * 60 * 1000
export const REVIEW_INTERVALS = [3, 7, 15, 30]
export const MASTERY_STORAGE_PREFIX = 'learn:mastery:v1:'

const emptyState = (): MasteryState => ({
  status: 'new',
  knownCount: 0,
  streak: 0,
  lastKnownDate: '',
  wrongCount: 0,
  reviewRound: 0,
  masteredAt: null,
})

/** 东八区自然日归日，与云函数一致 */
export function dayKey(ts: number): string {
  return new Date(ts + 8 * 3600 * 1000).toISOString().slice(0, 10)
}

/** 单张卡作答后的掌握度状态迁移（纯函数） */
export function nextMasteryState(
  prev: MasteryState | null | undefined,
  correct: boolean,
  now: number
): MasteryState {
  const base = prev ? { ...prev } : emptyState()
  const today = dayKey(now)
  const crossedDay = Boolean(base.lastKnownDate) && base.lastKnownDate !== today

  if (!correct) {
    return {
      ...base,
      status: 'learning',
      knownCount: 0,
      streak: 0,
      wrongCount: (base.wrongCount || 0) + 1,
      lastWrongAt: now,
      nextReviewAt: now + DAY_MS,
      masteredAt: null,
    }
  }

  // 同日重复认识不累加连胜；跨天认识才 +1，首次认识为 1
  const streak = base.lastKnownDate === today ? (base.streak || 1) : (base.streak || 0) + 1
  const knownCount = (base.knownCount || 0) + 1
  const mastered = streak >= 3 && crossedDay
  const round = Math.min(base.reviewRound || 0, REVIEW_INTERVALS.length - 1)
  const intervalDays = mastered ? REVIEW_INTERVALS[round] : 1

  return {
    ...base,
    status: mastered ? 'mastered' : 'learning',
    knownCount,
    streak,
    lastKnownDate: today,
    wrongCount: 0,
    reviewRound: mastered ? Math.min((base.reviewRound || 0) + 1, REVIEW_INTERVALS.length - 1) : 0,
    masteredAt: mastered && !base.masteredAt ? now : base.masteredAt || null,
    nextReviewAt: now + intervalDays * DAY_MS,
  }
}

/** 进度自动升级双条件：当前级别内作答量 ≥15 且正确率 ≥80%，每次最多 +1 级（与云函数口径一致） */
export function deriveLevel(currentLevel: number, levelAnswers: number, levelCorrect: number): number {
  let level = Math.max(1, currentLevel || 1)
  if (levelAnswers >= 15 && levelCorrect / levelAnswers >= 0.8) level += 1
  return level
}

/** 周报学习块聚合：识字量/正确率/学习时长，与打卡块不混算 */
export function aggregateWeekly(
  answers: AnswerItem[],
  masteries: Array<{ cardId: string; status: string; masteredAt?: number | null }>,
  weekStart: string,
  weekEnd: string
): WeeklyLearningSummary {
  const list = Array.isArray(answers) ? answers : []
  const total = list.length
  const correct = list.reduce((s, a) => s + (a.correct ? 1 : 0), 0)
  const duration = list.reduce((s, a) => s + (Number(a.duration) || 0), 0)
  const mastered = (Array.isArray(masteries) ? masteries : []).filter((m) => {
    if (m.status !== 'mastered' || !m.masteredAt) return false
    const key = dayKey(m.masteredAt)
    return key >= weekStart && key <= weekEnd
  })
  return {
    literacyCount: new Set(mastered.map((m) => m.cardId)).size,
    accuracy: total ? Math.round((correct / total) * 1000) / 1000 : null,
    studyDuration: duration,
    answerCount: total,
  }
}

function storageKey(childId: string, moduleId: string): string {
  return `${MASTERY_STORAGE_PREFIX}${childId}:${moduleId}`
}

/** 读取本地掌握度表（childId + moduleId 维度） */
export function getLocalMastery(childId: string, moduleId: string): Record<string, MasteryState> {
  if (!childId) return {}
  try {
    const stored = wx.getStorageSync(storageKey(childId, moduleId))
    if (!stored || typeof stored !== 'object') return {}
    return stored as Record<string, MasteryState>
  } catch (e) {
    return {}
  }
}

export function saveLocalMastery(childId: string, moduleId: string, map: Record<string, MasteryState>): void {
  if (!childId) return
  try {
    wx.setStorageSync(storageKey(childId, moduleId), map)
  } catch (e) {
    // 本地存储失败不影响翻卡，下次作答再试
  }
}

/** 本地记录一次作答，返回更新后的单卡掌握度 */
export function recordMasteryLocal(
  childId: string,
  moduleId: string,
  cardId: string,
  correct: boolean,
  now: number = Date.now()
): MasteryState {
  const map = getLocalMastery(childId, moduleId)
  const next = nextMasteryState(map[cardId], correct, now)
  map[cardId] = next
  saveLocalMastery(childId, moduleId, map)
  return next
}

/**
 * 按掌握度排序卡组：错卡优先 > 到期复习 > 新卡（保持原序） > 未到期。
 * 返回新数组，不改输入。
 */
export function orderCardsByMastery<T extends { id: string }>(
  cards: T[],
  states: Record<string, MasteryState>,
  now: number = Date.now()
): T[] {
  const rank = (card: T): number => {
    const s = states[card.id]
    if (!s || s.status === 'new') return 2
    // 上次答「不认识」的错卡始终优先重练，不受 nextReviewAt 限制
    if (s.wrongCount > 0) return 0
    const due = typeof s.nextReviewAt === 'number' && s.nextReviewAt <= now
    if (due) return 1
    return 3
  }
  return cards
    .map((card, i) => ({ card, i, r: rank(card) }))
    .sort((a, b) => (a.r !== b.r ? a.r - b.r : a.i - b.i))
    .map((x) => x.card)
}
