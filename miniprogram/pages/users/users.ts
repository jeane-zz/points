import {
  getUsers,
  getUser,
  getCurrentUserId,
  setCurrentUserId,
  addUser,
  updateUser,
  deleteUser,
  getRole,
  getRealRole,
  getRoleOverride,
  setRoleOverride,
  leaveFamily,
  resetFamilyState,
  getInviteCode,
  getFamilyId,
  hasMealTasks,
  setFamilyState,
  getReminderSetting,
  setReminderSetting,
  isRewardsEnabled,
  fetchMembers,
  updateMyNickname,
  removeMember,
  transferAdmin,
  isSpectator,
  FamilyMember,
  KID_EMOJIS,
  Role,
} from '../../utils/data'
import { isSoundEnabled, setSoundEnabled } from '../../utils/sfx'
import { isCheckinEnabled, setCheckinEnabled } from '../../utils/data'
import { reportError } from '../../utils/error'

Page({
  data: {
    kidEmojis: KID_EMOJIS,
    users: [] as any[],
    currentUserId: '',
    canDelete: false, // 至少保留一个小朋友，仅当多于 1 个时可删
    // 编辑弹层：editingId 非空即打开，编辑的是该 id 对应的小朋友（与「当前」无关）
    editingId: '',
    editName: '',
    editEmoji: '',
    isAdmin: false,
    roleLabel: '',
    canSwitch: false, // 仅真实管理员显示「身份切换」入口；普通用户只展示身份
    viewAs: 'admin' as Role | 'spectator', // 当前生效身份（被预览覆盖时为覆盖值）
    isPreview: false, // 是否处于「预览普通用户视角」（与真实身份不同）
    inviteCode: '',
    reminderEnabled: true,
    reminderTime: '20:30',
    soundEnabled: true,
    rewardsEnabled: false,
    checkinEnabled: true, // 首页是否展示「个人打卡」入口
    showRecipe: false, // 是否展示「食谱」模块（含三餐打卡项时才展示）
    isSpectator: false, // D9 当前是否为围观只读视图
    fabOn: !wx.getStorageSync('guide_fab_closed'), // 使用帮助小球是否显示（可被用户关闭）
    // 家庭成员（内联展示，不跳转子页）
    members: [] as Array<FamilyMember & { displayName: string }>,
    editing: false,
    nicknameDraft: '',
    canSwitchFamily: false, // D2 仅当存在多个可访问家庭时才显示「切换家庭」
  },

  onShow() {
    this.loadUsers()
  },

  loadUsers() {
    const reminder = getReminderSetting()
    const currentUserId = getCurrentUserId()
    const realRole = getRealRole()
    const role = getRole()
    const override = getRoleOverride()
    const users = getUsers()
    this.setData({
      users,
      currentUserId,
      canDelete: users.length > 1,
      isAdmin: role === 'admin',
      isSpectator: isSpectator(),
      fabOn: !wx.getStorageSync('guide_fab_closed'), // 使用帮助小球显隐（与全局小球同步）
      roleLabel: role === 'admin' ? '管理员' : '普通用户',
      // 仅真实管理员可切身份；普通用户只展示身份，无入口
      canSwitch: realRole === 'admin',
      viewAs: role,
      isPreview: override !== null && override !== realRole,
      inviteCode: getInviteCode(),
      reminderEnabled: reminder.enabled,
      reminderTime: reminder.time,
      soundEnabled: isSoundEnabled(),
      rewardsEnabled: isRewardsEnabled(),
      checkinEnabled: isCheckinEnabled(),
      showRecipe: hasMealTasks(currentUserId),
      // 围观已关闭，仅单家庭视图
      canSwitchFamily: false,
    })
    this.refreshMembers()
  },

  // openid 兜底展示：未设置昵称时用「成员」+ openid 后 4 位
  displayNameOf(m: FamilyMember): string {
    const name = (m.nickname || '').trim()
    return name ? name : `成员${m.openid.slice(-4)}`
  },

  // 拉取家庭成员名单（内联展示）
  async refreshMembers() {
    try {
      const list = await fetchMembers()
      const members = list.map((m) => ({ ...m, displayName: this.displayNameOf(m) }))
      this.setData({ members, isAdmin: getRole() === 'admin' })
    } catch (e) {
      reportError(e)
    }
  },

  // 身份切换（仅真实管理员可用）：选真实身份则清除覆盖，否则写入覆盖值。
  // 覆盖只改本地生效身份，不动云端真实管理员身份。其他页面 onShow 自动读新角色。
  onSwitchRole(event: any) {
    const target = event.currentTarget.dataset.role as Role
    const realRole = getRealRole()
    setRoleOverride(target === realRole ? null : target)
    this.loadUsers()
  },

  // ---------- 小朋友：点选切换当前记分对象；仅有一个小朋友时点击卡片即编辑 ----------
  onUserSelect(event: any) {
    const userId = event.currentTarget.dataset.userid
    if (this.data.users.length === 1 && !this.data.isSpectator) {
      this.onEditKid(event)
      return
    }
    setCurrentUserId(userId)
    this.loadUsers()
  },

  // ---------- 编辑弹层：打开 / 名字 / emoji / 关闭（实时保存）----------
  onEditKid(event: any) {
    const userId = event.currentTarget.dataset.userid
    const user = getUser(userId)
    if (!user) return
    this.setData({
      editingId: userId,
      editName: user.name || '',
      editEmoji: user.emoji || KID_EMOJIS[0],
    })
  },

  onEditNameInput(event: any) {
    const name = event.detail.value
    this.setData({ editName: name })
    updateUser(this.data.editingId, { name })
    this.loadUsers()
  },

  // 选 emoji：同时清空历史 avatar 字段，统一回退为 emoji
  onEditEmoji(event: any) {
    const emoji = event.currentTarget.dataset.emoji
    this.setData({ editEmoji: emoji })
    updateUser(this.data.editingId, { emoji, avatar: '' })
    this.loadUsers()
  },

  closeEdit() {
    this.setData({ editingId: '' })
  },

  noop() {},

  // ---------- 删除小朋友 ----------
  removeUser(event: any) {
    if (!this.data.canDelete) {
      wx.showToast({ title: '至少保留一个小朋友', icon: 'none' })
      return
    }
    const userId = event.currentTarget.dataset.userid
    wx.showModal({
      title: '删除小朋友',
      content: '删除后该小朋友的积分记录将无法在列表中查看，确定吗？',
      success: (res) => {
        if (res.confirm) {
          deleteUser(userId)
          this.loadUsers()
        }
      },
    })
  },

  // ---------- 新增小朋友：建档后直接打开编辑弹层改名/换头像 ----------
  onAddKid() {
    const id = addUser('新朋友', KID_EMOJIS[0])
    setCurrentUserId(id)
    this.loadUsers()
    this.setData({ editingId: id, editName: '新朋友', editEmoji: KID_EMOJIS[0] })
  },

  // ---------- 家庭口令复制 ----------
  copyInvite() {
    const code = this.data.inviteCode
    if (!code) return
    wx.setClipboardData({
      data: code,
      success: () => wx.showToast({ title: '邀请码已复制', icon: 'success' }),
    })
  },

  goRewards() {
    wx.navigateTo({ url: '/pages/wallet/wallet' })
  },

  goRecipe() {
    wx.navigateTo({ url: '/pages/recipe/recipe' })
  },

  // ---------- 家庭成员管理（内联） ----------

  onEditNickname() {
    const me = this.data.members.find((m) => m.isMe)
    this.setData({ editing: true, nicknameDraft: me ? me.nickname : '' })
  },

  onNicknameDraftInput(e: any) {
    this.setData({ nicknameDraft: e.detail.value })
  },

  async onSaveNickname() {
    try {
      await updateMyNickname(this.data.nicknameDraft)
      this.setData({ editing: false })
      wx.showToast({ title: '已保存', icon: 'success' })
      await this.refreshMembers()
    } catch (e) {
      reportError(e)
    }
  },

  onCancelEdit() {
    this.setData({ editing: false, nicknameDraft: '' })
  },

  onRemove(e: any) {
    const openid = e.currentTarget.dataset.openid as string
    const name = e.currentTarget.dataset.name as string
    wx.showModal({
      title: '移除成员',
      content: `确定将「${name}」移出家庭吗？其积分数据不受影响，可重新用邀请码加入。`,
      confirmText: '移除',
      confirmColor: '#e64340',
      success: async (res) => {
        if (!res.confirm) return
        wx.showLoading({ title: '移除中', mask: true })
        try {
          await removeMember(openid)
          wx.hideLoading()
          wx.showToast({ title: '已移除', icon: 'success' })
          await this.refreshMembers()
        } catch (err) {
          wx.hideLoading()
          reportError(err)
        }
      },
    })
  },

  onTransfer(e: any) {
    const openid = e.currentTarget.dataset.openid as string
    const name = e.currentTarget.dataset.name as string
    wx.showModal({
      title: '转让管理员',
      content: `确定将管理员身份转让给「${name}」吗？转让后你将变为普通成员。`,
      confirmText: '转让',
      success: async (res) => {
        if (!res.confirm) return
        wx.showLoading({ title: '转让中', mask: true })
        try {
          await transferAdmin(openid)
          // 本地身份即时降级
          setFamilyState({ familyId: getFamilyId(), role: 'user', inviteCode: getInviteCode() })
          setRoleOverride(null)
          wx.hideLoading()
          wx.showToast({ title: '已转让', icon: 'success' })
          this.loadUsers()
          await this.refreshMembers()
        } catch (err) {
          wx.hideLoading()
          reportError(err)
        }
      },
    })
  },

  // ---------- 积分提醒（需求 5，本地占位）----------
  onReminderToggle(event: any) {
    const enabled = event.detail.value
    setReminderSetting({ enabled, time: this.data.reminderTime })
    this.setData({ reminderEnabled: enabled })
  },

  onReminderTimeChange(event: any) {
    const time = event.detail.value
    setReminderSetting({ enabled: this.data.reminderEnabled, time })
    this.setData({ reminderTime: time })
  },

  // 打卡音效开关（本地偏好，每台设备独立）
  onSoundToggle(event: any) {
    const enabled = event.detail.value
    setSoundEnabled(enabled)
    this.setData({ soundEnabled: enabled })
  },

  // 首页个人打卡入口开关（本地偏好，每台设备独立）
  onCheckinToggle(event: any) {
    const enabled = event.detail.value
    setCheckinEnabled(enabled)
    this.setData({ checkinEnabled: enabled })
  },

  // 退出当前家庭：二次确认 → 删云端成员记录 → 清本地态 → 回家庭页
  onLeaveFamily() {
    wx.showModal({
      title: '退出当前家庭',
      content: '退出后你将无法访问本家庭的积分数据，需用邀请码重新加入。确定退出吗？',
      confirmText: '退出',
      confirmColor: '#e64340',
      success: (res) => {
        if (!res.confirm) return
        wx.showLoading({ title: '退出中', mask: true })
        leaveFamily()
          .then(() => {
            resetFamilyState()
            wx.reLaunch({ url: '/pages/family/family' })
          })
          .catch((e) => {
            wx.hideLoading()
            reportError(e)
          })
      },
    })
  },

  // D2 打开家庭切换器
  openSwitcher() {
    const c = this.selectComponent('#switcher')
    if (c) (c as any).open()
  },

  // 系统引导：打开使用帮助页
  onOpenGuide() {
    wx.navigateTo({ url: '/pages/guide/guide' })
  },

  // 系统引导：切换右上角使用帮助小球显隐（持久化）
  onToggleFab(e: any) {
    const on = !!e.detail.value
    if (on) wx.removeStorageSync('guide_fab_closed')
    else wx.setStorageSync('guide_fab_closed', '1')
    this.setData({ fabOn: on })
  },
})
