import {
  CheckinProject,
  CheckinCategory,
  CheckinRecord,
  MonthStats,
  fetchCheckinData,
  saveRecord,
  fetchRecords,
  fetchMonthStats,
  todayDate,
  getMonthRange,
  getMonthLabel,
  formatCheckinTime,
  getProjectCount,
  isToday,
  getEncouragement,
  MAX_MULTI_COUNT,
  PRESET_CATEGORIES,
} from '../../utils/checkin'

type TabKey = 'today' | 'month'

interface DisplayProject extends CheckinProject {
  count: number
  completed: boolean
  isMax: boolean
}

interface DetailItem {
  project: CheckinProject
  count: number
}

interface MonthCalendarCell {
  isEmpty: boolean
  date?: string
  dayNum?: string
  totalCount?: number
  heatLevel?: number
  isToday?: boolean
  className?: string
}

Page({
  data: {
    activeTab: 'today' as TabKey,
    today: todayDate(),
    projects: [] as CheckinProject[],
    categories: [] as CheckinCategory[],
    selectedCategoryId: 'all',
    records: [] as CheckinRecord[],
    filteredProjects: [] as DisplayProject[],
    completedCount: 0,
    totalCount: 0,
    ringPercent: 0,
    encouragement: '',

    // 月视图（monthDate 用字符串 "YYYY-MM-DD"，避免 setData 序列化 Date 失真）
    monthDate: getMonthRange(new Date()).start,
    monthLabel: '',
    monthRange: getMonthRange(new Date()),
    monthStats: null as MonthStats | null,

    // 日期详情浮层
    showDetail: false,
    detailDate: '',
    detailIsToday: false,
    detailItems: [] as DetailItem[],
    detailRecords: [] as CheckinRecord[],
    monthCalendar: [] as MonthCalendarCell[],

    loading: false,
  },

  onLoad() {
    this.setData({
      monthLabel: getMonthLabel(this.data.monthDate),
    })
  },

  async onShow() {
    await this.loadCheckinData()
  },

  async loadCheckinData() {
    this.setData({ loading: true })
    try {
      const data = await fetchCheckinData()
      this.setData({ projects: data.projects, categories: data.categories })
      this.mergeRecordsAndProjects()
      await this.loadTabData()
    } catch (e) {
      wx.showToast({ title: (e as Error).message || '加载失败', icon: 'none' })
    } finally {
      this.setData({ loading: false })
    }
  },

  async loadTabData() {
    const { activeTab } = this.data
    if (activeTab === 'today') {
      await this.loadTodayRecords()
    } else if (activeTab === 'month') {
      await this.loadMonthStats()
    }
  },

  async loadTodayRecords() {
    const res = await fetchRecords(this.data.today)
    this.setData({ records: res.records })
    this.mergeRecordsAndProjects()
  },

  async loadMonthStats() {
    const { start, end } = this.data.monthRange
    const stats = await fetchMonthStats(start, end)
    const monthCalendar = this.buildMonthCalendar(stats)
    this.setData({ monthStats: stats, monthCalendar })
  },

  mergeRecordsAndProjects() {
    const { projects, records, selectedCategoryId } = this.data
    let filtered = projects
    if (selectedCategoryId !== 'all') {
      filtered = projects.filter((p) => p.categoryId === selectedCategoryId)
    }

    const displayProjects: DisplayProject[] = filtered.map((p) => {
      const count = getProjectCount(records, p._id)
      return {
        ...p,
        count,
        completed: p.type === 'once' ? count > 0 : count > 0,
        isMax: p.type === 'multi' && count >= MAX_MULTI_COUNT,
      }
    })

    const completedCount = displayProjects.filter((p) => p.completed).length
    const totalCount = displayProjects.length
    const ringPercent = totalCount ? Math.round((completedCount / totalCount) * 100) : 0

    this.setData({
      filteredProjects: displayProjects,
      completedCount,
      totalCount,
      ringPercent,
      encouragement: getEncouragement(ringPercent),
    })
  },

  onSwitchTab(event: any) {
    const tab = event.currentTarget.dataset.tab as TabKey
    if (tab === this.data.activeTab) return
    this.setData({ activeTab: tab }, async () => {
      await this.loadTabData()
    })
  },

  onSelectCategory(event: any) {
    const id = event.currentTarget.dataset.id
    this.setData({ selectedCategoryId: id }, () => {
      this.mergeRecordsAndProjects()
    })
  },

  async onToggleProject(event: any) {
    const projectId = event.currentTarget.dataset.id as string
    const project = this.data.projects.find((p) => p._id === projectId)
    if (!project) return
    if (!isToday(this.data.today)) return

    const count = getProjectCount(this.data.records, projectId)
    const recordAction = project.type === 'once'
      ? (count > 0 ? 'undo' : 'complete')
      : 'complete'

    if (project.type === 'multi' && count >= MAX_MULTI_COUNT) {
      wx.showToast({ title: '今日已达上限', icon: 'none' })
      return
    }

    try {
      const res = await saveRecord(projectId, this.data.today, recordAction)
      const updatedRecords = this.data.records.filter((r) => r.projectId !== projectId).concat(res.records)
      updatedRecords.sort((a, b) => b.timestamp - a.timestamp)
      this.setData({ records: updatedRecords })
      this.mergeRecordsAndProjects()
      if (recordAction === 'complete') {
        wx.vibrateShort({ type: 'light' })
      }
    } catch (e) {
      wx.showToast({ title: (e as Error).message || '操作失败', icon: 'none' })
    }
  },

  async onDecreaseProject(event: any) {
    const projectId = event.currentTarget.dataset.id as string
    const project = this.data.projects.find((p) => p._id === projectId)
    if (!project || project.type !== 'multi') return
    if (!isToday(this.data.today)) return

    const count = getProjectCount(this.data.records, projectId)
    if (count <= 0) return

    try {
      const res = await saveRecord(projectId, this.data.today, 'undo')
      const updatedRecords = this.data.records.filter((r) => r.projectId !== projectId).concat(res.records)
      updatedRecords.sort((a, b) => b.timestamp - a.timestamp)
      this.setData({ records: updatedRecords })
      this.mergeRecordsAndProjects()
    } catch (e) {
      wx.showToast({ title: (e as Error).message || '操作失败', icon: 'none' })
    }
  },

  onLongPressProject(event: any) {
    const projectId = event.currentTarget.dataset.id as string
    const project = this.data.projects.find((p) => p._id === projectId)
    if (!project || project.type !== 'multi') return
    if (!isToday(this.data.today)) return

    const count = getProjectCount(this.data.records, projectId)
    if (count <= 0) return

    wx.showModal({
      title: '减少打卡次数',
      content: `将「${project.name}」今日打卡次数减少 1 次？`,
      confirmColor: '#FF7A93',
      success: (res) => {
        if (res.confirm) this.onDecreaseProject({ currentTarget: { dataset: { id: projectId } } })
      },
    })
  },

  async onPrevMonth() {
    const [y, m] = this.data.monthRange.start.split('-').map(Number)
    const d = m === 1 ? new Date(y - 1, 11, 1) : new Date(y, m - 2, 1)
    const range = getMonthRange(d)
    this.setData({ monthDate: range.start, monthLabel: getMonthLabel(range.start), monthRange: range })
    await this.loadMonthStats()
  },

  async onNextMonth() {
    const [y, m] = this.data.monthRange.start.split('-').map(Number)
    const d = m === 12 ? new Date(y + 1, 0, 1) : new Date(y, m, 1)
    const range = getMonthRange(d)
    this.setData({ monthDate: range.start, monthLabel: getMonthLabel(range.start), monthRange: range })
    await this.loadMonthStats()
  },

  async onShowDayDetail(event: any) {
    const date = event.currentTarget.dataset.date as string
    if (!date) return
    try {
      const res = await fetchRecords(date)
      const records = res.records
      const detailItems = this.buildDetailItems(records)
      this.setData({
        showDetail: true,
        detailDate: date,
        detailIsToday: isToday(date),
        detailRecords: records,
        detailItems,
      })
    } catch (e) {
      wx.showToast({ title: '加载详情失败', icon: 'none' })
    }
  },

  buildDetailItems(records: CheckinRecord[]): DetailItem[] {
    const { projects } = this.data
    const projectMap: Record<string, CheckinProject> = {}
    projects.forEach((p) => { projectMap[p._id] = p })
    records.forEach((r) => {
      if (!projectMap[r.projectId]) {
        projectMap[r.projectId] = {
          _id: r.projectId,
          userId: r.userId,
          name: r.projectName,
          type: r.projectType,
          categoryId: r.categoryId,
          categoryName: '',
          categoryColor: r.categoryColor,
          isPreset: false,
          sortOrder: 0,
          enabled: true,
        }
      }
    })

    const items: DetailItem[] = []
    Object.keys(projectMap).forEach((pid) => {
      const project = projectMap[pid]
      const count = getProjectCount(records, pid)
      if (count > 0 || project.enabled) {
        items.push({ project, count })
      }
    })
    items.sort((a, b) => (a.project.sortOrder || 0) - (b.project.sortOrder || 0))
    return items
  },

  buildMonthCalendar(stats?: MonthStats | null): MonthCalendarCell[] {
    const { today } = this.data
    const monthStats = stats || this.data.monthStats
    if (!monthStats) return []
    // 不要用 data 里的 Date（setData 会序列化失真），改用可靠的 monthRange.start 字符串
    const start = this.data.monthRange.start // "YYYY-MM-DD"
    const year = parseInt(start.slice(0, 4), 10)
    const month = parseInt(start.slice(5, 7), 10) - 1
    const firstDay = new Date(year, month, 1).getDay()
    const leading = (firstDay + 6) % 7
    const cells: MonthCalendarCell[] = []

    for (let i = 0; i < leading; i++) {
      cells.push({ isEmpty: true, className: 'empty' })
    }

    monthStats.dailyStats.forEach((day) => {
      const totalCount = day.totalCount
      const heatLevel = totalCount >= 16
        ? 4
        : totalCount >= 10
          ? 3
          : totalCount >= 5
            ? 2
            : totalCount > 0
              ? 1
              : 0
      const isToday = day.date === today
      const heatClass = totalCount >= 16
        ? 'heat-level-4'
        : totalCount >= 10
          ? 'heat-level-3'
          : totalCount >= 5
            ? 'heat-level-2'
            : totalCount > 0
              ? 'heat-level-1'
              : ''
      let className = totalCount > 0 ? heatClass : 'empty'
      if (isToday) className += ' today'
      cells.push({
        isEmpty: false,
        date: day.date,
        dayNum: parseInt(day.date.slice(8, 10), 10).toString(),
        totalCount,
        heatLevel,
        isToday,
        className: className.trim(),
      })
    })

    while (cells.length % 7 !== 0) {
      cells.push({ isEmpty: true, className: 'empty' })
    }

    return cells
  },

  onCloseDetail() {
    this.setData({ showDetail: false })
  },

  onGoSettings() {
    wx.navigateTo({ url: '/pages/checkin/settings' })
  },

  onGoBack() {
    wx.navigateBack()
  },

  formatTime(timestamp: number): string {
    return formatCheckinTime(timestamp)
  },

  getCategoryColor(categoryId: string): string {
    const cat = this.data.categories.find((c) => c._id === categoryId)
    if (cat) return cat.color
    const preset = PRESET_CATEGORIES.find((c) => c._id === categoryId)
    return preset ? preset.color : '#9E9E9E'
  },

  getCategoryName(categoryId: string): string {
    const cat = this.data.categories.find((c) => c._id === categoryId)
    if (cat) return cat.name
    const preset = PRESET_CATEGORIES.find((c) => c._id === categoryId)
    return preset ? preset.name : '其他'
  },
})
