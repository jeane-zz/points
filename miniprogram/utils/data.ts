import { callDb } from './cloud'
import { reportError } from './error'

export type TaskType = 'fixed' | 'custom' | 'bonus' | 'penalty'

export interface Task {
  id: string
  name: string
  type: TaskType
  enabled: boolean
  icon?: string
  // 软删除标记：删除加分/减分项后保留配置对象，便于历史记录按 id 还原名称
  deleted?: boolean
  // 分值：正向类型（fixed/bonus/custom）默认 1，区间 [1,5]；减分类型（penalty）默认 -1，区间 [-5,-1]。
  // 缺失时按类型由 defaultPoints() 回退，历史/旧数据兼容用。
  points?: number
}

// 分值区间与默认值（R1/R2）：正向 1~5，减分 -5~-1
export const POSITIVE_RANGE = { min: 1, max: 5 } // fixed/bonus/custom
export const PENALTY_RANGE = { min: -5, max: -1 } // penalty
export const DEFAULT_POINTS: Record<TaskType, number> = {
  fixed: 1,
  bonus: 1,
  custom: 1,
  penalty: -1,
}

export function defaultPoints(type: TaskType): number {
  return DEFAULT_POINTS[type]
}

export function inRange(type: TaskType, v: number): boolean {
  const r = type === 'penalty' ? PENALTY_RANGE : POSITIVE_RANGE
  return Number.isInteger(v) && v >= r.min && v <= r.max
}

// 按类型区间强制整数边界；越界抛错（不使用 any，由调用方 try/catch 提示用户）
export function clampPoints(type: TaskType, v: number): number {
  const n = Math.round(v)
  if (!inRange(type, n)) {
    const r = type === 'penalty' ? PENALTY_RANGE : POSITIVE_RANGE
    throw new RangeError(`分值须为 ${r.min}~${r.max} 的整数，收到 ${v}`)
  }
  return n
}

export interface MealStatus {
  breakfast?: string
  lunch?: string
  dinner?: string
}

export interface DailyRecord {
  userId: string
  date: string
  completedTaskIds: string[]
  mealStatus: MealStatus
  // 历史快照（R4/R5）：打卡时记录已完成任务的元数据，确保改名/删建后历史仍可还原名称/图标/分值。
  completedTaskSnapshots?: TaskSnapshot[]
}

// 单项任务的打卡快照（R4）：仅保留历史展示与计分所需字段，与配置解耦。
export interface TaskSnapshot {
  id: string
  name: string
  icon?: string
  type: TaskType
  points?: number // 打卡时刻的分值（已含正负号）；缺失时回退 defaultPoints(type)
}

export interface WeeklyMenu {
  userId: string
  weekStart: string
  days: Record<string, MealStatus>
  imagePath?: string
  sourceText?: string // 手动录入/识别的原始文本，便于下次打开继续编辑
}

// 小朋友档案：被记分对象，非微信用户。只有名字 + emoji/头像。
// role 仅历史数据可能带（旧「管理员」档案），新档案不再使用。
export interface User {
  id: string
  name: string
  role?: 'admin' | 'user'
  emoji?: string // 可爱 emoji 头像（小朋友默认用这个）
  avatar?: string // 微信头像本地路径（可选，一般小朋友不用）
}

// 小朋友 emoji 头像预设（新增/编辑时可选）
export const KID_EMOJIS = ['👶', '👦', '👧', '🧒', '🐣', '🐰', '🐱', '🐶', '🦊', '🐻', '🐼', '🦁']

export interface HolidayRule {
  date: string
  label: string
}

export const MAX_CUSTOM_TASKS = 20

// 积分消费——奖励货架项（管理员自定义）
export type RewardCategory = 'cash' | 'thing' | 'fun'

export interface Reward {
  id: string
  name: string
  cost: number // 兑换所需积分
  category: RewardCategory
  icon?: string
}

// 兑换流水（一条 = 一次兑换）
export interface Redemption {
  id: string
  userId: string
  rewardId: string
  name: string
  cost: number
  category: RewardCategory
  date: string // YYYY-MM-DD
  createdAt: number // 时间戳，用于排序
}

// 奖励分类展示元信息
export const REWARD_CATEGORIES: { key: RewardCategory; label: string; icon: string }[] = [
  { key: 'cash', label: '换现金', icon: '💰' },
  { key: 'thing', label: '买东西', icon: '🎁' },
  { key: 'fun', label: '玩乐', icon: '🎡' },
]

// 消费预算计划：管理员把累计获得按百分比分配到三类，每类独立额度
export interface BudgetPlan {
  enabled: boolean
  allocations: Record<RewardCategory, number> // 百分比，三项之和应为 100
}

export const DEFAULT_BUDGET_PLAN: BudgetPlan = {
  enabled: false,
  allocations: { cash: 30, thing: 40, fun: 30 },
}

// 单个类别的预算快照（云端按 earned × 百分比 与该类已兑换算出）
export interface CategoryBudget {
  category: RewardCategory
  pct: number // 分配百分比
  allowance: number // 该类额度 = floor(earned × pct / 100)
  spent: number // 该类已兑换
  remaining: number // 该类剩余 = allowance − spent（不小于 0）
}

// 钱包余额：累计获得 − 累计已兑换
export interface WalletBalance {
  earned: number // 总积分数（所有记录净分之和，从 member.totalScore 缓存）
  spent: number // 已兑换积分数（从 member.spentScore 缓存）
  balance: number // 剩余积分数 = earned − spent
  monthly: number // 本月积分数（当月记录的净分之和，跨月自动重置）
  planEnabled?: boolean // 消费预算计划是否开启
  budgets?: CategoryBudget[] // 计划开启时的三类预算快照（关闭时为空数组）
}

export type Role = 'admin' | 'user'

export interface ReminderSetting {
  enabled: boolean
  time: string // HH:mm，默认 20:30
}

const DEFAULT_REMINDER: ReminderSetting = { enabled: true, time: '20:30' }

// 完成积分项目时的鼓励话术：简短、随机、中英文混合，共 20 种（需求 6）
export const ENCOURAGEMENTS: string[] = [
  '真棒！继续加油 🎉',
  '太厉害了，给你点赞 👍',
  '你做到了！',
  '了不起的小朋友！',
  '坚持就是胜利 💪',
  '今天又进步了一点点 ✨',
  '超级棒，继续保持！',
  '你是最闪亮的星 ⭐',
  'Great job! 🌟',
  'Well done!',
  "You're amazing!",
  'Keep it up! 🚀',
  'So proud of you!',
  'Awesome work! 🎈',
  'You nailed it!',
  'Fantastic! 🌈',
  '每一步都算数 👣',
  '今天的你很努力 ❤️',
  '继续闪闪发光吧 ✨',
  'High five! ✋',
]

export function getRandomEncouragement() {
  const index = Math.floor(Math.random() * ENCOURAGEMENTS.length)
  return ENCOURAGEMENTS[index]
}

// 同时返回索引与文字：索引用于播放对应的童声音频（encourage_<index>.mp3）
export function pickEncouragement(): { index: number; text: string } {
  const index = Math.floor(Math.random() * ENCOURAGEMENTS.length)
  return { index, text: ENCOURAGEMENTS[index] }
}

export const FIXED_TASKS: Task[] = [
  { id: 'wake', name: '按时起床', type: 'fixed', enabled: true, icon: '⏰' },
  { id: 'school', name: '按时上学', type: 'fixed', enabled: true, icon: '🎒' },
  { id: 'breakfast', name: '早饭', type: 'fixed', enabled: true, icon: '🥣' },
  { id: 'lunch', name: '午饭', type: 'fixed', enabled: true, icon: '🍚' },
  { id: 'dinner', name: '晚饭', type: 'fixed', enabled: true, icon: '🍜' },
  { id: 'study', name: '学习打卡', type: 'fixed', enabled: true, icon: '📖' },
  { id: 'exercise', name: '运动打卡', type: 'fixed', enabled: true, icon: '🏃' },
  { id: 'brush', name: '刷牙', type: 'fixed', enabled: true, icon: '🪥' },
  { id: 'sleep', name: '按时睡觉', type: 'fixed', enabled: true, icon: '🌙' },
]

