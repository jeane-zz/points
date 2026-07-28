import {
  getCurrentUserId,
  getTasks,
  getCustomTasks,
  addCustomTask,
  removeCustomTask,
  getAllCustomTasks,
  saveCustomTasks,
  setFixedTaskEnabled,
  getFixedTaskOrder,
  setFixedTaskOrder,
  getCurrentRole,
  MAX_CUSTOM_TASKS,
  isSpectator,
  subscribeConfig,
  onConfigChange,
  Task,
  getBonusTasks,
  getAllBonusTasks,
  addBonusTask,
  removeBonusTask,
  saveBonusTasks,
  getPenaltyTasks,
  getAllPenaltyTasks,
  addPenaltyTask,
  removePenaltyTask,
  savePenaltyTasks,
  getFixedPoints,
  setFixedPoints,
  POSITIVE_RANGE,
  PENALTY_RANGE,
} from '../../utils/data'

// 每个固定项目行的高度（含间距），单位 rpx
const ITEM_H_RPX = 112

interface DragState {
  startY: number
  sourceIndex: number
  currentIndex: number
  itemH: number
}

// 分值 stepper 元信息，添加到 Task 上用于视图层渲染
interface StepperInfo {
  _sv: number  // 当前显示值（已含正负号）
  _min: number // 区间下界
  _max: number // 区间上界
}

