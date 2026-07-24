import { callDb } from './cloud'

export type CheckinProjectType = 'once' | 'multi'

export interface CheckinProject {
  _id: string
  userId: string
  name: string
  type: CheckinProjectType
  categoryId: string
  categoryName: string
  categoryColor: string
  isPreset: boolean
  sortOrder: number
  enabled: boolean
}

export interface CheckinCategory {
  _id: string
  name: string
  color: string
  isCustom: boolean
}

export interface CheckinRecord {
  _id: string
  userId: string
  date: string
  projectId: string
  projectName: string
  projectType: CheckinProjectType
  categoryId: string
  categoryColor: string
  timestamp: number
  count: number
}

export interface DailyStats {
  date: string
  totalCount: number
  completedProjects: number
}

export interface WeekSummary {
  totalCount: number
  checkinDays: number
  avgDailyCount: number
}

export interface MonthSummary {
  totalCount: number
  checkinDays: string
  bestDayCount: number
  bestDayDate: string
}

export interface CategoryBreakdown {
  categoryId: string
  categoryName: string
  categoryColor: string
  count: number
  percentage: number
}

export interface WeekStats {
  dailyStats: DailyStats[]
  weeklySummary: WeekSummary
  categoryBreakdown: CategoryBreakdown[]
  categories: Record<string, CheckinCategory>
}

export interface MonthStats {
  dailyStats: DailyStats[]
  monthlySummary: MonthSummary
  categoryBreakdown: CategoryBreakdown[]
  categories: Record<string, CheckinCategory>
}

export interface CheckinData {
  projects: CheckinProject[]
  categories: CheckinCategory[]
}

export interface RecordsData {
  date: string
  records: CheckinRecord[]
}

export interface RecordResult {
  count: number
  records: CheckinRecord[]
}

// 预定义 6 分类
export const PRESET_CATEGORIES: CheckinCategory[] = [
  { _id: 'health', name: '健康', color: '#4CAF50', isCustom: false },
  { _id: 'habit', name: '习惯', color: '#2196F3', isCustom: false },
  { _id: 'discipline', name: '自律', color: '#9C27B0', isCustom: false },
  { _id: 'relax', name: '放松', color: '#FF9800', isCustom: false },
  { _id: 'learn', name: '学习', color: '#00BCD4', isCustom: false },
  { _id: 'other', name: '其他', color: '#9E9E9E', isCustom: false },
]

// 自定义分类 30 色调色板（避开预定义 6 色）
export const CATEGORY_COLORS: string[] = [
  '#FF6B6B', '#FF8E72', '#FFB347', '#FFD166', '#06D6A0', '#118AB2',
  '#073B4C', '#9D4EDD', '#C77DFF', '#E0AAFF', '#F72585', '#B5179E',
  '#7209B7', '#560BAD', '#480CA8', '#3A0CA3', '#3F37C9', '#4361EE',
  '#4895EF', '#4CC9F0', '#2EC4B6', '#E56B6F', '#EAAC8B', '#F4A261',
  '#E9C46A', '#2A9D8F', '#264653', '#E76F51', '#F4D35E', '#8AC926',
]

export const MAX_CUSTOM_PROJECTS = 20
export const MAX_CUSTOM_CATEGORIES = 10
export const MAX_MULTI_COUNT = 20

export function formatCheckinTime(timestamp: number): string {
  const d = new Date(timestamp)
  const pad = (n: number) => n.toString().padStart(2, '0')
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

export function todayDate(): string {
  const now = Date.now()
  return new Date(now + 8 * 3600 * 1000).toISOString().slice(0, 10)
}

export function formatDateKey(date: Date): string {
  const year = date.getFullYear()
  const month = (date.getMonth() + 1).toString().padStart(2, '0')
  const day = date.getDate().toString().padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function getWeekStart(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date
  const day = d.getDay()
  const offset = day === 0 ? -6 : 1 - day
  const monday = new Date(d)
  monday.setDate(d.getDate() + offset)
  return formatDateKey(monday)
}

export function getWeekEnd(date: Date | string): string {
  const start = new Date(getWeekStart(date))
  start.setDate(start.getDate() + 6)
  return formatDateKey(start)
}

export function getMonthRange(date: Date | string): { start: string; end: string; days: number } {
  const d = typeof date === 'string' ? new Date(date) : date
  const year = d.getFullYear()
  const month = d.getMonth()
  const start = `${year}-${(month + 1).toString().padStart(2, '0')}-01`
  const nextMonth = new Date(year, month + 1, 1)
  const end = formatDateKey(new Date(nextMonth.getTime() - 86400000))
  const days = parseInt(end.slice(8, 10), 10)
  return { start, end, days }
}

export function getDateRangeLabel(start: string, end: string): string {
  const s = new Date(start)
  const e = new Date(end)
  return `${s.getMonth() + 1}月${s.getDate()}日 — ${e.getMonth() + 1}月${e.getDate()}日`
}

export function getMonthLabel(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date
  return `${d.getFullYear()}年${d.getMonth() + 1}月`
}

// ---------- API 封装 ----------

export function fetchCheckinData(includeDisabled = false): Promise<CheckinData> {
  return callDb<CheckinData>('getCheckinProjects', { includeDisabled })
}

export function saveRecord(projectId: string, date: string, recordAction: 'complete' | 'undo' | 'cancelAll'): Promise<RecordResult> {
  return callDb<RecordResult>('saveCheckinRecord', { projectId, date, recordAction })
}

export function fetchRecords(date?: string): Promise<RecordsData> {
  return callDb<RecordsData>('getCheckinRecords', { date })
}

export function fetchWeekStats(weekStart: string, weekEnd: string): Promise<WeekStats> {
  return callDb<WeekStats>('getWeekStats', { weekStart, weekEnd })
}

export function fetchMonthStats(monthStart: string, monthEnd: string): Promise<MonthStats> {
  return callDb<MonthStats>('getMonthStats', { monthStart, monthEnd })
}

export function saveProject(project: Partial<CheckinProject>): Promise<CheckinProject> {
  return callDb<CheckinProject>('saveCheckinProject', { project })
}

export function deleteProject(projectId: string): Promise<{ deleted: boolean }> {
  return callDb<{ deleted: boolean }>('deleteCheckinProject', { projectId })
}

export function saveProjectOrder(orderIds: string[]): Promise<{ updated: boolean }> {
  return callDb<{ updated: boolean }>('saveCheckinProjectOrder', { orderIds })
}

export function saveCategory(category: Partial<CheckinCategory>): Promise<CheckinCategory> {
  return callDb<CheckinCategory>('saveCheckinCategory', { category })
}

export function deleteCategory(categoryId: string): Promise<{ deleted: boolean }> {
  return callDb<{ deleted: boolean }>('deleteCheckinCategory', { categoryId })
}

// 计算某项目在某日期的完成次数
export function getProjectCount(records: CheckinRecord[], projectId: string): number {
  return records.filter((r) => r.projectId === projectId).length
}

// 判断某天是否为今天
export function isToday(date: string): boolean {
  return date === todayDate()
}

// 根据完成率返回鼓励语
export function getEncouragement(percent: number): string {
  if (percent >= 100) return '太棒了，今日目标全部达成！🎉'
  if (percent >= 80) return '已经完成大半，继续加油！✨'
  if (percent >= 50) return '进度不错，保持节奏！💪'
  if (percent > 0) return '开始行动，每一步都算数！🌱'
  return '今天从第一件小事开始吧～☀️'
}