// 加分项默认种子（首次使用时写入，之后可自由增删编辑）
const DEFAULT_BONUS_TASKS: Task[] = [
  { id: 'bonus_help', name: '主动帮忙做家务', type: 'bonus', enabled: true, icon: '🧹', points: 1 },
  { id: 'bonus_read', name: '额外阅读半小时', type: 'bonus', enabled: true, icon: '📚', points: 1 },
  { id: 'bonus_kind', name: '友爱分享有礼貌', type: 'bonus', enabled: true, icon: '🤝', points: 1 },
]

// 减分项默认种子（同加分项，完成即扣 1 分）
const DEFAULT_PENALTY_TASKS: Task[] = [
  { id: 'penalty_tantrum', name: '发脾气闹情绪', type: 'penalty', enabled: true, icon: '😠', points: -1 },
  { id: 'penalty_screen', name: '超时看电视/手机', type: 'penalty', enabled: true, icon: '📱', points: -1 },
]

// ---------- 家庭状态 + config 内存缓存 ----------
// 架构：config 类数据（users/tasks/holiday/reminder）在内存缓存，页面同步读取；
// 记录类（records/menus）按需异步走云函数。本地仅保留 currentUserId（当前选中小朋友）。

const CURRENT_USER_KEY = 'app_current_user'

// 多家庭状态（share-spectate 阶段 B）：一个本家庭（home，成员身份）+ 零到多个围观家庭（spectating）。
// active 为当前查看家庭；视图目标统一用 getActiveFamilyId()，所有家庭数据读写均透传该 familyId。
export interface HomeState {
  familyId: string
  role: Role
  inviteCode: string
  name?: string
}
export interface SpectatedFamily {
  familyId: string
  familyName: string
  inviteCode: string
  since?: any
}
export interface ActiveContext {
  familyId: string
  role: Role | 'spectator'
  isSpectator: boolean
  inviteCode: string
  familyName: string
}

// 兼容旧调用点：FamilyState 即 HomeState
export type FamilyState = HomeState

const ACTIVE_FAMILY_KEY = 'app_active_family'

let home: HomeState | null = null
let spectating: SpectatedFamily[] = []
let active: ActiveContext | null = null

// 默认 active 规则：本地记录 → home.familyId → spectating[0].familyId（B3）
function recomputeActive() {
  let target: string | null = null
  const stored = (wx.getStorageSync(ACTIVE_FAMILY_KEY) as string) || ''
  if (stored && ((home && home.familyId === stored) || spectating.some((s) => s.familyId === stored))) {
    target = stored
  }
  if (!target && home) target = home.familyId
  if (!target && spectating.length) target = spectating[0].familyId
  active = target ? buildActive(target) : null
}

function buildActive(familyId: string): ActiveContext | null {
  if (home && home.familyId === familyId) {
    return { familyId, role: home.role, isSpectator: false, inviteCode: home.inviteCode, familyName: home.name || '我的家庭' }
  }
  const s = spectating.find((x) => x.familyId === familyId)
  if (s) {
    return { familyId, role: 'spectator', isSpectator: true, inviteCode: s.inviteCode, familyName: s.familyName }
  }
  return null
}

export function getActiveFamilyId(): string {
  return active ? active.familyId : ''
}

export function isSpectator(): boolean {
  return active ? active.isSpectator : false
}

// 当前查看家庭的展示名（横幅用）；无 active 时回退 home 名或默认
export function getActiveFamilyName(): string {
  if (active) return active.familyName
  return (home && home.name) || '我的家庭'
}
export interface ConfigShape {
  users: User[]
  customTasks: Record<string, Task[]>
  bonusTasks: Record<string, Task[]>
  penaltyTasks: Record<string, Task[]>
  disabledFixedTasks: Record<string, string[]>
  fixedTaskOrder: Record<string, string[]> // 每个用户自定义的固定项目顺序（存 taskId 数组）
  // 固定项的家庭级分值覆盖（R2）：userId -> taskId -> points（1~5）；未覆盖回退默认 1
  fixedTaskPoints: Record<string, Record<string, number>>
  holidayRules: HolidayRule[]
  reminder: ReminderSetting
  rewards: Reward[] // 奖励货架（全家共用，管理员配置）
  rewardsEnabled: boolean // 是否开启积分兑换功能
  budgetPlan: BudgetPlan // 消费预算计划（按类别分配额度）
  version: number // 乐观锁版本号（R6）：每次 saveConfig 成功自增，并发合并依据
}

// 固定项目的默认展示顺序（未自定义排序时使用）
export const ADMIN_USER_ID = 'admin'

let configCache: ConfigShape | null = null
// 实时同步（R6b）：轻量事件总线，供页面订阅配置变更（如并发合并后重渲染）
let configWatcher: { close: () => Promise<void> } | null = null
const configChangeListeners = new Set<() => void>()

export function emitConfigChange() {
  configChangeListeners.forEach((cb) => cb())
}

export function onConfigChange(cb: () => void): () => void {
  configChangeListeners.add(cb)
  return () => {
    configChangeListeners.delete(cb)
  }
}

// B8 loadFamily：调 getMyFamily 写 home/spectating，计算 active，返回 active 上下文。
// 兼容阶段 A 部署前的单家庭响应格式（{ familyId, role, inviteCode }），部署后转多家庭格式。
export async function loadFamily(): Promise<ActiveContext | null> {
  const res = await callDb<any>('getMyFamily')
  home = null
  spectating = []
  if (res) {
    if (res.home !== undefined) {
      // 阶段 A19/A20 部署后的多家庭格式
      home = res.home
        ? { familyId: res.home.familyId, role: res.home.role, inviteCode: res.home.inviteCode || '', name: res.home.name || '' }
        : null
      spectating = (res.spectating || []).map((s: any) => ({
        familyId: s.familyId,
        familyName: s.familyName || '家庭',
        inviteCode: s.inviteCode || '',
        since: s.since,
      }))
    } else if (res.familyId) {
      // 阶段 A 部署前：单家庭格式兼容
      home = { familyId: res.familyId, role: res.role, inviteCode: res.inviteCode || '', name: '' }
    }
  }
  recomputeActive()
  return active
}

export function setFamilyState(state: HomeState) {
  home = state
  recomputeActive()
}

// 退出家庭后清掉本地全部家庭态（成员身份/配置缓存/身份预览/当前小朋友/当前活跃家庭），
// 回到家庭页重新创建或加入。云端成员记录由 leaveFamily 云函数删除。
export function resetFamilyState() {
  home = null
  spectating = []
  active = null
  unsubscribeConfig()
  configCache = null
  setRoleOverride(null)
  wx.removeStorageSync(ACTIVE_FAMILY_KEY)
  wx.removeStorageSync(CURRENT_USER_KEY)
}

// 退出当前家庭：仅删云端本人成员记录，不碰家庭配置（其他成员仍能继续用）
export async function leaveFamily(): Promise<void> {
  await callDb<{ left: boolean }>('leaveFamily')
}

// ---------- 分享落地 / 围观（share-spectate 阶段 B/C 客户端封装） ----------
// resolveInviteCode / spectateFamily / fetchSpectators / removeSpectator / stopSpectating 直接转发云函数；
// 这些云函数由阶段 A 部署后生效（A21/A24/A25/A26/A27）。阶段 B 已完成状态层与 familyId 透传，
// 待 A 部署后即可联调（F9–F14）。

// C2 落地页：解析邀请码 → { familyId, familyName }（B20 / A27）
export function resolveInviteCode(inviteCode: string): Promise<{ familyId: string; familyName: string }> {
  return callDb<{ familyId: string; familyName: string }>('resolveInviteCode', { inviteCode })
}

// C10 / B16 建立只读围观关系（A21）。成功后乐观写入本地 spectating，便于立即进入只读视图。
export async function spectateFamily(inviteCode: string): Promise<{ familyId: string; familyName: string }> {
  const res = await callDb<{ familyId: string; familyName: string }>('spectateFamily', { inviteCode })
  if (!spectating.some((s) => s.familyId === res.familyId)) {
    spectating.push({ familyId: res.familyId, familyName: res.familyName, inviteCode })
  }
  return res
}

// E2 / B17 管理员拉取本家庭围观者列表（A24，仅 admin）
// 透传 familyId（视图目标），与 B11–B15 其余封装保持一致；云端据 active 家庭裁决。
export function fetchSpectators(): Promise<Array<{ openid: string; since: any }>> {
  return callDb<Array<{ openid: string; since: any }>>('getSpectators', { familyId: getActiveFamilyId() })
}

