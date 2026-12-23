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
