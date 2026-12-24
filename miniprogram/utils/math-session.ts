/**
 * 数学一轮会话调度：按当前级别过滤题池、错卡优先、到期复习、时长口径。
 * 纯逻辑，不写库、不计分、不挂钩打卡。
 */
import { MasteryState } from './mastery'
import { generateRound, isLevelSupported, MathQuestion, questionFromId } from './math-generator'

export const MATH_ROUND_SIZE = 8
const MAX_INPUT_LENGTH = 3

/**
 * 追加数字键盘输入。
 * 微信小程序 data-digit="{{item}}" 会保留 number 类型，字面量 data-digit="0" 为 string，
 * 因此同时兼容 string / number，统一转字符串后校验单数字与最大长度。
 */
export function appendDigit(input: string, digit: string | number): string {
  const text = String(digit)
  if (!/^\d$/.test(text)) return input
  const current = input || ''
  if (current.length >= MAX_INPUT_LENGTH) return current
  return `${current}${text}`
}

/** 有效作答时长：仅「题目呈现 → 提交答案」，扣除强提醒弹窗等暂停时长 */
export function effectiveDuration(shownAt: number, submittedAt: number, pausedMs = 0): number {
  return Math.max(0, submittedAt - shownAt - Math.max(0, pausedMs))
}

export interface BuildQueueOptions {
  level: number
  mastery: Record<string, MasteryState>
  now?: number
  count?: number
  rng?: () => number
}

/**
 * 按题型分桶交错取题：每轮优先从「与上一题不同型且剩余最多」的桶取一题，
 * 避免随机补题连出同类型；只剩同型桶时回退取题，保证不丢题。
 */
function interleaveByType(candidates: MathQuestion[], need: number, lastType: string): MathQuestion[] {
  const buckets = new Map<string, MathQuestion[]>()
  for (const q of candidates) {
    const bucket = buckets.get(q.type)
    if (bucket) bucket.push(q)
    else buckets.set(q.type, [q])
  }
  const types = Array.from(buckets.keys())
  const result: MathQuestion[] = []
  while (result.length < need) {
    let chosen = ''
    let bestCount = -1
    for (const allowSame of [false, true]) {
      for (const type of types) {
        const bucket = buckets.get(type) || []
        if (!bucket.length) continue
        if (!allowSame && type === lastType) continue
        if (bucket.length > bestCount) {
          bestCount = bucket.length
          chosen = type
        }
      }
      if (chosen) break
    }
    if (!chosen) break
    const next = (buckets.get(chosen) || []).shift()
    if (!next) break
    result.push(next)
    lastType = next.type
  }
  return result
}

/** 构造一轮题目：错卡优先 → 到期复习 → 本级题型交错补题（去重） */
export function buildQuestionQueue(options: BuildQueueOptions): MathQuestion[] {
  const { level, mastery } = options
  if (!isLevelSupported(level)) return []
  const now = options.now === undefined ? Date.now() : options.now
  const count = options.count === undefined ? MATH_ROUND_SIZE : options.count
  if (count <= 0) return []

  const prefix = `L${level}:`
  const wrong: MathQuestion[] = []
  const due: MathQuestion[] = []
  const seen = new Set<string>()

  for (const [cardId, s] of Object.entries(mastery || {})) {
    if (!cardId.startsWith(prefix) || seen.has(cardId)) continue
    if (s.status === 'new' || typeof s.nextReviewAt !== 'number' || s.nextReviewAt > now) continue
    const q = questionFromId(cardId)
    if (!q) continue
    seen.add(cardId)
    if (s.wrongCount > 0) wrong.push(q)
    else due.push(q)
  }

  const queue = wrong.concat(due).slice(0, count)
  queue.forEach((q) => seen.add(q.id))
  if (queue.length >= count) return queue

  const need = count - queue.length
  const seenCandidates = new Set<string>()
  const candidates: MathQuestion[] = []
  const poolSize = Math.min(need + 24, 60)
  for (let attempt = 0; attempt < 4 && candidates.length < need; attempt += 1) {
    for (const q of generateRound(level, poolSize, options.rng)) {
      if (seen.has(q.id) || seenCandidates.has(q.id)) continue
      seenCandidates.add(q.id)
      candidates.push(q)
    }
  }
  const lastType = queue.length ? queue[queue.length - 1].type : ''
  for (const q of interleaveByType(candidates, need, lastType)) {
    seen.add(q.id)
    queue.push(q)
  }
  return queue
}