// E3 / B18 管理员移除围观者（A25，仅 admin）
export function removeSpectator(openid: string): Promise<void> {
  return callDb('removeSpectator', { openid, familyId: getActiveFamilyId() }).then(() => undefined)
}

// D5 / B19 围观者主动退出围观（A26）
export function stopSpectating(familyId: string): Promise<void> {
  return callDb('stopSpectating', { familyId }).then(() => undefined)
}

// 当前真实家庭成员身份（home）；spectating 为只读围观列表（B6）
export function getHomeState(): FamilyState | null {
  return home
}

export function getSpectating(): SpectatedFamily[] {
  return spectating
}

// 创建家庭（复用 family 页逻辑）；成功后写入 home 并据默认规则重算 active。
// 调用方决定导航（C8/C9）。
export async function createFamily(nickname: string): Promise<{ familyId: string; inviteCode: string; role: 'admin' }> {
  const res = await callDb<{ familyId: string; inviteCode: string; role: 'admin' }>('createFamily', { nickname })
  setFamilyState({ familyId: res.familyId, role: res.role, inviteCode: res.inviteCode, name: '' })
  return res
}

// B7 进入围观/切换后的只读视图：设 active + 重载 config + 标记就绪 + 进入首页。
// 依赖阶段 A 部署（spectating 数据 + 云端按 familyId 返回配置）后真正可用。
export async function enterSpectatorView(familyId: string): Promise<void> {
  setActiveFamily(familyId)
  await loadConfig(familyId)
  getApp<IAppOption>().markReady()
  wx.reLaunch({ url: '/pages/index/index' })
}

// B7 切换当前查看家庭：持久化 app_active_family + 重算 active。
export function setActiveFamily(familyId: string): void {
  wx.setStorageSync(ACTIVE_FAMILY_KEY, familyId)
  recomputeActive()
}

// ---------- 家庭成员（查看与管理） ----------

export interface FamilyMember {
  openid: string
  nickname: string
  role: Role
  joinedAt?: any
  isMe: boolean
}

// 列出当前家庭全部成员（服务端按 OPENID 标记 isMe）
// B14 透传 familyId（服务端据 active 家庭做 resolveFamilyAccess 裁决）
export function fetchMembers(): Promise<FamilyMember[]> {
  return callDb<FamilyMember[]>('getMembers', { familyId: getActiveFamilyId() })
}

// 修改自己的昵称（1–20 字，服务端二次校验）
export function updateMyNickname(nickname: string): Promise<{ nickname: string }> {
  return callDb<{ nickname: string }>('updateMyNickname', { nickname })
}

// 管理员移除成员（传目标 openid）
export function removeMember(openid: string): Promise<void> {
  return callDb('removeMember', { openid }).then(() => undefined)
}

// 管理员转让管理员身份（传目标 openid）
export function transferAdmin(openid: string): Promise<void> {
  return callDb('transferAdmin', { openid }).then(() => undefined)
}

// ---------- 加入申请 / 待审核 ----------

export interface JoinRequest {
  familyId: string
  nickname: string
  requestedAt: any
  status: string
}

// 提交加入申请（仅写入待审核，不立即入会）
export function requestJoin(inviteCode: string, nickname: string): Promise<{ pending: boolean; familyId: string }> {
  return callDb<{ pending: boolean; familyId: string }>('requestJoin', { inviteCode, nickname })
}

// 申请方查询自己的待审核状态（无则 null）
export function getMyJoinRequest(): Promise<JoinRequest | null> {
  return callDb<JoinRequest | null>('getMyJoinRequest')
}

// 管理员拉取本家庭待审核列表
export function fetchPendingMembers(): Promise<FamilyMember[]> {
  return callDb<FamilyMember[]>('getPendingMembers')
}

// 管理员通过申请（传目标 openid）
export function approveJoin(openid: string): Promise<void> {
  return callDb('approveJoin', { openid }).then(() => undefined)
}

// 管理员拒绝申请（传目标 openid）
export function rejectJoin(openid: string): Promise<void> {
  return callDb('rejectJoin', { openid }).then(() => undefined)
}

export function getFamilyId(): string {
  return active ? active.familyId : (home ? home.familyId : '')
}

// 真实身份：由加入家庭的方式决定（创建者=管理员，加入者=普通用户），不可手动改。
export function getRealRole(): Role {
  return home ? home.role : 'user'
}

// 身份预览切换：仅真实管理员可临时切到「普通用户视角」体验受限界面。
// 不改动云端真实身份，仅本地持久化，重启仍生效。普通用户无入口（看不到切换）。
const ROLE_OVERRIDE_KEY = 'app_role_override'
let roleOverride: Role | null = null
let roleOverrideLoaded = false

export function getRoleOverride(): Role | null {
  if (!roleOverrideLoaded) {
    const stored = wx.getStorageSync(ROLE_OVERRIDE_KEY)
    roleOverride = stored === 'admin' || stored === 'user' ? stored : null
    roleOverrideLoaded = true
  }
  return roleOverride
}

export function setRoleOverride(role: Role | null) {
  roleOverride = role
  roleOverrideLoaded = true
  if (role) wx.setStorageSync(ROLE_OVERRIDE_KEY, role)
  else wx.removeStorageSync(ROLE_OVERRIDE_KEY)
}

// 有效身份：预览覆盖优先，否则取真实身份。所有 UI 权限门控（奖励设置/兑换/拖拽等）读这个。
// B4 视图角色：当前查看家庭为围观时返回 'spectator'，写门控自动失效；
// 否则返回真实身份（含角色预览覆盖）。所有既有 getRole()==='admin' 判断无需改动。
export function getRole(): Role | 'spectator' {
  if (active && active.isSpectator) return 'spectator'
  return getRoleOverride() || getRealRole()
}

export function getInviteCode(): string {
  return active ? active.inviteCode : (home ? home.inviteCode : '')
}

// 兼容旧调用点：角色改为读成员身份（不再手动切换）
export function getCurrentRole(): Role | 'spectator' {
  return getRole()
}

// B9 参数化目标家庭；缺省取当前 active。配置按家庭重载（B10），不长期多份缓存。
export async function loadConfig(familyId?: string): Promise<void> {
  const target = familyId || getActiveFamilyId()
  const remote = await callDb<ConfigShape | null>('getConfig', target ? { familyId: target } : {})
  configCache = remote ? normalizeConfig(remote) : blankConfig()
  emitConfigChange()
}

function blankConfig(): ConfigShape {
  return {
    users: [],
    customTasks: {},
    bonusTasks: {},
    penaltyTasks: {},
    disabledFixedTasks: {},
    fixedTaskOrder: {},
    fixedTaskPoints: {},
    holidayRules: [],
    reminder: DEFAULT_REMINDER,
    rewards: [],
    rewardsEnabled: false,
    budgetPlan: DEFAULT_BUDGET_PLAN,
    version: 0,
  }
}

// 云端文档可能缺字段（历史数据），补齐默认值避免读取时崩溃
function normalizeConfig(c: Partial<ConfigShape>): ConfigShape {
  const base = blankConfig()
  return {
    users: c.users || base.users,
    customTasks: c.customTasks || base.customTasks,
    bonusTasks: c.bonusTasks || base.bonusTasks,
    penaltyTasks: c.penaltyTasks || base.penaltyTasks,
    disabledFixedTasks: c.disabledFixedTasks || base.disabledFixedTasks,
    fixedTaskOrder: c.fixedTaskOrder || base.fixedTaskOrder,
    fixedTaskPoints: c.fixedTaskPoints || base.fixedTaskPoints,
    holidayRules: c.holidayRules || base.holidayRules,
    reminder: c.reminder || base.reminder,
    rewards: c.rewards || base.rewards,
    rewardsEnabled: c.rewardsEnabled || base.rewardsEnabled,
    budgetPlan: c.budgetPlan || base.budgetPlan,
    version: typeof c.version === 'number' ? c.version : 0,
  }
}

// 数组按 id 合并：同一 id 后者覆盖前者，保留顺序无关（R6）
function mergeById<T extends { id: string }>(base: T[], patch: T[]): T[] {
  const map = new Map<string, T>()
  base.forEach((item) => map.set(item.id, item))
  patch.forEach((item) => map.set(item.id, item))
  return Array.from(map.values())
}

