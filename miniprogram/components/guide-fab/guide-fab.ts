const FAB_CLOSED_KEY = 'guide_fab_closed'
const FAB_POS_KEY = 'guide_fab_pos'
const BALL_RPX = 96
const MARGIN_RPX = 24
const INIT_TOP_RPX = 300

Component({
  data: {
    visible: true,
    pos: { x: 0, y: 0 } as { x: number; y: number },
  },

  lifetimes: {
    attached() {
      this.refresh()
      this.initPos()
    },
  },

  pageLifetimes: {
    // 设置页开关小球显隐后，返回主页面时重新读取标记，即时反映
    show() {
      this.refresh()
    },
  },

  methods: {
    refresh() {
      this.setData({ visible: !wx.getStorageSync(FAB_CLOSED_KEY) })
    },

    // 计算小球初始位置（px）：右上角 top:300rpx，并读取上次拖放位置
    initPos() {
      const info = wx.getSystemInfoSync()
      const scale = info.windowWidth / 750
      const ballPx = BALL_RPX * scale
      const x = info.windowWidth - ballPx - MARGIN_RPX * scale
      const y = INIT_TOP_RPX * scale
      const saved = wx.getStorageSync(FAB_POS_KEY)
      if (saved && typeof saved.x === 'number' && typeof saved.y === 'number') {
        this.setData({ pos: { x: saved.x, y: saved.y } })
      } else {
        this.setData({ pos: { x, y } })
      }
    },

    onTouchStart(e: any) {
      const t = e.touches[0]
      const d = this as any
      d._sx = t.clientX
      d._sy = t.clientY
      d._ox = this.data.pos.x
      d._oy = this.data.pos.y
      d._moved = false
    },

    onTouchMove(e: any) {
      const t = e.touches[0]
      const d = this as any
      const dx = t.clientX - d._sx
      const dy = t.clientY - d._sy
      if (Math.abs(dx) > 6 || Math.abs(dy) > 6) d._moved = true
      const info = wx.getSystemInfoSync()
      const scale = info.windowWidth / 750
      const ballPx = BALL_RPX * scale
      let nx = d._ox + dx
      let ny = d._oy + dy
      // 限制在视口内，避免拖出屏幕
      nx = Math.max(0, Math.min(nx, info.windowWidth - ballPx))
      ny = Math.max(0, Math.min(ny, info.windowHeight - ballPx))
      this.setData({ pos: { x: nx, y: ny } })
    },

    onTouchEnd() {
      const d = this as any
      if (d._moved) {
        // 拖拽结束：持久化落点
        wx.setStorageSync(FAB_POS_KEY, this.data.pos)
      } else {
        // 未拖动：视为点击，打开帮助页
        this.onOpen()
      }
    },

    onOpen() {
      wx.navigateTo({ url: '/pages/guide/guide' })
    },

    onClose() {
      // 关闭前提示用户：可在「用户/设置 → 显示使用帮助小球」重新打开
      wx.showModal({
        title: '隐藏帮助小球',
        content: '已隐藏使用帮助。\n如需再次显示，请到「用户/设置 → 显示使用帮助小球」重新打开。',
        showCancel: true,
        cancelText: '取消',
        confirmText: '确认隐藏',
        success: (res) => {
          if (res.confirm) {
            wx.setStorageSync(FAB_CLOSED_KEY, '1')
            this.setData({ visible: false })
          }
        },
      })
    },
  },
})
