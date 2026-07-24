import {
  resolveInviteCode,
  spectateFamily,
  getHomeState,
  getSpectating,
  getMyJoinRequest,
  enterSpectatorView,
  leaveFamily,
  resetFamilyState,
  createFamily,
  loadConfig,
} from '../../utils/data'

// 分享落地页（share-spectate 阶段 C）：好友点开分享卡片后进入。
// 三按钮：加入家庭 / 新建家庭 / 围观家庭（C6）。
// 预选逻辑（C2–C5）按「已是成员 / 待审核 / 已围观」直接跳过；其余展示三按钮。
// 注意：围观只读视图（C5/C10 的 enterSpectatorView）与 spectating 状态依赖阶段 B，
// 现已随阶段 A 云函数部署 + 阶段 B 状态层完成而可用（见 utils/data.ts 的 enterSpectatorView）。
Page({
  data: {
    inviteCode: '',
    familyName: '',
    familyId: '',
    resolved: false, // 邀请码是否已解析出家庭
    resolving: false, // 解析中
    hasHome: false, // 是否已有自己的家庭（用于 C9 二次确认）
    creating: false,
    spectating: false,
    nickname: '',
    error: '', // 邀请码无效提示
  },

  async onLoad(options: any) {
    const code = ((options && options.inviteCode) || '').toUpperCase()
    if (!code) return // 无码兜底：仍展示三按钮
    this.setData({ inviteCode: code, resolving: true })
    try {
      const info = await resolveInviteCode(code) // C2，依赖 A27
      this.setData({ familyId: info.familyId, familyName: info.familyName, resolved: true, resolving: false })
      await this.tryPreselect(info.familyId)
    } catch (e) {
      // 邀请码无效或云函数未部署：展示三按钮并提示
      this.setData({ resolving: false, error: (e as Error).message || '邀请码无效' })
    }
  },

  // 预选：已成员→index；待审核→pending；已围观→只读视图（C3/C4/C5）
  async tryPreselect(familyId: string) {
    const home = getHomeState()
    if (home && home.familyId === familyId) {
      wx.reLaunch({ url: '/pages/index/index' }) // C3 已是该家庭成员
      return
    }
    try {
      const req = await getMyJoinRequest()
      if (req && req.familyId === familyId) {
        wx.reLaunch({ url: '/pages/join/join?mode=pending' }) // C4 待审核
        return
      }
    } catch (e) {
      /* 忽略，继续走默认三按钮 */
    }
    const spec = getSpectating().find((s) => s.familyId === familyId)
    if (spec) {
      try {
        await enterSpectatorView(familyId) // C5 已围观 → 只读视图
        wx.reLaunch({ url: '/pages/index/index' })
      } catch (e) {
        wx.showToast({ title: (e as Error).message, icon: 'none' })
      }
      return
    }
    this.setData({ hasHome: !!home }) // C6 默认三按钮
  },

  // C7 加入家庭：跳转到申请加入页并预填邀请码
  onJoin() {
    wx.reLaunch({ url: `/pages/join/join?mode=request&inviteCode=${this.data.inviteCode}` })
  },

  onNicknameInput(e: WechatMiniprogram.Input) {
    this.setData({ nickname: e.detail.value })
  },

  // C8 / C9 新建家庭（无 home 直建；有 home 二次确认后退出再建）
  async onCreateOwn() {
    const home = getHomeState()
    const doCreate = async () => {
      if (this.data.creating) return
      this.setData({ creating: true })
      try {
        await createFamily(this.data.nickname || '')
        await loadConfig()
        getApp<IAppOption>().markReady()
        wx.reLaunch({ url: '/pages/index/index' })
      } catch (e) {
        wx.showToast({ title: (e as Error).message || '创建失败', icon: 'none' })
      } finally {
        this.setData({ creating: false })
      }
    }
    if (home) {
      wx.showModal({
        title: '新建家庭',
        content: '将退出当前家庭并创建一个全新家庭，确定吗？',
        confirmText: '新建',
        success: (res) => {
          if (!res.confirm) return
          wx.showLoading({ title: '退出中', mask: true })
          leaveFamily()
            .then(() => {
              resetFamilyState()
              wx.hideLoading()
              doCreate()
            })
            .catch((err: Error) => {
              wx.hideLoading()
              wx.showToast({ title: err.message || '退出失败', icon: 'none' })
            })
        },
      })
    } else {
      doCreate()
    }
  },

  // C10 围观家庭（依赖 A21 spectateFamily + 阶段 B 状态层）
  async onSpectate() {
    if (this.data.spectating) return
    this.setData({ spectating: true })
    try {
      await spectateFamily(this.data.inviteCode) // 建立只读围观关系
      try {
        await enterSpectatorView(this.data.familyId) // 进入只读视图
        wx.reLaunch({ url: '/pages/index/index' })
      } catch (e) {
        wx.showToast({ title: (e as Error).message, icon: 'none' })
      }
    } catch (e) {
      wx.showToast({ title: (e as Error).message || '围观失败', icon: 'none' })
    } finally {
      this.setData({ spectating: false })
    }
  },
})
