import {
  getCurrentUserId,
  computeStats,
  computeBonusPenaltyStats,
  computeDailyScores,
  computeTaskBreakdown,
  fetchRecords,
  getFamilyId,
  isConfigReady,
  getStatsRangeLabels,
  formatDate,
  DailyRecord,
  DailyScorePoint,
  TaskBreakdownItem,
} from '../../utils/data'
import { fetchWeeklyLearning, fetchLearningOverview, getWeekRangeKey, toWeeklyLearningView, LearningOverview, WeeklyLearningView } from '../../utils/weekly'

interface Bar extends DailyScorePoint {
  heightPct: number // 0~100
  isPeak: boolean
}

interface BreakdownRow extends TaskBreakdownItem {
  percent: number // 0~100 整数
}

type Period = 7 | 30
type Section = 'checkin' | 'game'

// 把每日得分数组转成带柱高百分比的柱子数据
function toBars(points: DailyScorePoint[]): Bar[] {
  const maxScore = Math.max(1, ...points.map((p) => p.score))
  return points.map((p) => ({
    ...p,
    // 净得分可能为负（减分项多于加分项），柱高兜底到 0，避免负高度渲染异常
    heightPct: Math.max(0, Math.round((p.score / maxScore) * 100)),
    isPeak: p.score === maxScore && p.score > 0,
  }))
}

function toRows(items: TaskBreakdownItem[]): BreakdownRow[] {
  return items.map((item) => ({ ...item, percent: Math.round(item.rate * 100) }))
}

// 返回从 today 往前 days-1 天到 today 的起止日期（含今天）
function rangeOf(today: Date, days: number) {
  const start = new Date(today)
  start.setDate(today.getDate() - (days - 1))
  return { start: formatDate(start), end: formatDate(today) }
}

Page({
  // 页面实例字段：一次拉取覆盖近 30 天的记录，7/30 天明细切换对同一数组切片计算
  records: [] as DailyRecord[],

  data: {
    // 分区：打卡统计（积分/趋势/明细）与游戏学习（识字等学习数据）分开展示，互不混算
    activeSection: 'checkin' as Section,
    stats: { daily: { date: '', score: 0 }, weekly: 0, monthly: 0 },
    bpStats: {
      daily: { bonus: 0, penalty: 0 },
      weekly: { bonus: 0, penalty: 0 },
      monthly: { bonus: 0, penalty: 0 },
    },
    statsRange: { daily: '', weekly: '', monthly: '' },
    week: [] as Bar[],
    weekHasData: false,
    month: [] as Bar[],
    monthHasData: false,
    period: 7 as Period, // 明细区跟随的周期
    breakdown: [] as BreakdownRow[],
    bonusBreakdown: [] as BreakdownRow[], // 加分项明细（固定项 + bonus）
    penaltyBreakdown: [] as BreakdownRow[], // 减分项明细
    weeklyLearning: {
      literacyCount: 0,
      accuracyPct: '—',
      durationMin: 0,
      answerCount: 0,
    } as WeeklyLearningView, // 游戏区：本周学习块（与打卡块不混算）
    learningOverview: {
      totalAnswers: 0,
      correctAnswers: 0,
      accuracyPct: '—',
      level: 1,
    } as LearningOverview, // 游戏区：累计学习概况（来自 progress）
  },

  onShow() {
    this.loadAll()
  },

  async loadAll() {
    await getApp<IAppOption>().ready
    if (!getFamilyId() || !isConfigReady()) return
    const userId = getCurrentUserId()
    const today = new Date()
    const todayKey = formatDate(today)
    const month30 = rangeOf(today, 30)

    // 仅首次进入显示 loading；返回页面静默刷新，不闪转圈
    const firstLoad = this.records.length === 0
    if (firstLoad) wx.showLoading({ title: '加载中' })
    try {
      const records = await fetchRecords(userId, month30.start, todayKey)
      this.records = records

      const week7 = rangeOf(today, 7)
      const weekPoints = computeDailyScores(records, userId, week7.start, week7.end)
      const monthPoints = computeDailyScores(records, userId, month30.start, month30.end)
      console.log('statistics', userId, todayKey, records)
      const stats = computeStats(records, userId, todayKey)
      const bpStats = computeBonusPenaltyStats(records, userId, todayKey)
      this.setData({
        stats,
        bpStats,
        statsRange: getStatsRangeLabels(),
        week: toBars(weekPoints),
        weekHasData: weekPoints.some((p) => p.score > 0),
        month: toBars(monthPoints),
        monthHasData: monthPoints.some((p) => p.score > 0),
      })
      this.loadBreakdown()
      if (this.data.activeSection === 'game') void this.loadGameStats(userId)
    } finally {
      if (firstLoad) wx.hideLoading()
    }
  },

  // 分区切换：打卡区数据已随页面加载；游戏区数据按需从云端拉取
  onSectionChange(e: WechatMiniprogram.TouchEvent) {
    const section = e.currentTarget.dataset.section as Section
    if (!section || section === this.data.activeSection) return
    this.setData({ activeSection: section })
    if (section === 'game') void this.loadGameStats(getCurrentUserId())
  },

  async loadGameStats(childId: string) {
    if (!childId) return
    await Promise.all([this.loadWeeklyLearning(childId), this.loadLearningOverview(childId)])
  },

  async loadWeeklyLearning(childId: string) {
    try {
      const { weekStart, weekEnd } = getWeekRangeKey(new Date())
      const summary = await fetchWeeklyLearning(childId, weekStart, weekEnd)
      this.setData({ weeklyLearning: toWeeklyLearningView(summary) })
    } catch (e) {
      console.warn('loadWeeklyLearning failed', e)
    }
  },

  async loadLearningOverview(childId: string) {
    try {
      const overview = await fetchLearningOverview(childId)
      this.setData({ learningOverview: overview })
    } catch (e) {
      console.warn('loadLearningOverview failed', e)
    }
  },

  loadBreakdown() {
    const userId = getCurrentUserId()
    const today = new Date()
    const { start, end } = rangeOf(today, this.data.period)
    const breakdown = toRows(computeTaskBreakdown(this.records, userId, start, end))
    // 分离加分项（fixed / bonus）和减分项（penalty）
    const bonusBreakdown = breakdown.filter((item) => item.type === 'fixed' || item.type === 'bonus' || item.type === 'custom')
    const penaltyBreakdown = breakdown.filter((item) => item.type === 'penalty')
    this.setData({ breakdown, bonusBreakdown, penaltyBreakdown })
  },

  onPeriodChange(e: WechatMiniprogram.TouchEvent) {
    const period = Number(e.currentTarget.dataset.period) as Period
    if (period === this.data.period) return
    this.setData({ period }, () => this.loadBreakdown())
  },

  // 点击趋势柱形图 → 进入该日的历史记录（需求：首页去掉历史入口，改由趋势图进入）
  onBarTap(e: WechatMiniprogram.TouchEvent) {
    const date = e.currentTarget.dataset.date as string
    if (!date) return
    wx.navigateTo({ url: `/pages/history/history?date=${date}` })
  },
})
