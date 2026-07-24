import {
  getActiveFamilyId,
  getHomeState,
  getSpectating,
  setActiveFamily,
  loadConfig,
  loadFamily,
  stopSpectating,
  getInviteCode,
} from '../../utils/data'

interface SwitcherItem {
  familyId: string
  familyName: string
  kind: 'home' | 'spectating'
  isActive: boolean
  inviteCode: string
}

Component({
  data: {
    visible: false,
    items: [] as SwitcherItem[],
  },

  methods: {
    open() {
      this.refresh()
      this.setData({ visible: true })
    },

    close() {
      this.setData({ visible: false })
    },

    noop() {},

    refresh() {
      const activeId = getActiveFamilyId()
      const items: SwitcherItem[] = []
      const home = getHomeState()
      if (home) {
        items.push({
          familyId: home.familyId,
          familyName: home.name || '我的家庭',
          kind: 'home',
          isActive: home.familyId === activeId,
          inviteCode: '',
        })
      }
      getSpectating().forEach((s) => {
        items.push({
          familyId: s.familyId,
          familyName: s.familyName,
          kind: 'spectating',
          isActive: s.familyId === activeId,
          inviteCode: s.inviteCode,
        })
      })
      this.setData({ items })
    },

    // D4 选择：设 active → 重载 config → 回首页统一渲染（围观则只读）
    async onSelect(event: any) {
      const familyId = event.currentTarget.dataset.familyid as string
      if (familyId === getActiveFamilyId()) {
        this.close()
        return
      }
      wx.showLoading({ title: '切换中', mask: true })
      try {
        setActiveFamily(familyId)
        await loadConfig(familyId)
        wx.hideLoading()
        this.close()
        wx.reLaunch({ url: '/pages/index/index' })
      } catch (e: any) {
        wx.hideLoading()
        wx.showToast({ title: (e && e.message) || '切换失败', icon: 'none' })
      }
    },

    // E4 申请加入（围观家庭 → 复用 join 页完成昵称 + requestJoin + 等待审核）
    onApply(event: any) {
      const familyId = event.currentTarget.dataset.familyid as string
      // 当前正在围观该家庭时，用当前 active 的邀请码；否则取该项自带码
      const code = familyId === getActiveFamilyId() ? getInviteCode() : (this.data.items.find((i) => i.familyId === familyId) || {} as SwitcherItem).inviteCode
      if (!code) {
        wx.showToast({ title: '缺少邀请码', icon: 'none' })
        return
      }
      this.close()
      wx.navigateTo({ url: `/pages/join/join?mode=request&inviteCode=${code}` })
    },

    // D5 退出围观（入口保留；stopSpectating 依赖阶段 A26 部署后生效）
    async onExit(event: any) {
      const familyId = event.currentTarget.dataset.familyid as string
      const familyName = event.currentTarget.dataset.name as string
      wx.showModal({
        title: '退出围观',
        content: `确定退出对「${familyName}」的围观吗？`,
        confirmText: '退出',
        confirmColor: '#e64340',
        success: async (res) => {
          if (!res.confirm) return
          wx.showLoading({ title: '退出中', mask: true })
          try {
            await stopSpectating(familyId)
            // 重新拉取最新 home/spectating，本地态对齐云端
            await loadFamily()
            const home = getHomeState()
            const remaining = getSpectating()
            this.refresh()
            if (home || remaining.length) {
              const next = home ? home.familyId : remaining[0].familyId
              setActiveFamily(next)
              await loadConfig(next)
              this.close()
              wx.reLaunch({ url: '/pages/index/index' })
            } else {
              this.close()
              wx.reLaunch({ url: '/pages/family/family' })
            }
          } catch (e: any) {
            wx.hideLoading()
            wx.showToast({ title: (e && e.message) || '退出失败', icon: 'none' })
          }
        },
      })
    },
  },
})