// 任务映射（userId -> Task[]）按 userId 合并，每个用户列表内部按 id 合并（R6）
function mergeTasksMap(
  base: Record<string, Task[]>,
  patch: Record<string, Task[]>,
): Record<string, Task[]> {
  const merged: Record<string, Task[]> = {}
  const userIds = new Set([...Object.keys(base), ...Object.keys(patch)])
  userIds.forEach((userId) => {
    merged[userId] = mergeById(base[userId] || [], patch[userId] || [])
  })
  return merged
}

// 固定项家庭级分值覆盖（userId -> taskId -> points）按 userId 浅合并、taskId 浅合并（R6/R2）
function mergeFixedPoints(
  base: Record<string, Record<string, number>>,
  patch: Record<string, Record<string, number>>,
): Record<string, Record<string, number>> {
  const merged: Record<string, Record<string, number>> = {}
  const userIds = new Set([...Object.keys(base), ...Object.keys(patch)])
  userIds.forEach((userId) => {
    merged[userId] = { ...(base[userId] || {}), ...(patch[userId] || {}) }
  })
  return merged
}

// 并发合并（R6）：base=云端最新，patch=本人改动。
// users 按 id 合并、*Tasks 数组按 id 合并、fixedTaskPoints 按 userId->taskId 合并，其余字段浅覆盖（version 不在此覆盖，由云端维护）。
export function mergeConfigPatch(base: ConfigShape, patch: Partial<ConfigShape>): ConfigShape {
  const merged: ConfigShape = { ...base }
  if (patch.users) merged.users = mergeById(base.users, patch.users)
  if (patch.customTasks) merged.customTasks = mergeTasksMap(base.customTasks, patch.customTasks)
  if (patch.bonusTasks) merged.bonusTasks = mergeTasksMap(base.bonusTasks, patch.bonusTasks)
  if (patch.penaltyTasks) merged.penaltyTasks = mergeTasksMap(base.penaltyTasks, patch.penaltyTasks)
  if (patch.fixedTaskPoints) merged.fixedTaskPoints = mergeFixedPoints(base.fixedTaskPoints || {}, patch.fixedTaskPoints)
  if (patch.disabledFixedTasks !== undefined) merged.disabledFixedTasks = patch.disabledFixedTasks
  if (patch.fixedTaskOrder !== undefined) merged.fixedTaskOrder = patch.fixedTaskOrder
  if (patch.holidayRules !== undefined) merged.holidayRules = patch.holidayRules
  if (patch.reminder !== undefined) merged.reminder = patch.reminder
  if (patch.rewards !== undefined) merged.rewards = patch.rewards
  if (patch.rewardsEnabled !== undefined) merged.rewardsEnabled = patch.rewardsEnabled
  if (patch.budgetPlan !== undefined) merged.budgetPlan = patch.budgetPlan
  return merged
}

function cfg(): ConfigShape {
  if (!configCache) configCache = blankConfig()
  return configCache
}

// config 是否已就绪（页面据此决定是否渲染，未就绪时等待 bootstrap）
export function isConfigReady(): boolean {
  return configCache !== null
}

// 内存改动后异步落云端（R6 乐观锁）：本地乐观更新 + 带版本号提交，成功更新本地 version；
// 若云端发生过并发合并则重拉最新，避免本地遗漏他人改动；失败回滚到云端最新。
async function pushConfig(patch: Partial<ConfigShape>) {
  const target = getActiveFamilyId()
  const cached = cfg()
  // 乐观更新本地，立即反映本人改动（失败再回滚）
  Object.assign(cached, patch)
  emitConfigChange()
  try {
    const res = await callDb<{ ok: boolean; version?: number; merged?: boolean; error?: string }>(
      'saveConfig',
      target ? { patch, version: cached.version, familyId: target } : { patch, version: cached.version },
    )
    if (res && res.ok) {
      if (typeof res.version === 'number') cached.version = res.version
      if (res.merged) {
        // 云端发生过并发合并，本地可能缺他人改动，重拉最新
        await loadConfig(target)
      }
      return
    }
    // R10：越权字段等明确错误：显式提示被忽略的字段，并回滚到云端最新
    if (res && res.error && Array.isArray((res as { ignored?: unknown }).ignored)) {
      const ignored = (res as { ignored?: string[] }).ignored as string[]
      if (ignored && ignored.length) {
        reportError(new Error(`以下配置无权限保存，已忽略：${ignored.join('、')}`))
      }
    }
    // 业务逻辑失败（如无可写字段）：回滚到云端最新
    await loadConfig(target)
    emitConfigChange()
  } catch (e) {
    await loadConfig(target)
    emitConfigChange()
    reportError(e)
  }
}

// 实时监听家庭配置变更（R6b）：经云开发数据库 watch 近实时推送至同家庭其他成员客户端。
// 依赖 familyConfig 集合安全规则允许当前家庭成员读取；若 watch 不可用（权限/环境），
// 自动回退手动 loadConfig，页面仍可正常刷新，仅失去实时性。
export function subscribeConfig(familyId?: string): () => void {
  const target = familyId || getActiveFamilyId()
  if (!target) return () => {}
  if (configWatcher) return unsubscribeConfig
  try {
    const db = wx.cloud.database()
    configWatcher = db.collection('familyConfig').doc(target).watch({
      onChange: (snapshot) => {
        const docs = snapshot.docs as unknown as Array<Record<string, unknown>>
        const doc = docs && docs.length ? docs[0] : null
        if (doc) {
          configCache = normalizeConfig(doc as unknown as Partial<ConfigShape>)
          emitConfigChange()
        }
      },
      onError: () => {
        // watch 不可用：静默回退手动 loadConfig（页面 onShow 仍会重拉），不影响可用性
        configWatcher = null
      },
    })
  } catch (e) {
    configWatcher = null
  }
  return unsubscribeConfig
}

export function unsubscribeConfig(): void {
  if (configWatcher) {
    const w = configWatcher
    configWatcher = null
    w.close().catch(() => {})
  }
}

// 东八区偏移（R9）：所有日期分桶统一按 CST，避免非东八区设备跨日归日错乱，与云函数 getMonthKey 对齐。
export const CST_OFFSET = 8 * 3600 * 1000

function formatDateKey(date: string | Date): string {
  if (typeof date === 'string') return date
  // Date 入参：按东八区偏移后取 UTC 字段，保证任意设备归日一致（R9/E5）
  const shifted = new Date(date.getTime() + CST_OFFSET)
  const year = shifted.getUTCFullYear()
  const month = shifted.getUTCMonth() + 1
  const day = shifted.getUTCDate()
  return `${year}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`
}

// 当前东八区日期（YYYY-MM-DD），打卡/统计归日统一入口（R9）
export function todayCST(): string {
  return formatDateKey(new Date())
}

export function formatDate(date: Date) {
  return formatDateKey(date)
}

export function getWeekStart(date: string | Date) {
  // 先归一到 CST 日期字符串，再取星期，避免时区影响周一起点（R9）
  // 全程用 UTC 解析/运算，确保非东八区设备周一起点一致
  const key = formatDateKey(date)
  const [y, m, d] = key.split('-').map(Number)
  const d0 = new Date(Date.UTC(y, m - 1, d))
  const day = d0.getUTCDay()
  const offset = day === 0 ? -6 : 1 - day
  const monday = new Date(Date.UTC(y, m - 1, d + offset))
  return formatDateKey(monday)
}

// 本地仅初始化 currentUserId（当前选中小朋友），其余数据全部走云端
export function initStorage() {
  if (!wx.getStorageSync(CURRENT_USER_KEY)) {
    wx.setStorageSync(CURRENT_USER_KEY, 'admin')
  }
}

// ---------- config 读（同步读内存） ----------

export function getUsers() {
  return cfg().users
}

// 当前选中的小朋友 id。若本地存的 id 已不存在（被删/换设备），回退到第一个小朋友
export function getCurrentUserId() {
  const stored = (wx.getStorageSync(CURRENT_USER_KEY) as string) || ''
  const users = getUsers()
  if (stored && users.some((u) => u.id === stored)) return stored
  if (users.length) {
    setCurrentUserId(users[0].id)
    return users[0].id
  }
  return stored || ADMIN_USER_ID
}

export function setCurrentUserId(userId: string) {
  wx.setStorageSync(CURRENT_USER_KEY, userId)
}

export function getReminderSetting(): ReminderSetting {
  return cfg().reminder
}

export function getUser(userId: string) {
  return getUsers().find((item) => item.id === userId)
}

