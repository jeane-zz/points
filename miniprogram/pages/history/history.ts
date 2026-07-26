import { getCurrentUserId, fetchDailyRecord, saveDailyRecord, formatDate, getActiveTasks, getDateRange, getFamilyId, isConfigReady, isSpectator, resolveTaskById, DailyRecord, Task } from '../../utils/data'
import { reportError } from '../../utils/error'

interface HistoryTask extends Task {
  completed: boolean
}

Page({
  // 缓存当天记录对象，供乐观更新时本地改动 + 保存，避免每次点按重拉
  dayRecord: null as DailyRecord | null,

  data: {
    currentDate: formatDate(new Date()),
    taskList: [] as HistoryTask[],
    startDate: '',
    endDate: '',
    isSpectator: false, // D10 围观只读
  },

  onLoad(options?: { date?: string }) {
    // 由统计报表趋势图带日期进入时，直接定位到那一天
    if (options && options.date) {
      this.setData({ currentDate: options.date })
    }
  },

  onShow() {
    // 保留用户已选的历史日期，避免每次返回页面被重置回今天
    this.loadHistory(this.data.currentDate || formatDate(new Date()))
  },

  async loadHistory(currentDate: string) {
    await getApp<IAppOption>().ready
    if (!getFamilyId() || !isConfigReady()) return
    this.setData({ isSpectator: isSpectator() })
    const userId = getCurrentUserId()
    // 仅首次进入显示 loading；切日期/返回页面静默刷新，不闪转圈
    const firstLoad = this.data.taskList.length === 0
    if (firstLoad) wx.showLoading({ title: '加载中' })
    try {
      const record = await fetchDailyRecord(userId, currentDate)
      this.dayRecord = record
      const { start, end } = getDateRange()
      this.setData({ currentDate, startDate: start, endDate: end })
      this.renderTasks()
    } finally {
      if (firstLoad) wx.hideLoading()
    }
  },

  // 依据缓存的 dayRecord 重建任务完成态（纯本地）
  renderTasks() {
    const userId = getCurrentUserId()
    const record = this.dayRecord
    const completed = new Set(record ? record.completedTaskIds : [])
    const activeList: HistoryTask[] = getActiveTasks(userId, this.data.currentDate).map((task) => ({
      ...task,
      completed: completed.has(task.id),
    }))
    // 已删除/已停用的项目若当天曾完成，仍按 id 还原名称展示，确保历史记录不丢
    const activeIds = new Set(activeList.map((t) => t.id))
    const extra: HistoryTask[] = []
    completed.forEach((id) => {
      if (activeIds.has(id)) return
      const t = resolveTaskById(userId, id)
      if (t) extra.push({ ...t, completed: true })
    })
    this.setData({ taskList: [...activeList, ...extra] })
  },

  onDateChange(event: any) {
    this.loadHistory(event.detail.value)
  },

  // 前一天/后一天快捷切换，超出「近一年～今天」范围则忽略
  shiftDay(delta: number) {
    const [y, m, d] = this.data.currentDate.split('-').map(Number)
    const target = formatDate(new Date(y, m - 1, d + delta))
    if (target < this.data.startDate || target > this.data.endDate) return
    this.loadHistory(target)
  },

  prevDay() {
    this.shiftDay(-1)
  },

  nextDay() {
    this.shiftDay(1)
  },

  // 乐观更新：本地先翻 + 重渲染，后台保存，失败回滚（对齐首页，省 2 次网络）
  toggleTask(event: any) {
    // D10 围观只读：禁止修改历史打卡
    if (isSpectator()) return
    const viewDate = this.data.currentDate
    const record = this.dayRecord
    // 视图日期与缓存记录日期不一致（日期切换异步期间）时放弃，避免把勾选写到错误的日期
    if (!record || record.date !== viewDate) return
    const taskId = event.currentTarget.dataset.taskid
    // 已删除项目：历史记录只读，不允许改动其完成态
    const task = this.data.taskList.find((t) => t.id === taskId)
    if (task && task.deleted) return
    const index = record.completedTaskIds.indexOf(taskId)
    const wasCompleted = index >= 0
    if (wasCompleted) {
      record.completedTaskIds.splice(index, 1)
    } else {
      record.completedTaskIds.push(taskId)
    }
    this.renderTasks()

    saveDailyRecord({
      userId: record.userId,
      date: viewDate,
      completedTaskIds: record.completedTaskIds.slice(),
      mealStatus: record.mealStatus,
    }).catch((e) => {
      const i = record.completedTaskIds.indexOf(taskId)
      if (wasCompleted) {
        if (i < 0) record.completedTaskIds.push(taskId)
      } else if (i >= 0) {
        record.completedTaskIds.splice(i, 1)
      }
      this.renderTasks()
      reportError(e)
    })
  },
})