Page({
  itemHeightPx: 56,
  _dragState: null as DragState | null,
  _unsub: null as (() => void) | null,
  _offConfig: null as (() => void) | null,

  data: {
    fixedTasks: [] as (Task & StepperInfo)[],
    orderIds: [] as string[],
    draggingId: '',
    dragTranslateY: 0,
    sourceIndex: -1,
    itemShifts: {} as Record<number, number>,
    dropIndex: -1,
    placeholderTop: 0,
    customTasks: [] as (Task & StepperInfo)[],
    bonusTasks: [] as (Task & StepperInfo)[],
    penaltyTasks: [] as (Task & StepperInfo)[],
    newTaskName: '',
    newBonusName: '',
    newPenaltyName: '',
    remaining: 0,
    isAdmin: false,
    isSpectator: false, // D10 围观只读
  },

  onLoad() {
    const info = wx.getWindowInfo()
    this.itemHeightPx = (ITEM_H_RPX * info.windowWidth) / 750
    // R6b 实时同步：订阅配置变更，其他成员改动时自动重渲染，避免各自陈旧副本
    this._offConfig = onConfigChange(() => this.loadTasks())
    this._unsub = subscribeConfig()
  },

  onShow() {
    this.loadTasks()
  },

  loadTasks() {
    const userId = getCurrentUserId()
    const all = getTasks(userId)
    const fixedById: Record<string, Task> = {}
    all.filter((t) => t.type === 'fixed').forEach((t) => { fixedById[t.id] = t })

    const orderIds = getFixedTaskOrder(userId)
    const fixedTasks: (Task & StepperInfo)[] = []
    orderIds.forEach((id) => {
      const task = fixedById[id]
      if (!task) return
      fixedTasks.push({
        ...task,
        _sv: getFixedPoints(userId, id),
        _min: POSITIVE_RANGE.min,
        _max: POSITIVE_RANGE.max,
      })
    })

    const customTasks: (Task & StepperInfo)[] = getCustomTasks(userId).map((t) => ({
      ...t,
      _sv: t.points != null ? t.points : 1,
      _min: POSITIVE_RANGE.min,
      _max: POSITIVE_RANGE.max,
    }))

    const bonusTasks: (Task & StepperInfo)[] = getBonusTasks(userId).map((t) => ({
      ...t,
      _sv: t.points != null ? t.points : 1,
      _min: POSITIVE_RANGE.min,
      _max: POSITIVE_RANGE.max,
    }))

    const penaltyTasks: (Task & StepperInfo)[] = getPenaltyTasks(userId).map((t) => ({
      ...t,
      _sv: t.points != null ? t.points : -1,
      _min: PENALTY_RANGE.min,
      _max: PENALTY_RANGE.max,
    }))

    this.setData({
      fixedTasks,
      orderIds,
      customTasks,
      bonusTasks,
      penaltyTasks,
      remaining: MAX_CUSTOM_TASKS - customTasks.length,
      isAdmin: getCurrentRole() === 'admin',
      isSpectator: isSpectator(),
    })
  },

  // 管理员启用/停用固定项目（需求 7.1）
  toggleFixed(event: any) {
    if (!this.data.isAdmin) return
    const taskId = event.currentTarget.dataset.taskid
    const enabled = event.detail.value
    const userId = getCurrentUserId()
    setFixedTaskEnabled(userId, taskId, enabled)
    this.loadTasks()
  },

  // ===== 分值 stepper：正向 1~5 / 减分 -5~-1 =====
  onStepperChange(event: WechatMiniprogram.TouchEvent) {
    if (!this.data.isAdmin) return
    const { taskid, type, delta } = event.currentTarget.dataset
    const d = Number(delta) as number
    const userId = getCurrentUserId()

    const isPenalty = type === 'penalty'
    const range = isPenalty ? PENALTY_RANGE : POSITIVE_RANGE

    // 取当前值
    let curVal: number
    if (type === 'fixed') {
      curVal = getFixedPoints(userId, taskid as string)
    } else {
      const arr =
        type === 'bonus' ? this.data.bonusTasks :
        type === 'penalty' ? this.data.penaltyTasks :
        this.data.customTasks
      const task = arr.find((t) => t.id === taskid)
      curVal = task != null && task._sv != null ? task._sv : (isPenalty ? -1 : 1)
    }

    const newVal = curVal + d
    if (newVal < range.min || newVal > range.max) {
      wx.showToast({ title: '分值已到边界', icon: 'none' })
      return
    }

    // 持久化
    try {
      if (type === 'fixed') {
        setFixedPoints(userId, taskid as string, newVal)
      } else if (type === 'bonus') {
        const tasks = getAllBonusTasks(userId)
        const t = tasks.find((x) => x.id === taskid)
        if (t) { t.points = newVal; saveBonusTasks(userId, tasks) }
      } else if (type === 'penalty') {
        const tasks = getAllPenaltyTasks(userId)
        const t = tasks.find((x) => x.id === taskid)
        if (t) { t.points = newVal; savePenaltyTasks(userId, tasks) }
      } else {
        const tasks = getAllCustomTasks(userId)
        const t = tasks.find((x) => x.id === taskid)
        if (t) { t.points = newVal; saveCustomTasks(userId, tasks) }
      }
    } catch (_e) {
      // clampPoints 抛错时静默，loadTasks 会回滚到云端最新
    }
    this.loadTasks()
  },

  // ---------- 拖拽排序（仅左侧手柄触发） ----------
  onHandleTouchStart(event: any) {
    if (!this.data.isAdmin) return
    const index = event.currentTarget.dataset.index
    const taskId = event.currentTarget.dataset.taskid
    const touch = event.changedTouches[0]
    this._dragState = {
      startY: touch.pageY,
      sourceIndex: index,
      currentIndex: index,
      itemH: this.itemHeightPx,
    }
    this.setData({ draggingId: taskId, sourceIndex: index })
  },

  onHandleTouchMove(event: any) {
    const ds = this._dragState
    if (!ds) return
    const touch = event.changedTouches[0]
    const deltaY = touch.pageY - ds.startY
    const n = this.data.orderIds.length

    const slotOffset = Math.round(deltaY / ds.itemH)
    const targetIndex = Math.max(0, Math.min(n - 1, ds.sourceIndex + slotOffset))
    ds.currentIndex = targetIndex

    const placeholderOn = targetIndex !== ds.sourceIndex
    const shifts: Record<number, number> = {}
    if (placeholderOn) {
      if (targetIndex > ds.sourceIndex) {
        for (let i = ds.sourceIndex + 1; i <= targetIndex; i++) {
          shifts[i] = -ds.itemH
        }
      } else {
        for (let i = targetIndex; i < ds.sourceIndex; i++) {
          shifts[i] = ds.itemH
        }
      }
    }
    this.setData({
      dragTranslateY: deltaY,
      itemShifts: shifts,
      dropIndex: placeholderOn ? targetIndex : -1,
      placeholderTop: placeholderOn ? targetIndex * ds.itemH : 0,
    })
  },

  onHandleTouchEnd() {
    const ds = this._dragState
    if (!ds) return

    if (ds.currentIndex !== ds.sourceIndex) {
      const order = this.data.orderIds.slice()
      const dragId = order[ds.sourceIndex]
      order.splice(ds.sourceIndex, 1)
      order.splice(ds.currentIndex, 0, dragId)

      const tasks = this.data.fixedTasks.slice()
      const task = tasks.splice(ds.sourceIndex, 1)[0]
      tasks.splice(ds.currentIndex, 0, task)

      this.setData({ orderIds: order, fixedTasks: tasks })
      setFixedTaskOrder(getCurrentUserId(), order)
    }

    this._dragState = null
    this.setData({ draggingId: '', dragTranslateY: 0, dropIndex: -1, sourceIndex: -1, itemShifts: {} })
  },

  // ---------- 自定义项目（积分项目模块内）----------
  onInputName(event: any) {
    this.setData({ newTaskName: event.detail.value })
  },

  addTask() {
    if (this.data.isSpectator) return
    const { newTaskName, customTasks } = this.data
    const userId = getCurrentUserId()
    if (!newTaskName.trim()) {
      wx.showToast({ title: '请输入任务名称', icon: 'none' })
      return
    }
    if (customTasks.length >= MAX_CUSTOM_TASKS) {
      wx.showToast({ title: `最多只能添加${MAX_CUSTOM_TASKS}个自定义项目`, icon: 'none' })
      return
    }
    addCustomTask(userId, newTaskName.trim())
    this.setData({ newTaskName: '' })
    this.loadTasks()
  },

  removeCustom(event: any) {
    if (this.data.isSpectator) return
    const taskId = event.currentTarget.dataset.taskid
    const userId = getCurrentUserId()
    removeCustomTask(userId, taskId)
    this.loadTasks()
  },

  // ---------- 加分项 ----------
  onInputBonusName(event: any) {
    this.setData({ newBonusName: event.detail.value })
  },

  addBonus() {
    if (this.data.isSpectator) return
    const { newBonusName } = this.data
    const userId = getCurrentUserId()
    if (!newBonusName.trim()) {
      wx.showToast({ title: '请输入加分项名称', icon: 'none' })
      return
    }
    addBonusTask(userId, newBonusName.trim())
    this.setData({ newBonusName: '' })
    this.loadTasks()
  },

  removeBonus(event: any) {
    if (this.data.isSpectator) return
    const taskId = event.currentTarget.dataset.taskid
    const userId = getCurrentUserId()
    removeBonusTask(userId, taskId)
    this.loadTasks()
  },

  // ---------- 减分项 ----------
  onInputPenaltyName(event: any) {
    this.setData({ newPenaltyName: event.detail.value })
  },

  addPenalty() {
    if (this.data.isSpectator) return
    const { newPenaltyName } = this.data
    const userId = getCurrentUserId()
    if (!newPenaltyName.trim()) {
      wx.showToast({ title: '请输入减分项名称', icon: 'none' })
      return
    }
    addPenaltyTask(userId, newPenaltyName.trim())
    this.setData({ newPenaltyName: '' })
    this.loadTasks()
  },

  removePenalty(event: any) {
    if (this.data.isSpectator) return
    const taskId = event.currentTarget.dataset.taskid
    const userId = getCurrentUserId()
    removePenaltyTask(userId, taskId)
    this.loadTasks()
  },

  onUnload() {
    if (this._offConfig) this._offConfig()
    if (this._unsub) this._unsub()
  },
})