// 自定义项：可自由增删（无默认种子）。返回全量数组（含已软删除），供读-改-写使用，
// 避免 saveCustomTasks 整体覆盖时把已删除项冲掉。
function ensureCustomTasks(userId: string): Task[] {
  const map = cfg().customTasks
  if (!(userId in map)) map[userId] = []
  return map[userId]
}

// 返回未删除的自定义项（打卡/设置列表用）
export function getCustomTasks(userId: string): Task[] {
  return ensureCustomTasks(userId).filter((t) => !t.deleted)
}

// 加分项：可自由增删编辑（首次使用注入默认种子）。
// 纯读——只在内存补种子，不触发云写；真正持久化留到用户编辑（addBonusTask 等）时。
function ensureBonusTasks(userId: string): Task[] {
  const map = cfg().bonusTasks
  if (!(userId in map)) {
    map[userId] = DEFAULT_BONUS_TASKS.map((t) => ({ ...t }))
  }
  return map[userId]
}

// 返回未删除的加分项（打卡/设置列表用）
export function getBonusTasks(userId: string): Task[] {
  return ensureBonusTasks(userId).filter((t) => !t.deleted)
}

// 管理员可停用固定项目；停用后不计分也不在打卡列表显示（需求 7.1）
export function getDisabledFixedTaskIds(userId: string): string[] {
  return cfg().disabledFixedTasks[userId] || []
}

// 固定项目的自定义顺序（需求：修改点 1，可拖拽调序）。
// 存的是 taskId 数组；返回时与 FIXED_TASKS 求交并补齐新项，保证顺序完整且不含失效 id。
export function getFixedTaskOrder(userId: string): string[] {
  const saved = cfg().fixedTaskOrder[userId] || []
  const valid = FIXED_TASKS.map((t) => t.id)
  const ordered = saved.filter((id) => valid.indexOf(id) >= 0)
  valid.forEach((id) => { if (ordered.indexOf(id) < 0) ordered.push(id) })
  return ordered
}

export function setFixedTaskOrder(userId: string, orderIds: string[]) {
  const map = cfg().fixedTaskOrder
  map[userId] = orderIds.slice()
  pushConfig({ fixedTaskOrder: map })
}

// 固定项分值：家庭级覆盖优先（fixedTaskPoints），否则回退默认 1（R2）。
export function getFixedPoints(userId: string, taskId: string): number {
  const override = cfg().fixedTaskPoints[userId]
  if (override && Object.prototype.hasOwnProperty.call(override, taskId)) {
    return override[taskId]
  }
  return defaultPoints('fixed')
}

// 写入固定项分值：先按类型区间强制整数边界（越界抛错由调用方捕获提示），
// 再 pushConfig 落云端（R2）。
export function setFixedPoints(userId: string, taskId: string, points: number) {
  const clamped = clampPoints('fixed', points)
  const map = cfg().fixedTaskPoints
  if (!map[userId]) map[userId] = {}
  map[userId][taskId] = clamped
  pushConfig({ fixedTaskPoints: map })
}

export function getHolidayRules() {
  return cfg().holidayRules
}

// ---------- config 写（改内存 + 异步落云端） ----------

export function setReminderSetting(setting: ReminderSetting) {
  cfg().reminder = setting
  pushConfig({ reminder: setting })
}

// 新增小朋友档案（emoji 头像，非微信用户）
export function addUser(name: string, emoji?: string) {
  const id = `child_${Date.now()}`
  cfg().users.push({ id, name, emoji: emoji || KID_EMOJIS[0] })
  pushConfig({ users: cfg().users })
  return id
}

// 更新小朋友名称 / emoji / 头像（昵称留空则忽略）
export function updateUser(userId: string, patch: { name?: string; emoji?: string; avatar?: string }) {
  const user = cfg().users.find((item) => item.id === userId)
  if (!user) return
  if (patch.name !== undefined && patch.name.trim()) user.name = patch.name.trim()
  if (patch.emoji !== undefined) user.emoji = patch.emoji
  if (patch.avatar !== undefined) user.avatar = patch.avatar
  pushConfig({ users: cfg().users })
}

// 删除小朋友：至少保留一个（不能删到空）
export function deleteUser(userId: string) {
  if (cfg().users.length <= 1) return
  cfg().users = cfg().users.filter((item) => item.id !== userId)
  pushConfig({ users: cfg().users })
  if (getCurrentUserId() === userId && cfg().users.length > 0) {
    setCurrentUserId(cfg().users[0].id)
  }
}

export function saveCustomTasks(userId: string, tasks: Task[]) {
  cfg().customTasks[userId] = tasks
  pushConfig({ customTasks: cfg().customTasks })
}

export function addCustomTask(userId: string, name: string) {
  const tasks = ensureCustomTasks(userId)
  const id = `custom_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  tasks.push({ id, name, type: 'custom', enabled: true, points: defaultPoints('custom') })
  saveCustomTasks(userId, tasks)
}

// 软删除：标记 deleted 而非移除，历史记录仍可按 id 还原该项目的名称/图标
export function removeCustomTask(userId: string, taskId: string) {
  const tasks = ensureCustomTasks(userId)
  const t = tasks.find((x) => x.id === taskId)
  if (t) t.deleted = true
  saveCustomTasks(userId, tasks)
}

// 获取完整任务列表（含已软删除项），供设置页更新单个字段（如分值）而不丢失已删除项
export function getAllBonusTasks(userId: string): Task[] {
  return ensureBonusTasks(userId)
}
export function getAllPenaltyTasks(userId: string): Task[] {
  return ensurePenaltyTasks(userId)
}
export function getAllCustomTasks(userId: string): Task[] {
  return ensureCustomTasks(userId)
}

export function saveBonusTasks(userId: string, tasks: Task[]) {
  cfg().bonusTasks[userId] = tasks
  pushConfig({ bonusTasks: cfg().bonusTasks })
}

export function addBonusTask(userId: string, name: string, icon = '⭐') {
  const tasks = ensureBonusTasks(userId)
  const id = `bonus_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  tasks.push({ id, name, type: 'bonus', enabled: true, icon, points: defaultPoints('bonus') })
  saveBonusTasks(userId, tasks)
}

// 软删除：标记 deleted 而非移除，历史记录仍可按 id 还原该项目的名称/图标
export function removeBonusTask(userId: string, taskId: string) {
  const tasks = ensureBonusTasks(userId)
  const t = tasks.find((x) => x.id === taskId)
  if (t) t.deleted = true
  saveBonusTasks(userId, tasks)
}

// 减分项：完成即扣 1 分，增删同加分项（纯读补种子，落云推迟到编辑）
function ensurePenaltyTasks(userId: string): Task[] {
  const map = cfg().penaltyTasks
  if (!(userId in map)) {
    map[userId] = DEFAULT_PENALTY_TASKS.map((t) => ({ ...t }))
  }
  return map[userId]
}

// 返回未删除的减分项（打卡/设置列表用）
export function getPenaltyTasks(userId: string): Task[] {
  return ensurePenaltyTasks(userId).filter((t) => !t.deleted)
}

export function savePenaltyTasks(userId: string, tasks: Task[]) {
  cfg().penaltyTasks[userId] = tasks
  pushConfig({ penaltyTasks: cfg().penaltyTasks })
}

