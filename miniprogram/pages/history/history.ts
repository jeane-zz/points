import { getCurrentUserId, fetchDailyRecord, saveDailyRecord, formatDate, getActiveTasks, getDateRange, getFamilyId, isConfigReady, isSpectator, resolveTaskById, buildSnapshot, defaultPoints, DailyRecord, Task, TaskSnapshot } from '../../utils/data'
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
  // 优先以 completedTaskSnapshots 展示当时名称/图标/分值（R4/R5）：改名、删建后仍可读；
  // 兼容无快照的旧记录，回退 resolveTaskById。
  renderTasks() {
    const userId = getCurrentUserId()
    const record = this.dayRecord
    const completedIds = new Set(record ? record.completedTaskIds : [])
    const snaps = record && Array.isArray(record.completedTaskSnapshots) ? record.completedTaskSnapshots : []
    const snapById = new Map<string, TaskSnapshot>()
    snaps.forEach((s) => snapById.set(s.id, s))

    // 当前启用任务：完成态以 completedTaskIds 为准；若当天写有快照，优先用快照当时的名称/图标/分值展示
    const activeList: HistoryTask[] = getActiveTasks(userId, this.data.currentDate).map((task) => {
      const snap = snapById.get(task.id)
      return {
        ...task,
        name: snap ? snap.name : task.name,
        icon: snap ? snap.icon : task.icon,
        points: snap && typeof snap.points === 'number' ? snap.points : task.points,
        completed: completedIds.has(task.id),
      }
    })

    const activeIds = new Set(activeList.map((t) => t.id))
    const extra: HistoryTask[] = []
    if (snaps.length) {
      // 有快照：以快照还原已完成且已不在当前启用集的项目（改名/删建/停用），确保历史可读
      snaps.forEach((s) => {
        if (activeIds.has(s.id) || !completedIds.has(s.id)) return
        extra.push({
          id: s.id,
          name: s.name,
          icon: s.icon,
          type: s.type,
          points: typeof s.points === 'number' ? s.points : defaultPoints(s.type),
          enabled: false,
          deleted: true,
          completed: true,
        })
      })
    } else {
      // 无快照（迁移前旧记录）：回退 resolveTaskById 还原已完成且已不在启用集的项目
      completedIds.forEach((id) => {
        if (activeIds.has(id)) return
        const t = resolveTaskById(userId, id)
        if (t) extra.push({ ...t, completed: true })
      })
    }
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
  // 同步维护 completedTaskSnapshots，保证云函数计分与历史展示一致（R4/R5）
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
      if (record.completedTaskSnapshots) {
        record.completedTaskSnapshots = record.completedTaskSnapshots.filter((s) => s.id !== taskId)
      }
    } else {
      record.completedTaskIds.push(taskId)
      if (!record.completedTaskSnapshots) record.completedTaskSnapshots = []
      const t = resolveTaskById(record.userId, taskId)
      if (t) record.completedTaskSnapshots.push(buildSnapshot(t))
    }
    this.renderTasks()

    saveDailyRecord(record).catch((e) => {
      // 回滚：恢复完成态与快照
      const i = record.completedTaskIds.indexOf(taskId)
      if (wasCompleted) {
        if (i < 0) {
          record.completedTaskIds.push(taskId)
          if (record.completedTaskSnapshots) {
            const t = resolveTaskById(record.userId, taskId)
            if (t) record.completedTaskSnapshots.push(buildSnapshot(t))
          }
        }
      } else if (i >= 0) {
        record.completedTaskIds.splice(i, 1)
        if (record.completedTaskSnapshots) {
          record.completedTaskSnapshots = record.completedTaskSnapshots.filter((s) => s.id !== taskId)
        }
      }
      this.renderTasks()
      reportError(e)
    })
  },
})
