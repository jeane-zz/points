/**
 * 周报学习块：与打卡块并列但不混算（规格 3.7）。
 * 识字量 = 本周新增掌握卡片去重数；正确率 = 答对题数 / 作答题数（题量加权）；学习时长 = 作答时长求和。
 */
import { callDb } from './cloud'
import { aggregateWeekly, AnswerItem, WeeklyLearningSummary } from './mastery'

export interface WeeklyLearningView {
  literacyCount: number
  accuracyPct: string
  durationMin: number
  answerCount: number
}

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n)
}

/** 给定日期所在自然周（周一 ~ 周日）的日期键 */
export function getWeekRangeKey(date: Date = new Date()): { weekStart: string; weekEnd: string } {
  const y = date.getFullYear()
  const m = date.getMonth()
  const d = date.getDate()
  const day = date.getDay() // 0=周日
  const offsetToMonday = day === 0 ? -6 : 1 - day
  const monday = new Date(y, m, d + offsetToMonday)
  const sunday = new Date(y, m, d + offsetToMonday + 6)
  return {
    weekStart: `${monday.getFullYear()}-${pad(monday.getMonth() + 1)}-${pad(monday.getDate())}`,
    weekEnd: `${sunday.getFullYear()}-${pad(sunday.getMonth() + 1)}-${pad(sunday.getDate())}`,
  }
}

/** 把聚合结果转成展示字段（正确率缺省显示 —） */
export function toWeeklyLearningView(summary: WeeklyLearningSummary): WeeklyLearningView {
  return {
    literacyCount: summary.literacyCount,
    accuracyPct: summary.accuracy === null ? '—' : `${Math.round(summary.accuracy * 100)}%`,
    durationMin: Math.round((summary.studyDuration || 0) / 60000),
    answerCount: summary.answerCount,
  }
}

/** 客户端按纯逻辑聚合（离线/本地兜底） */
export function buildWeeklyLearning(
  answers: AnswerItem[],
  masteries: Array<{ cardId: string; status: string; masteredAt?: number | null }>,
  weekStart: string,
  weekEnd: string
): WeeklyLearningSummary {
  return aggregateWeekly(answers, masteries, weekStart, weekEnd)
}

/** 从云端读取本周学习块（数据来源：answerRecords + cardMasteries） */
export async function fetchWeeklyLearning(
  childId: string,
  weekStart: string,
  weekEnd: string
): Promise<WeeklyLearningSummary> {
  return callDb<WeeklyLearningSummary>('getWeeklyLearning', { childId, weekStart, weekEnd })
}

export interface ProgressItem {
  moduleId: string
  level: number
  totalAnswers: number
  correctAnswers: number
}

export interface LearningOverview {
  totalAnswers: number
  correctAnswers: number
  accuracyPct: string
  level: number
}

/** 累计学习汇总：各模块作答量、正确率与等级（纯函数） */
export function toLearningOverview(list: ProgressItem[] | undefined): LearningOverview {
  const items = Array.isArray(list) ? list : []
  const totalAnswers = items.reduce((s, p) => s + (Number(p.totalAnswers) || 0), 0)
  const correctAnswers = items.reduce((s, p) => s + (Number(p.correctAnswers) || 0), 0)
  const maxLevel = items.reduce((m, p) => Math.max(m, Number(p.level) || 1), 0)
  return {
    totalAnswers,
    correctAnswers,
    accuracyPct: totalAnswers ? `${Math.round((correctAnswers / totalAnswers) * 100)}%` : '—',
    level: maxLevel || 1,
  }
}

/** 从云端读取累计学习概况（数据来源：progress） */
export async function fetchLearningOverview(childId: string): Promise<LearningOverview> {
  const res = await callDb<{ progress?: ProgressItem[] }>('getProgress', { childId })
  return toLearningOverview(res && res.progress)
}