export function addPenaltyTask(userId: string, name: string, icon = '⚠️') {
  const tasks = ensurePenaltyTasks(userId)
  const id = `penalty_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  tasks.push({ id, name, type: 'penalty', enabled: true, icon, points: defaultPoints('penalty') })
  savePenaltyTasks(userId, tasks)
}

// 软删除：标记 deleted 而非移除，历史记录仍可按 id 还原该项目的名称/图标
export function removePenaltyTask(userId: string, taskId: string) {
  const tasks = ensurePenaltyTasks(userId)
  const t = tasks.find((x) => x.id === taskId)
  if (t) t.deleted = true
  savePenaltyTasks(userId, tasks)
}

// 按 id 还原任务（含已软删除的加分/减分、被停用/删除的自定义与固定项），
// 供历史记录按 completedTaskIds 展示原项目名称/图标，确保删除项目后历史仍可读。
export function resolveTaskById(userId: string, taskId: string): Task | null {
  const fixed = FIXED_TASKS.find((t) => t.id === taskId)
  if (fixed) return { ...fixed }
  const bonus = ensureBonusTasks(userId).find((t) => t.id === taskId)
  if (bonus) return bonus
  const penalty = ensurePenaltyTasks(userId).find((t) => t.id === taskId)
  if (penalty) return penalty
  const custom = (cfg().customTasks[userId] || []).find((t) => t.id === taskId)
  if (custom) return custom
  return null
}

// 由任务配置构建打卡快照（R4）：取 id/name/icon/type/points，与配置解耦，保证历史可还原。
export function buildSnapshot(task: Task): TaskSnapshot {
  return {
    id: task.id,
    name: task.name,
    icon: task.icon,
    type: task.type,
    points: task.points,
  }
}

// ---------- 积分兑换：奖励货架 + 钱包（管理员配置，仅管理员兑换）----------

export function isRewardsEnabled(): boolean {
  return cfg().rewardsEnabled
}

export function setRewardsEnabled(enabled: boolean) {
  cfg().rewardsEnabled = enabled
  pushConfig({ rewardsEnabled: enabled })
}

// ---------- 个人打卡入口控制（本地偏好，每台设备独立，默认开启）----------
const CHECKIN_KEY = 'app_checkin_enabled'

export function isCheckinEnabled(): boolean {
  const v = wx.getStorageSync(CHECKIN_KEY)
  return v === '' || v === undefined ? true : !!v
}

export function setCheckinEnabled(enabled: boolean) {
  wx.setStorageSync(CHECKIN_KEY, enabled ? 1 : 0)
}

export function getRewards(): Reward[] {
  return cfg().rewards
}

export function saveRewards(rewards: Reward[]) {
  cfg().rewards = rewards
  pushConfig({ rewards })
}

export function addReward(name: string, cost: number, category: RewardCategory, icon: string) {
  const rewards = getRewards()
  rewards.push({ id: `reward_${Date.now()}`, name, cost, category, icon })
  saveRewards(rewards)
}

export function removeReward(rewardId: string) {
  saveRewards(getRewards().filter((r) => r.id !== rewardId))
}

// 钱包余额 = 累计获得净分 − 累计已兑换。累计获得由云端聚合全量记录，兑换流水另算。
// B13 透传 familyId
export async function fetchWalletBalance(userId: string): Promise<WalletBalance> {
  return callDb<WalletBalance>('getWallet', { userId, familyId: getActiveFamilyId() })
}

// 强制从源数据（records + redemptions）重新计算并写回缓存，确保与 stats 口径一致
// familyId 不传时回退到当前查看家庭，保证与首页 stats 取数口径一致
export async function fetchRecalcScores(userId: string, familyId?: string): Promise<WalletBalance> {
  return callDb<WalletBalance>('recalcScores', { userId, familyId: familyId || getActiveFamilyId() })
}

// B13 透传 familyId
export function fetchRedemptions(userId: string): Promise<Redemption[]> {
  return callDb<Redemption[]>('getRedemptions', { userId, familyId: getActiveFamilyId() })
}

// 兑换：云端校验余额充足后扣减（写一条兑换流水），返回更新后的钱包
// B13 透传 familyId
export function redeemReward(userId: string, reward: Reward): Promise<WalletBalance> {
  return callDb<WalletBalance>('redeem', {
    userId,
    reward: { id: reward.id, name: reward.name, cost: reward.cost, category: reward.category, icon: reward.icon },
    familyId: getActiveFamilyId(),
  })
}

// 撤销兑换（删除流水，积分退回）
// B13 透传 familyId
export function revokeRedemption(userId: string, redemptionId: string): Promise<WalletBalance> {
  return callDb<WalletBalance>('revokeRedemption', { userId, redemptionId, familyId: getActiveFamilyId() })
}

export function setFixedTaskEnabled(userId: string, taskId: string, enabled: boolean) {
  const map = cfg().disabledFixedTasks
  const current = new Set(map[userId] || [])
  if (enabled) {
    current.delete(taskId)
  } else {
    current.add(taskId)
  }
  map[userId] = Array.from(current)
  pushConfig({ disabledFixedTasks: map })
}

// ---------- 任务组合（同步，基于内存 config） ----------

export function getTasks(userId: string) {
  const disabled = getDisabledFixedTaskIds(userId)
  const byId: Record<string, Task> = {}
  FIXED_TASKS.forEach((task) => {
    byId[task.id] = { ...task, enabled: !disabled.includes(task.id) }
  })
  // 按用户自定义顺序排列固定项目（需求：修改点 1）
  const fixed = getFixedTaskOrder(userId).map((id) => byId[id]).filter(Boolean)
  return [...fixed, ...getBonusTasks(userId), ...getPenaltyTasks(userId), ...getCustomTasks(userId)]
}

// 三餐固定项 id，用于「无三餐则关闭食谱入口」判断（需求：修改点 6）
export const MEAL_TASK_IDS = ['breakfast', 'lunch', 'dinner']

// 当前用户是否至少启用了一个三餐项目（决定是否展示食谱入口）
export function hasMealTasks(userId: string): boolean {
  const disabled = getDisabledFixedTaskIds(userId)
  return MEAL_TASK_IDS.some((id) => disabled.indexOf(id) < 0)
}

// 仅返回当前启用、当天可打卡的项目（已停用的固定项目、节假日的“按时上学”会被过滤）
export function getActiveTasks(userId: string, date: string) {
  const schoolDay = isSchoolDay(date)
  return getTasks(userId).filter((task) => {
    if ((task.type === 'fixed' || task.type === 'bonus' || task.type === 'penalty') && !task.enabled) return false
    if (task.id === 'school' && !schoolDay) return false
    return true
  })
}

// 是否为上学日：周末与节假日跳过（需求 1.3）
export function isSchoolDay(date: string | Date) {
  const key = formatDateKey(date)
  const d = new Date(key)
  const weekday = d.getDay() // 0=周日, 6=周六
  if (weekday === 0 || weekday === 6) return false
  if (getHolidayRules().some((rule) => rule.date === key)) return false
  return true
}

// 当天打卡类型：上学日 / 周末 / 节假日（用于统计页展示当前生效的打卡规则）
export type DayType = 'school' | 'weekend' | 'holiday'

export const DAY_TYPE_LABEL: Record<DayType, string> = {
  school: '上学日',
  weekend: '周末',
  holiday: '节假日',
}

export function getDayType(date: string | Date): DayType {
  const key = formatDateKey(date)
  const weekday = new Date(key).getDay()
  if (weekday === 0 || weekday === 6) return 'weekend'
  if (getHolidayRules().some((rule) => rule.date === key)) return 'holiday'
  return 'school'
}

// 减分项 id 前缀，仅用于极旧数据（无快照/无任务 points）的兼容回退
export const PENALTY_PREFIX = 'penalty_'

// 单项得分（旧逻辑，仅作历史兼容回退）：减分项 -1，其余 +1。
// @deprecated R3 起统一改用 scoreOfTask，按任务 points 计分；此函数仅兜底无法解析的任务 id。
function scoreOf(taskId: string) {
  return taskId.indexOf(PENALTY_PREFIX) === 0 ? -1 : 1
}

// 统一计分（R3）：读任务 points。points 已含正负号（penalty 为负，其余为正）；
// 缺失回退 defaultPoints(type)，保证旧数据/未赋值任务仍能计分。
export function scoreOfTask(task: { points?: number; type: TaskType }): number {
  const p = task.points
  if (typeof p === 'number' && Number.isFinite(p)) return p
  return defaultPoints(task.type)
}

// 按 id 解析任务并取分；解析不到（极旧/孤儿 id）回退旧前缀逻辑。
function scoreOfTaskId(userId: string, id: string): number {
  const t = resolveTaskById(userId, id)
  if (t) return scoreOfTask(t)
  return scoreOf(id)
}

// 当日净得分（R3）：优先按快照 points 求和（历史重命名/删建安全），
// 否则按 id 解析 points，兜底旧前缀逻辑。
export function computeScore(record: DailyRecord) {
  const snaps = record.completedTaskSnapshots
  if (snaps && snaps.length) {
    return snaps.reduce((sum, s) => sum + (typeof s.points === 'number' ? s.points : defaultPoints(s.type)), 0)
  }
  return record.completedTaskIds.reduce((sum, id) => sum + scoreOfTaskId(record.userId, id), 0)
}

// ---------- 记录 / 食谱（异步走云函数） ----------

// B11 透传 familyId（当前查看家庭）
export function fetchRecords(userId: string, start: string, end: string): Promise<DailyRecord[]> {
  return callDb<DailyRecord[]>('getRecords', { userId, start, end, familyId: getActiveFamilyId() })
}

export async function fetchDailyRecord(userId: string, date: string): Promise<DailyRecord> {
  const list = await fetchRecords(userId, date, date)
  if (list.length) return list[0]
  return { userId, date, completedTaskIds: [], completedTaskSnapshots: [], mealStatus: {} }
}

// B11 透传 familyId
export function saveDailyRecord(record: DailyRecord): Promise<void> {
  // 确保提交含 completedTaskSnapshots（R4），缺失补 [] 以兼容旧端/直写调用方
  const payload: DailyRecord = {
    ...record,
    completedTaskSnapshots: Array.isArray(record.completedTaskSnapshots) ? record.completedTaskSnapshots : [],
  }
  return callDb<{ updated: boolean }>('saveRecord', { record: payload, familyId: getActiveFamilyId() }).then(() => undefined)
}

export async function toggleTaskCompletion(userId: string, date: string, taskId: string): Promise<DailyRecord> {
  const record = await fetchDailyRecord(userId, date)
  if (!record.completedTaskSnapshots) record.completedTaskSnapshots = []
  const index = record.completedTaskIds.indexOf(taskId)
  if (index >= 0) {
    // 取消完成：同步删除对应快照（按 id）
    record.completedTaskIds.splice(index, 1)
    record.completedTaskSnapshots = record.completedTaskSnapshots.filter((s) => s.id !== taskId)
  } else {
    // 完成：追加快照（R4）；解析不到任务（孤儿 id）则仅记录 id，不写快照
    record.completedTaskIds.push(taskId)
    const task = resolveTaskById(userId, taskId)
    if (task) record.completedTaskSnapshots.push(buildSnapshot(task))
  }
  await saveDailyRecord(record)
  return record
}

// B12 透传 familyId
export function fetchWeeklyMenu(userId: string, weekStart: string): Promise<WeeklyMenu | null> {
  return callDb<WeeklyMenu | null>('getMenu', { userId, weekStart, familyId: getActiveFamilyId() })
}

// B12 透传 familyId
export function saveWeeklyMenu(menu: WeeklyMenu): Promise<void> {
  return callDb<{ updated: boolean }>('saveMenu', { menu, familyId: getActiveFamilyId() }).then(() => undefined)
}

// ---------- 统计（纯函数，基于传入 records[]） ----------

export function computeStats(records: DailyRecord[], userId: string, date: string) {
  const target = new Date(date)
  const todayKey = formatDateKey(target)
  const weekStart = getWeekStart(target)
  const monthStart = `${target.getFullYear()}-${(target.getMonth() + 1).toString().padStart(2, '0')}-01`
  const byDate: Record<string, DailyRecord> = {}
  records.forEach((r) => { if (r.userId === userId) byDate[r.date] = r })
  const dayRec = byDate[todayKey]
  const daily = { date: todayKey, score: dayRec ? computeScore(dayRec) : 0 }
  let weekly = 0
  let monthly = 0
  Object.keys(byDate).forEach((key) => {
    const r = byDate[key]
    if (r.date >= weekStart && r.date <= todayKey) weekly += computeScore(r)
    if (r.date >= monthStart && r.date <= todayKey) monthly += computeScore(r)
  })
  return { daily, weekly, monthly }
}

/**
 * 分别计算各维度的加分项得分和减分项得分（R3：按 points 求和，非计次）。
 * 加分项 = 完成的固定项(fixed) + 自定义加分项(bonus)（即所有 points ≥ 0 的任务）；
 * 减分项 = 完成的 penalty 任务（points < 0，返回值取正数，展示时标负号）。
 * 优先读快照 points；无快照按 id 解析任务 points，兜底旧前缀逻辑。
 */
export function computeBonusPenaltyStats(records: DailyRecord[], userId: string, date: string) {
  const target = new Date(date)
  const todayKey = formatDateKey(target)
  const weekStart = getWeekStart(target)
  const monthStart = `${target.getFullYear()}-${(target.getMonth() + 1).toString().padStart(2, '0')}-01`
  const byDate: Record<string, DailyRecord> = {}
  records.forEach((r) => { if (r.userId === userId) byDate[r.date] = r })

  // 单条记录拆出加/减分（已含快照优先 + id 解析兜底）
  const split = (rec: DailyRecord): { bonus: number; penalty: number } => {
    let bonus = 0
    let penalty = 0
    const snaps = rec.completedTaskSnapshots
    if (snaps && snaps.length) {
      snaps.forEach((s) => {
        const p = typeof s.points === 'number' ? s.points : defaultPoints(s.type)
        if (p < 0) penalty += -p
        else bonus += p
      })
      return { bonus, penalty }
    }
    rec.completedTaskIds.forEach((id) => {
      const p = scoreOfTaskId(rec.userId, id)
      if (p < 0) penalty += -p
      else bonus += p
    })
    return { bonus, penalty }
  }

  // 单日加分/减分
  const dayRec = byDate[todayKey]
  const daily = dayRec ? split(dayRec) : { bonus: 0, penalty: 0 }

  let weeklyBonus = 0
  let weeklyPenalty = 0
  let monthlyBonus = 0
  let monthlyPenalty = 0

  Object.keys(byDate).forEach((key) => {
    const r = byDate[key]
    const s = split(r)
    if (r.date >= weekStart && r.date <= todayKey) {
      weeklyBonus += s.bonus
      weeklyPenalty += s.penalty
    }
    if (r.date >= monthStart && r.date <= todayKey) {
      monthlyBonus += s.bonus
      monthlyPenalty += s.penalty
    }
  })

  return {
    daily: { bonus: daily.bonus, penalty: daily.penalty },
    weekly: { bonus: weeklyBonus, penalty: weeklyPenalty },
    monthly: { bonus: monthlyBonus, penalty: monthlyPenalty },
  }
}

export interface DailyScorePoint {
  date: string
  label: string // 'M/D'
  score: number
}

export interface TaskBreakdownItem {
  id: string
  name: string
  icon?: string
  type: TaskType // 项目类型：fixed / bonus / penalty / custom
  completed: number // 区间内完成次数
  possible: number // 区间内应完成次数（分母，按当天是否 active 累计）
  rate: number // completed / possible，0~1；possible 为 0 时 rate = 0
}

// 把日期字符串 clamp 到「近一年 ~ 今天」范围内
function clampToRange(date: string) {
  const { start, end } = getDateRange()
  if (date < start) return start
  if (date > end) return end
  return date
}

// 遍历 [startDate, endDate]（含端点）的每一天，回调日期键
function eachDay(startDate: string, endDate: string, fn: (dateKey: string) => void) {
  const start = new Date(clampToRange(startDate))
  const end = new Date(clampToRange(endDate))
  const cursor = new Date(start)
  while (cursor <= end) {
    fn(formatDateKey(cursor))
    cursor.setDate(cursor.getDate() + 1)
  }
}

// 区间内每天的得分（缺失的天补 0），按日期升序，用于趋势柱状图
export function computeDailyScores(records: DailyRecord[], userId: string, startDate: string, endDate: string): DailyScorePoint[] {
  const byDate: Record<string, DailyRecord> = {}
  records.forEach((r) => { if (r.userId === userId) byDate[r.date] = r })
  const points: DailyScorePoint[] = []
  eachDay(startDate, endDate, (dateKey) => {
    const record = byDate[dateKey]
    const score = record ? computeScore(record) : 0
    const d = new Date(dateKey)
    points.push({ date: dateKey, label: `${d.getMonth() + 1}/${d.getDate()}`, score })
  })
  return points
}

// 区间内每个项目的完成次数 / 应完成次数 / 完成率，按 rate 降序
export function computeTaskBreakdown(records: DailyRecord[], userId: string, startDate: string, endDate: string): TaskBreakdownItem[] {
  const byDate: Record<string, DailyRecord> = {}
  records.forEach((r) => { if (r.userId === userId) byDate[r.date] = r })
  const stat: Record<string, { completed: number; possible: number }> = {}
  const meta: Record<string, { name: string; icon?: string; type: TaskType }> = {}

  // 启用任务集在区间内不变，只算一次；逐天变化的仅「上学日」，据此过滤 school 项
  const enabledTasks = getTasks(userId).filter((t) => t.type === 'custom' || t.enabled)
  const holidays = new Set(getHolidayRules().map((r) => r.date))
  enabledTasks.forEach((t) => {
    stat[t.id] = { completed: 0, possible: 0 }
    meta[t.id] = { name: t.name, icon: t.icon, type: t.type }
  })

  eachDay(startDate, endDate, (dateKey) => {
    const wd = new Date(dateKey).getDay()
    const schoolDay = wd !== 0 && wd !== 6 && !holidays.has(dateKey)
    const record = byDate[dateKey]
    const completedIds = new Set(record ? record.completedTaskIds : [])
    enabledTasks.forEach((task) => {
      if (task.id === 'school' && !schoolDay) return
      stat[task.id].possible += 1
      if (completedIds.has(task.id)) stat[task.id].completed += 1
    })
  })

  // 统计区间内「已完成、但已不在当前启用任务集」的项目（如被软删除的加分/减分/自定义项，
  // 或删除后重加导致 id 变化的历史项）：用 resolveTaskById 还原名称，确保历史明细不丢失。
  const extraIds = new Set<string>()
  records.forEach((r) => {
    if (r.userId !== userId) return
    ;(r.completedTaskIds || []).forEach((id) => {
      if (!(id in stat)) extraIds.add(id)
    })
  })
  extraIds.forEach((id) => {
    const t = resolveTaskById(userId, id)
    if (!t) return
    let completed = 0
    eachDay(startDate, endDate, (dateKey) => {
      const rec = byDate[dateKey]
      if (rec && (rec.completedTaskIds || []).indexOf(id) !== -1) completed += 1
    })
    // possible 取实际完成次数：历史项已不在启用集，无法确知「应完成天数」，不臆造分母
    stat[id] = { completed, possible: completed }
    meta[id] = { name: t.name, icon: t.icon, type: t.type }
  })

  return Object.keys(stat)
    .filter((id) => stat[id].possible > 0)
    .map((id) => {
      const { completed, possible } = stat[id]
      return {
        id,
        name: meta[id].name,
        icon: meta[id].icon,
        type: meta[id].type,
        completed,
        possible,
        rate: possible > 0 ? completed / possible : 0,
      }
    })
    .sort((a, b) => b.rate - a.rate)
}

type MealKey = 'breakfast' | 'lunch' | 'dinner'

// 餐别中文别名 → MealStatus 的英文键。OCR 出来的菜单写法不统一，
// 这里把常见说法都收进来（早餐/早饭/早点…），匹配时按长度优先避免误切。
const MEAL_ALIASES: Array<[string, MealKey]> = [
  ['早餐', 'breakfast'],
  ['早饭', 'breakfast'],
  ['早点', 'breakfast'],
  ['午餐', 'lunch'],
  ['午饭', 'lunch'],
  ['中餐', 'lunch'],
  ['中饭', 'lunch'],
  ['晚餐', 'dinner'],
  ['晚饭', 'dinner'],
  ['夜餐', 'dinner'],
]

// 星期几 → 0~6（周一=0 … 周日=6），兼容“星期/周/礼拜”+“一二…日天/1~7”。
const DAY_CHAR_TO_INDEX: Record<string, number> = {
  一: 0, 二: 1, 三: 2, 四: 3, 五: 4, 六: 5, 日: 6, 天: 6,
  '1': 0, '2': 1, '3': 2, '4': 3, '5': 4, '6': 5, '7': 6,
}
const DAY_REGEX = /(?:星期|周|礼拜)\s*([一二三四五六日天1-7])/

// 把一行（或一段）里出现的若干餐别切成片段：「早餐 包子 午餐 米饭」→
// [{breakfast,'包子'},{lunch,'米饭'}]。没有任何餐别关键字时返回空数组。
function splitMealSegments(text: string): Array<{ key: MealKey; content: string }> {
  const aliasToKey: Record<string, MealKey> = {}
  MEAL_ALIASES.forEach(([name, key]) => {
    aliasToKey[name] = key
  })
  const names = MEAL_ALIASES.map(([name]) => name).sort((a, b) => b.length - a.length)
  const regex = new RegExp(`(${names.join('|')})`, 'g')

  const marks: Array<{ key: MealKey; start: number; contentStart: number }> = []
  let m: RegExpExecArray | null
  while ((m = regex.exec(text)) !== null) {
    marks.push({ key: aliasToKey[m[1]], start: m.index, contentStart: m.index + m[1].length })
  }
  if (!marks.length) return []

  const segments: Array<{ key: MealKey; content: string }> = []
  for (let i = 0; i < marks.length; i += 1) {
    const end = i + 1 < marks.length ? marks[i + 1].start : text.length
    const content = text
      .slice(marks[i].contentStart, end)
      .replace(/^[\s:：、.\-—]+/, '')
      .replace(/[\s、,，;；]+$/, '')
      .trim()
    segments.push({ key: marks[i].key, content })
  }
  return segments
}

export function parseWeeklyMenuText(rawText: string, weekStart: string, userId: string): WeeklyMenu {
  const lines = rawText
    .replace(/\r/g, '')
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)

  // 周内 7 天对应的日期键
  const dateByIndex: string[] = []
  const start = new Date(weekStart)
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(start)
    d.setDate(start.getDate() + i)
    dateByIndex[i] = formatDateKey(d)
  }

  const dayMap: Record<string, MealStatus> = {}
  let currentDay = ''
  let currentMeal: MealKey | '' = ''

  const appendMeal = (day: string, meal: MealKey, content: string) => {
    if (!content) return
    const existing = dayMap[day][meal] || ''
    dayMap[day][meal] = `${existing}${existing ? ' ' : ''}${content}`
  }

  for (const line of lines) {
    let rest = line

    // 行首附近若出现“星期X”，视为某天的小标题；同一行剩余内容继续按餐别解析
    // （OCR 常把表格一整天压成一行：“星期一 早餐 包子 午餐 米饭 晚餐 面条”）。
    const dayMatch = DAY_REGEX.exec(line)
    if (dayMatch && dayMatch.index <= 4) {
      const idx = DAY_CHAR_TO_INDEX[dayMatch[1]]
      currentDay = dateByIndex[idx] || ''
      currentMeal = ''
      if (currentDay && !dayMap[currentDay]) dayMap[currentDay] = {}
      rest = line.slice(dayMatch.index + dayMatch[0].length)
    }

    if (!currentDay) continue

    const segments = splitMealSegments(rest)
    if (segments.length) {
      for (const seg of segments) {
        currentMeal = seg.key
        appendMeal(currentDay, seg.key, seg.content)
      }
      continue
    }

    // 无餐别关键字：作为上一餐别的续行（菜品换行写）
    if (currentMeal) {
      const tail = rest.replace(/^[\s:：、.\-—]+/, '').trim()
      appendMeal(currentDay, currentMeal, tail)
    }
  }

  return {
    userId,
    weekStart,
    days: dayMap,
  }
}

export function getDateRange() {
  const today = new Date()
  const end = formatDateKey(today)
  const past = new Date(today)
  past.setFullYear(today.getFullYear() - 1)
  const start = formatDateKey(past)
  return { start, end }
}

// 汇总卡片「今日/本周/本月」下方展示的具体日期文案
// 今日：M/D；本周：整周周一~周日 M/D-M/D；本月：M月
// 一律以东八区日期为准，避免非东八区设备展示与归日口径不一致（R9）
export function getStatsRangeLabels(): { daily: string; weekly: string; monthly: string } {
  const todayKey = todayCST()
  const [, m, d] = todayKey.split('-').map(Number)
  const md = (mm: number, dd: number) => `${mm}/${dd}`
  const weekStartKey = getWeekStart(todayKey)
  const [wy, wm, wd] = weekStartKey.split('-').map(Number)
  const weekEnd = new Date(Date.UTC(wy, wm - 1, wd + 6))
  return {
    daily: md(m, d),
    weekly: `${md(wm, wd)}-${md(weekEnd.getUTCMonth() + 1, weekEnd.getUTCDate())}`,
    monthly: `${m}月`,
  }
}

// ---------- 本地历史数据迁移（升级用户首次创建家庭时一次性推云端） ----------
// 注：R8 已移除 migrateLocalToCloud —— 重设计后所有数据以云端 familyConfig/records 为唯一来源，
// 不再依赖旧版本地存储（app_users / app_daily_records 等），无本地→云端迁移路径。
