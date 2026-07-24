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
  fetchPendingMembers,
  approveJoin,
  rejectJoin,
  isSpectator,
  getActiveFamilyId,
  getHomeState,
  getSpectating,
  setActiveFamily,
  loadConfig,
  loadFamily,
  stopSpectating,
  fetchSpectators,
  removeSpectator,
  FamilyMember,
  KID_EMOJIS,
  Role,
} from '../../utils/data'
import { isSoundEnabled, setSoundEnabled } from '../../utils/sfx'
import { isCheckinEnabled, setCheckinEnabled } from '../../utils/data'

// 把云端时间（Date / 字符串 / { $date }）格式化为可读文本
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

// 把选中的图片上传云存储，返回 cloud:// fileID。头像随家庭配置共享，
// 必须存云端——本地临时路径换设备/重启会失效。上传失败退回临时路径。
function uploadKidAvatar(tempFilePath: string): Promise<string> {
  return new Promise((resolve) => {
    if (!wx.cloud) {
      resolve(tempFilePath)
      return
    }
    const ext = (tempFilePath.match(/\.(\w+)$/) || [, 'jpg'])[1]
    const cloudPath = `kids/${Date.now()}-${Math.floor(Math.random() * 1e6)}.${ext}`
    wx.cloud.uploadFile({
      cloudPath,
      filePath: tempFilePath,
      success: (res) => resolve((res && res.fileID) || tempFilePath),
      fail: (err) => {
        console.error('kid avatar upload fail', err)
        wx.showToast({ title: '头像上传失败，暂用本地图', icon: 'none' })
        resolve(tempFilePath)
      },
    })
  })
}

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
    editAvatar: '', // 自定义图片头像（cloud fileID），非空时优先于 emoji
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
    // 待审核加入申请（仅管理员可见）
    pendingMembers: [] as Array<{ openid: string; nickname: string; timeText: string }>,
    // E1/E2 正在围观的家庭（仅本家庭管理员可见，非围观视图）
    spectators: [] as Array<{ openid: string; timeText: string }>,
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
    const home = getHomeState()
    const spectating = getSpectating()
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
      // 仅当存在多个可访问家庭（本家庭 + 围观家庭）时才显示切换入口
      canSwitchFamily: (home ? 1 : 0) + spectating.length > 1,
    })
    this.refreshMembers()
    // 管理员拉取待审核加入申请
    if (role === 'admin') {
      fetchPendingMembers()
        .then((list) =>
          this.setData({
            pendingMembers: list.map((m: any) => ({
              openid: m.openid,
              nickname: m.nickname,
              timeText: fmtTime(m.requestedAt),
            })),
          }),
        )
        .catch(() => this.setData({ pendingMembers: [] }))
    } else {
      this.setData({ pendingMembers: [] })
    }
    // E1 管理员拉取本家庭围观者（仅本家庭 admin，且非围观视图；
    // 围观视图下 role='spectator' 且云函数会按 spectated 家庭鉴权失败，故跳过）
    if (getRealRole() === 'admin' && !isSpectator()) {
      fetchSpectators()
        .then((list) =>
          this.setData({
            spectators: list.map((s: any) => ({
              openid: s.openid,
              timeText: fmtTime(s.since),
            })),
          }),
        )
        .catch(() => this.setData({ spectators: [] }))
    } else {
      this.setData({ spectators: [] })
    }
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
      wx.showToast({ title: (e as Error).message || '加载成员失败', icon: 'none' })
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

  // ---------- 小朋友：点选切换当前记分对象 ----------
  onUserSelect(event: any) {
    const userId = event.currentTarget.dataset.userid
    setCurrentUserId(userId)
    this.loadUsers()
  },

  // ---------- 编辑弹层：打开 / 名字 / emoji / 图片 / 关闭（实时保存）----------
  onEditKid(event: any) {
    const userId = event.currentTarget.dataset.userid
    const user = getUser(userId)
    if (!user) return
    this.setData({
      editingId: userId,
      editName: user.name || '',
      editEmoji: user.emoji || KID_EMOJIS[0],
      editAvatar: user.avatar || '',
    })
  },

  onEditNameInput(event: any) {
    const name = event.detail.value
    this.setData({ editName: name })
    updateUser(this.data.editingId, { name })
    this.loadUsers()
  },

  // 选 emoji：清掉自定义图片，回退用 emoji
  onEditEmoji(event: any) {
    const emoji = event.currentTarget.dataset.emoji
    this.setData({ editEmoji: emoji, editAvatar: '' })
    updateUser(this.data.editingId, { emoji, avatar: '' })
    this.loadUsers()
  },

  // 自定义图片头像：相册/相机选图 → 上传云存储 → 存入该小朋友 avatar
  onEditPickImage() {
    wx.chooseMedia({
      count: 1,
      mediaType: ['image'],
      sourceType: ['album', 'camera'],
      sizeType: ['compressed'],
      success: (res) => {
        const tempPath = res.tempFiles[0].tempFilePath
        wx.showLoading({ title: '上传中', mask: true })
        uploadKidAvatar(tempPath).then((avatar) => {
          wx.hideLoading()
          this.setData({ editAvatar: avatar })
          updateUser(this.data.editingId, { avatar })
          this.loadUsers()
        })
      },
    })
  },

  // 移除自定义图片，恢复为 emoji 头像
  onEditClearImage() {
    this.setData({ editAvatar: '' })
    updateUser(this.data.editingId, { avatar: '' })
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
    this.setData({ editingId: id, editName: '新朋友', editEmoji: KID_EMOJIS[0], editAvatar: '' })
  },

  // ---------- 微信邀请（修改点 3/4）----------
  onShareAppMessage() {
    const code = this.data.inviteCode
    return {
      title: '来加入我们家的积分表，一起给小朋友记积分吧！',
      path: `/pages/landing/landing?inviteCode=${code}`,
    }
  },

  copyInvite() {
    const code = this.data.inviteCode
    if (!code) return
    wx.setClipboardData({ data: code })
  },

  goRewards() {
    wx.navigateTo({ url: '/pages/wallet/wallet' })
  },

  goRecipe() {
    wx.navigateTo({ url: '/pages/recipe/recipe' })
  },

  // 管理员通过加入申请：转为正式成员
  async onApproveJoin(event: any) {
    const openid = event.currentTarget.dataset.openid
    try {
      await approveJoin(openid)
      wx.showToast({ title: '已通过', icon: 'success' })
      this.loadUsers()
    } catch (e) {
      wx.showToast({ title: (e as Error).message || '操作失败', icon: 'none' })
    }
  },

  // 管理员拒绝加入申请：移除待审核记录
  async onRejectJoin(event: any) {
    const openid = event.currentTarget.dataset.openid
    try {
      await rejectJoin(openid)
      wx.showToast({ title: '已拒绝', icon: 'none' })
      this.loadUsers()
    } catch (e) {
      wx.showToast({ title: (e as Error).message || '操作失败', icon: 'none' })
    }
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
      wx.showToast({ title: (e as Error).message || '保存失败', icon: 'none' })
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
          wx.showToast({ title: (err as Error).message || '移除失败', icon: 'none' })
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
          wx.showToast({ title: (err as Error).message || '转让失败', icon: 'none' })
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
          .catch((e: Error) => {
            wx.hideLoading()
            wx.showToast({ title: e.message || '退出失败', icon: 'none' })
          })
      },
    })
  },

  // D2 打开家庭切换器
  openSwitcher() {
    const c = this.selectComponent('#switcher')
    if (c) (c as any).open()
  },

  // D5/D9 退出围观（入口保留；stopSpectating 依赖阶段 A26 部署后生效）
  onExitSpectate() {
    const familyId = getActiveFamilyId()
    wx.showModal({
      title: '退出围观',
      content: '确定退出当前围观的家庭吗？',
      confirmText: '退出',
      confirmColor: '#e64340',
      success: async (res) => {
        if (!res.confirm) return
        wx.showLoading({ title: '退出中', mask: true })
        try {
          await stopSpectating(familyId)
          await loadFamily()
          const home = getHomeState()
          const remaining = getSpectating()
          if (home || remaining.length) {
            const next = home ? home.familyId : remaining[0].familyId
            setActiveFamily(next)
            await loadConfig(next)
            wx.hideLoading()
            wx.reLaunch({ url: '/pages/index/index' })
          } else {
            wx.hideLoading()
            wx.reLaunch({ url: '/pages/family/family' })
          }
        } catch (e: any) {
          wx.hideLoading()
          wx.showToast({ title: (e && e.message) || '退出失败', icon: 'none' })
        }
      },
    })
  },

  // E3 管理员移除本家庭围观者（二次确认）
  async onRemoveSpectator(event: any) {
    const openid = event.currentTarget.dataset.openid as string
    wx.showModal({
      title: '移除围观者',
      content: `确定移除「游客${openid.slice(-4)}」的围观权限吗？移除后其将无法查看本家庭数据。`,
      confirmText: '移除',
      confirmColor: '#e64340',
      success: async (res) => {
        if (!res.confirm) return
        wx.showLoading({ title: '移除中', mask: true })
        try {
          await removeSpectator(openid)
          const list = await fetchSpectators()
          wx.hideLoading()
          wx.showToast({ title: '已移除', icon: 'success' })
          this.setData({
            spectators: list.map((s: any) => ({ openid: s.openid, timeText: fmtTime(s.since) })),
          })
        } catch (err: any) {
          wx.hideLoading()
          wx.showToast({ title: (err && err.message) || '移除失败', icon: 'none' })
        }
      },
    })
  },

  // E4 围观视图「申请加入」入口：复用 join 页完成昵称填写 + requestJoin + 等待审核
  onApplyJoin() {
    const code = getInviteCode()
    if (!code) {
      wx.showToast({ title: '缺少邀请码', icon: 'none' })
      return
    }
    wx.navigateTo({ url: `/pages/join/join?mode=request&inviteCode=${code}` })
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
