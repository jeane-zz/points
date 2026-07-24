import { createFamily, loadConfig, migrateLocalToCloud, requestJoin, getHomeState, getSpectating } from '../../utils/data'

Page({
  data: {
    creating: false,
    joining: false,
    inviteCode: '',
    codeInput: '',
    nickname: '', // 创建/加入时填写的昵称
  },

  onShow() {
    // 家庭页仅用于「无本家庭且无围观」的新用户创建/加入。
    // 已登录（有本家庭或正在围观）应直接进孩子积分页（首页），不滞留此页。
    const refresh = () => {
      const home = getHomeState()
      const spectating = getSpectating()
      return { home, spectating }
    }
    refresh()
    // 等 app.bootstrap 解析完家庭/配置后再判定是否跳转；
    // 用 4s 超时兜底，避免 bootstrap 异常时本页卡死。
    Promise.race([
      getApp<IAppOption>().ready,
      new Promise<void>((resolve) => setTimeout(resolve, 4000)),
    ]).then(() => {
      const { home, spectating } = refresh()
      if (home || spectating.length) {
        wx.reLaunch({ url: '/pages/index/index' })
      }
    })
  },

  onNicknameInput(e: WechatMiniprogram.Input) {
    this.setData({ nickname: e.detail.value })
  },

  async onCreate() {
    if (this.data.creating) return
    this.setData({ creating: true })
    try {
      const res = await createFamily(this.data.nickname)
      // 升级用户：把旧本地历史数据一次性迁到云端（失败不阻塞进入）
      wx.showLoading({ title: '迁移数据中' })
      try {
        await migrateLocalToCloud()
      } catch (e) {
        console.error('migrate failed', e)
      }
      wx.hideLoading()
      this.setData({ inviteCode: res.inviteCode })
    } catch (e) {
      wx.showToast({ title: (e as Error).message, icon: 'none' })
    } finally {
      this.setData({ creating: false })
    }
  },

  onInput(e: WechatMiniprogram.Input) {
    this.setData({ codeInput: e.detail.value.toUpperCase() })
  },

  onCopy() {
    wx.setClipboardData({ data: this.data.inviteCode })
  },

  async onJoin() {
    if (this.data.joining) return
    this.setData({ joining: true })
    try {
      const code = this.data.codeInput.trim().toUpperCase()
      await requestJoin(code, this.data.nickname)
      // 提交成功 → 进入「等待审核」页，不再直接入会
      wx.reLaunch({ url: `/pages/join/join?mode=pending` })
    } catch (e) {
      wx.showToast({ title: (e as Error).message, icon: 'none' })
    } finally {
      this.setData({ joining: false })
    }
  },

  async onEnter() {
    await this.enter()
  },

  async enter() {
    await loadConfig()
    // 通知 app：config 已就绪，进入后各页可直接读数据
    getApp<IAppOption>().markReady()
    wx.reLaunch({ url: '/pages/index/index' })
  },
})
