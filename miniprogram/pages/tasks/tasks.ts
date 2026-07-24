import {
  getCurrentUserId,
  getTasks,
  getCustomTasks,
  saveCustomTasks,
  setFixedTaskEnabled,
  getFixedTaskOrder,
  setFixedTaskOrder,
  getCurrentRole,
  MAX_CUSTOM_TASKS,
  isSpectator,
  Task,
} from '../../utils/data'

// 每个固定项目行的高度（含间距），单位 rpx
const ITEM_H_RPX = 112

interface DragState {
  startY: number
  sourceIndex: number
  currentIndex: number
  itemH: number
}

Page({
  itemHeightPx: 56,
  _dragState: null as DragState | null,

  data: {
    fixedTasks: [] as Task[],
    orderIds: [] as string[],
    draggingId: '',
    dragTranslateY: 0,
    sourceIndex: -1,
    itemShifts: {} as Record<number, number>,
    dropIndex: -1,
    placeholderTop: 0,
    customTasks: [] as Task[],
    newTaskName: '',
    remaining: 0,
    isAdmin: false,
    isSpectator: false, // D10 围观只读
  },

  onLoad() {
    const info = wx.getWindowInfo()
    this.itemHeightPx = (ITEM_H_RPX * info.windowWidth) / 750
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
    const fixedTasks: Task[] = []
    orderIds.forEach((id) => {
      const task = fixedById[id]
      if (!task) return
      fixedTasks.push({ ...task })
    })

    const customTasks = getCustomTasks(userId)
    this.setData({
      fixedTasks,
      orderIds,
      customTasks,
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

    // 计算目标槽位（不重排数组，只在状态中记录）
    const slotOffset = Math.round(deltaY / ds.itemH)
    const targetIndex = Math.max(0, Math.min(n - 1, ds.sourceIndex + slotOffset))
    ds.currentIndex = targetIndex

    // 仅更新视觉偏移量，不触发数组重排 → 视图节点不重建，触摸链不断
    const placeholderOn = targetIndex !== ds.sourceIndex
    const shifts: Record<number, number> = {}
    if (placeholderOn) {
      if (targetIndex > ds.sourceIndex) {
        // 向下拖：源位置后到目标位置的项目整体上移，目标位腾出间隙
        for (let i = ds.sourceIndex + 1; i <= targetIndex; i++) {
          shifts[i] = -ds.itemH
        }
      } else {
        // 向上拖：目标位置到源位置之前的项目整体下移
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

    // 松手后一次性重排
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

  onInputName(event: any) {
    this.setData({ newTaskName: event.detail.value })
  },

  // 自定义项目的增删对所有用户开放（需求 7.2）
  addTask() {
    // D10 围观只读：禁止修改项目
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
    const task: Task = {
      id: `custom_${Date.now()}`,
      name: newTaskName.trim(),
      type: 'custom',
      enabled: true,
    }
    saveCustomTasks(userId, [...customTasks, task])
    this.setData({ newTaskName: '' })
    this.loadTasks()
  },

  removeTask(event: any) {
    // D10 围观只读：禁止修改项目
    if (this.data.isSpectator) return
    const taskId = event.currentTarget.dataset.taskid
    const userId = getCurrentUserId()
    const tasks = getCustomTasks(userId).filter((task) => task.id !== taskId)
    saveCustomTasks(userId, tasks)
    this.loadTasks()
  },
})
