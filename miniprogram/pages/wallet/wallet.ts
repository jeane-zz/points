import {
  getCurrentUserId,
  getFamilyId,
  getActiveFamilyId,
  isConfigReady,
  isRewardsEnabled,
  setRewardsEnabled,
  getRole,
  isSpectator,
  getRewards,
  addReward,
  removeReward,
  fetchRecalcScores,
  fetchRedemptions,
  fetchRecords,
  computeStats,
  redeemReward,
  revokeRedemption,
  formatDate,
  REWARD_CATEGORIES,
  RewardCategory,
  Reward,
  Redemption,
} from '../../utils/data'
import { playEncouragement } from '../../utils/sfx'

interface ShelfReward extends Reward {
  categoryLabel: string
  affordable: boolean
}

interface RedemptionRow extends Redemption {
  categoryLabel: string
}

const CATEGORY_LABEL: Record<string, string> = REWARD_CATEGORIES.reduce(
  (m, c) => { m[c.key] = `${c.icon} ${c.label}`; return m },
  {} as Record<string, string>,
)

Page({
  data: {
    enabled: false,
    isAdmin: false,
    balance: 0,
    earned: 0,
    spent: 0,
    monthly: 0,
    shelf: [] as ShelfReward[],
    history: [] as RedemptionRow[],
    isSpectator: false, // D11 围观只读
    // 新增奖励表单
    categories: REWARD_CATEGORIES,
    newName: '',
    newCost: '',
    catIndex: 0,
  },

  onShow() {
    this.load()
  },

  async load(silent = false) {
    await getApp<IAppOption>().ready
    if (!getFamilyId() || !isConfigReady()) return
    const enabled = isRewardsEnabled()
    const isAdmin = getRole() === 'admin'
    const userId = getCurrentUserId()
    this.setData({ enabled, isAdmin, isSpectator: isSpectator() })

    // 始终加载奖励货架（不依赖钱包接口）
    this.buildShelf(this.data.balance)

    if (!enabled) return

    if (!silent) wx.showLoading({ title: '加载中' })
    try {
      const today = formatDate(new Date())
      // 统计区间：本月1号与本周周一取较早者，保证覆盖统计窗口
      const now = new Date()
      const monthStart = `${now.getFullYear()}-${(now.getMonth() + 1).toString().padStart(2, '0')}-01`
      const weekStart = (() => {
        const d = new Date(now)
        const day = d.getDay() || 7
        d.setDate(d.getDate() - day + 1)
        return formatDate(d)
      })()
      const fetchStart = weekStart < monthStart ? weekStart : monthStart

      // 三条并行：从源数据重算余额（与 stats 同源）、兑换历史、打卡记录统计
      const [wallet, history, statsRecords] = await Promise.all([
        fetchRecalcScores(userId, getActiveFamilyId()),
        fetchRedemptions(userId),
        fetchRecords(userId, fetchStart, today),
      ])

      console.log('wallet', userId, wallet, history, statsRecords)
      const stats = computeStats(statsRecords, userId, today)
      // 云函数可能返回裸数组、{ data: [...] } 或 { list: [...] }，统一规整为数组
      const historyArr: Redemption[] = Array.isArray(history)
        ? history
        : (history && Array.isArray((history as any).data)
          ? (history as any).data
          : (history && Array.isArray((history as any).list) ? (history as any).list : []))
      // 使用和首页 stats 相同的月度数据，保持一致性
      this.setData({
        balance: wallet.balance,
        earned: wallet.earned,
        spent: wallet.spent,
        monthly: stats.monthly,
        history: historyArr.map((r) => ({ ...r, categoryLabel: CATEGORY_LABEL[r.category] || '' })),
      })
      this.buildShelf(wallet.balance)
    } catch (e: any) {
      console.error('wallet load error', e)
      // 接口失败时保留已有余额，避免把真实错误掩盖成 0
      wx.showToast({ title: '余额加载失败', icon: 'none' })
      this.buildShelf(this.data.balance)
    } finally {
      if (!silent) wx.hideLoading()
    }
  },

  // 用内存中的奖励构建货架（不依赖钱包接口）
  buildShelf(balance: number) {
    const shelf: ShelfReward[] = getRewards().map((r) => ({
      ...r,
      categoryLabel: CATEGORY_LABEL[r.category] || '',
      affordable: balance >= r.cost,
    }))
    this.setData({ shelf })
  },

  // 用最新余额刷新货架的可兑换态
  applyWallet(wallet: { balance: number; earned: number; spent: number; monthly: number }) {
    this.setData({ balance: wallet.balance, earned: wallet.earned, spent: wallet.spent, monthly: wallet.monthly })
    this.buildShelf(wallet.balance)
  },

  // ---------- 管理员：奖励管理 ----------
  onToggleEnabled(event: any) {
    if (!this.data.isAdmin) return
    setRewardsEnabled(event.detail.value)
    this.setData({ enabled: event.detail.value })
    if (event.detail.value) {
      this.buildShelf(this.data.balance)
    }
  },

  onName(event: any) {
    this.setData({ newName: event.detail.value })
  },

  onCost(event: any) {
    this.setData({ newCost: event.detail.value })
  },

  onCat(event: any) {
    this.setData({ catIndex: Number(event.detail.value) })
  },

  addReward() {
    const name = this.data.newName.trim()
    const cost = Math.floor(Number(this.data.newCost))
    if (!name) {
      wx.showToast({ title: '请输入奖励名称', icon: 'none' })
      return
    }
    if (!cost || cost <= 0) {
      wx.showToast({ title: '请输入正确的积分', icon: 'none' })
      return
    }
    const category = this.data.categories[this.data.catIndex].key as RewardCategory
    const icon = this.data.categories[this.data.catIndex].icon
    addReward(name, cost, category, icon)
    this.setData({ newName: '', newCost: '' })
    this.buildShelf(this.data.balance)
    wx.showToast({ title: '添加成功', icon: 'success' })
  },

  removeReward(event: any) {
    const id = event.currentTarget.dataset.id
    wx.showModal({
      title: '删除奖励',
      content: '确定删除该奖励吗？',
      success: (res) => {
        if (res.confirm) {
          removeReward(id)
          this.buildShelf(this.data.balance)
        }
      },
    })
  },

  // ---------- 兑换 ----------
  onRedeem(event: any) {
    if (this.data.isSpectator) {
      wx.showToast({ title: '围观中仅可查看', icon: 'none' })
      return
    }
    if (!this.data.isAdmin) {
      wx.showToast({ title: '仅管理员可兑换', icon: 'none' })
      return
    }
    const reward = this.data.shelf.find((r) => r.id === event.currentTarget.dataset.id)
    if (!reward) return
    if (!reward.affordable) {
      wx.showToast({ title: `还差 ${reward.cost - this.data.balance} 分`, icon: 'none' })
      return
    }
    wx.showModal({
      title: '确认兑换',
      content: `用 ${reward.cost} 分兑换「${reward.name}」？`,
      success: (res) => {
        if (res.confirm) this.doRedeem(reward)
      },
    })
  },

  async doRedeem(reward: ShelfReward) {
    const userId = getCurrentUserId()
    wx.showLoading({ title: '兑换中' })
    try {
      const wallet = await redeemReward(userId, reward)
      this.applyWallet(wallet)
      wx.hideLoading()
      wx.showToast({ title: '兑换成功', icon: 'success' })
      playEncouragement(0)
      wx.vibrateShort({ type: 'light' })
      this.load(true) // 静默刷新兑换历史
    } catch (e: any) {
      wx.hideLoading()
      wx.showToast({ title: (e && e.message) || '兑换失败', icon: 'none' })
    }
  },

  onRevoke(event: any) {
    const id = event.currentTarget.dataset.id
    wx.showModal({
      title: '撤销兑换',
      content: '撤销后积分退回，确定吗？',
      success: (res) => {
        if (res.confirm) this.doRevoke(id)
      },
    })
  },

  async doRevoke(redemptionId: string) {
    const userId = getCurrentUserId()
    wx.showLoading({ title: '处理中' })
    try {
      const wallet = await revokeRedemption(userId, redemptionId)
      this.applyWallet(wallet)
      wx.hideLoading()
      this.load(true)
    } catch (e: any) {
      wx.hideLoading()
      wx.showToast({ title: (e && e.message) || '撤销失败', icon: 'none' })
    }
  },
})
