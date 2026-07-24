import {
  requestJoin,
  getMyJoinRequest,
  loadFamily,
  loadConfig,
} from '../../utils/data'

// 把云端时间（可能是 Date / 字符串 / { $date }）格式化为可读文本
function fmtTime(v: any): string {
  if (!v) return ''
  let d: Date | null = null
  if (v instanceof Date) d = v
  else if (typeof v === 'string') d = new Date(v)
  else if (typeof v === 'number') d = new Date(v)
  else if (v && v.$date) d = new Date(v.$date)
  if (!d || isNaN(d.getTime())) return ''
  const p = (n: number) => (n < 10 ? `0${n}` : `${n}`)
  return `${d.getMonth() + 1}月${d.getDate()}日 ${p(d.getHours())}:${p(d.getMinutes())}`
}

type Mode = 'request' | 'pending' | 'rejected' | 'none'

Page({
  data: {
    mode: 'request' as Mode,
    inviteCode: '',
    nickname: '',
    requesting: false,
    submitted: false, // 是否曾成功提交过申请（用于判断是否被拒）
    pendingNickname: '',
    requestedAtText: '',
  },

  onLoad(options: any) {
    const mode = (options && options.mode) || 'request'
    const inviteCode = ((options && options.inviteCode) || this.data.inviteCode || '').toUpperCase()
    this.setData({ mode, inviteCode, submitted: mode === 'pending' })
    this.refresh()
  },

  onShow() {
    // 以云为唯一真相源：管理员通过/拒绝后，返回前台即刷新状态
    this.refresh()
  },

  onNicknameInput(e: WechatMiniprogram.Input) {
    this.setData({ nickname: e.detail.value })
  },

  async refresh() {
    try {
      const req = await getMyJoinRequest()
      if (req) {
        this.setData({
          mode: 'pending',
          pendingNickname: req.nickname || '',
          requestedAtText: fmtTime(req.requestedAt),
        })
        return
      }
      // 无待审核：是否已通过（成为正式成员）→ 进入首页
      const ctx = await loadFamily()
      if (ctx) {
        await loadConfig()
        getApp<IAppOption>().markReady()
        wx.reLaunch({ url: '/pages/index/index' })
        return
      }
      // 无成员且无待审核：曾被拒 → 展示「未通过」；否则按是否有邀请码展示申请表单/提示
      this.setData({
        mode: this.data.submitted ? 'rejected' : this.data.inviteCode ? 'request' : 'none',
      })
    } catch (e) {
      wx.showToast({ title: '加载失败，请重试', icon: 'none' })
    }
  },

  async onSubmit() {
    const name = (this.data.nickname || '').trim()
    if (!name) {
      wx.showToast({ title: '请填写昵称', icon: 'none' })
      return
    }
    if (!this.data.inviteCode) {
      wx.showToast({ title: '缺少邀请码', icon: 'none' })
      return
    }
    if (this.data.requesting) return
    this.setData({ requesting: true })
    try {
      await requestJoin(this.data.inviteCode, name)
      this.setData({ submitted: true })
      await this.refresh()
    } catch (e) {
      wx.showToast({ title: (e as Error).message || '提交失败', icon: 'none' })
    } finally {
      this.setData({ requesting: false })
    }
  },

  onRefresh() {
    this.refresh()
  },

  onRetry() {
    this.setData({ mode: this.data.inviteCode ? 'request' : 'none', submitted: false, nickname: '' })
  },

  onBackHome() {
    wx.reLaunch({ url: '/pages/family/family' })
  },
})
