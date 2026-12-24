/**
 * 用眼健康提醒（规格 3.12）：全局单例前台计时服务。
 * - 计时口径：小程序处于前台的真实停留时长（含所有界面、不区分操作者）
 * - 当日累计 10 分钟软提醒（可忽略），30 分钟强提醒（需主动确认，可「再玩 5 分钟」二次确认）
 * - 切后台/锁屏暂停、回前台续算、自然日 0 点清零；按 childId 独立计时
 * - 仅本地缓存（key 带 childId + 日期），不写业务数据库、不影响打卡/周报
 */
export type EyeReminderLevel = 'soft' | 'hard'

export interface EyeThresholds {
  softMin: number
  hardMin: number
}

export const DEFAULT_EYE_THRESHOLDS: EyeThresholds = { softMin: 10, hardMin: 30 }
export const EYE_MINUTE_MS = 60 * 1000
const THRESHOLD_KEY = 'eye:thresholds'
const TIME_PREFIX = 'eye:time:'
const FLAG_PREFIX = 'eye:flag:'
const TICK_MS = 5000

export function eyeDayKey(ts: number): string {
  return new Date(ts + 8 * 3600 * 1000).toISOString().slice(0, 10)
}

function clampThresholds(softMin: number, hardMin: number): EyeThresholds {
  const soft = Math.min(Math.max(Math.round(Number(softMin) || DEFAULT_EYE_THRESHOLDS.softMin), 1), 120)
  const hard = Math.min(Math.max(Math.round(Number(hardMin) || DEFAULT_EYE_THRESHOLDS.hardMin), soft + 1), 240)
  return { softMin: soft, hardMin: hard }
}

// 强提醒弹窗打开期间：学习组件暂停计时与作答，避免弹窗等待计入单题时长
let reminderModalOpen = false
type ReminderModalListener = (open: boolean) => void
const modalListeners = new Set<ReminderModalListener>()

export function onReminderModalChange(fn: ReminderModalListener): () => void {
  modalListeners.add(fn)
  return () => { modalListeners.delete(fn) }
}

export function setReminderModalOpen(open: boolean): void {
  const next = Boolean(open)
  if (reminderModalOpen === next) return
  reminderModalOpen = next
  modalListeners.forEach((fn) => fn(next))
}

export function isReminderModalOpen(): boolean {
  return reminderModalOpen
}

/** 家庭可配阈值（默认 10 / 30 分钟）；未配置或非法时回退默认值 */
export function getEyeThresholds(): EyeThresholds {
  try {
    const stored = wx.getStorageSync(THRESHOLD_KEY)
    if (stored && typeof stored === 'object') {
      const s = stored as Partial<EyeThresholds>
      if (typeof s.softMin === 'number' && typeof s.hardMin === 'number') {
        return clampThresholds(s.softMin, s.hardMin)
      }
    }
  } catch (e) {
    // 存储不可用时回退默认值
  }
  return { ...DEFAULT_EYE_THRESHOLDS }
}

export function setEyeThresholds(softMin: number, hardMin: number): EyeThresholds {
  const next = clampThresholds(softMin, hardMin)
  try {
    wx.setStorageSync(THRESHOLD_KEY, next)
  } catch (e) {
    // 写入失败时仅本次生效
  }
  return next
}

interface EyeFlags {
  soft: boolean
  hard: boolean
  snoozeUntil: number
}

function readFlags(childId: string, now: number): EyeFlags {
  const key = `${FLAG_PREFIX}${childId}:${eyeDayKey(now)}`
  try {
    const stored = wx.getStorageSync(key)
    if (stored && typeof stored === 'object') {
      const f = stored as Partial<EyeFlags>
      return {
        soft: Boolean(f.soft),
        hard: Boolean(f.hard),
        snoozeUntil: Number(f.snoozeUntil) || 0,
      }
    }
  } catch (e) {
    // ignore
  }
  return { soft: false, hard: false, snoozeUntil: 0 }
}

function writeFlags(childId: string, now: number, flags: EyeFlags): void {
  const key = `${FLAG_PREFIX}${childId}:${eyeDayKey(now)}`
  try {
    wx.setStorageSync(key, flags)
  } catch (e) {
    // ignore
  }
}

/** 某孩子某自然日（东八区）累计前台使用毫秒数 */
export function getEyeUsedMs(childId: string, now: number = Date.now()): number {
  if (!childId) return 0
  try {
    const v = wx.getStorageSync(`${TIME_PREFIX}${childId}:${eyeDayKey(now)}`)
    const n = Number(v)
    return Number.isFinite(n) && n > 0 ? n : 0
  } catch (e) {
    return 0
  }
}

/** 累加前台使用时长，返回累加后的当日总量（跨天自动新 key 归零） */
export function addEyeUsedMs(childId: string, deltaMs: number, now: number = Date.now()): number {
  if (!childId || !(deltaMs > 0)) return getEyeUsedMs(childId, now)
  const next = getEyeUsedMs(childId, now) + deltaMs
  try {
    wx.setStorageSync(`${TIME_PREFIX}${childId}:${eyeDayKey(now)}`, next)
  } catch (e) {
    // 写入失败也不影响内存继续计时
  }
  return next
}

export interface EyeTrackerOptions {
  now?: () => number
  getActiveChildId?: () => string
  tickMs?: number
  /** 测试时可关掉真实定时器，手动调用 tick() */
  autoTick?: boolean
}

export class EyeTracker {
  private running = false
  private childId = ''
  private lastTickAt = 0
  private timer: ReturnType<typeof setInterval> | null = null
  private now: () => number
  private getActiveChildId: () => string
  private tickMs: number
  private autoTick: boolean
  private handler: (level: EyeReminderLevel) => void

  constructor(opts: EyeTrackerOptions = {}) {
    this.now = opts.now || (() => Date.now())
    this.getActiveChildId = opts.getActiveChildId || (() => '')
    this.tickMs = opts.tickMs || TICK_MS
    this.autoTick = opts.autoTick !== false
    this.handler = () => {}
  }

  setHandler(fn: (level: EyeReminderLevel) => void): void {
    this.handler = fn
  }

  setChildResolver(fn: () => string): void {
    this.getActiveChildId = fn
  }

  isRunning(): boolean {
    return this.running
  }

  getCurrentChildId(): string {
    return this.childId
  }

  private resolveChild(explicit?: string): string {
    if (explicit) return explicit
    try {
      const active = this.getActiveChildId()
      if (active) return active
    } catch (e) {
      // ignore
    }
    return this.childId
  }

  private accrue(now: number): void {
    if (!this.running || !this.childId) return
    const delta = now - this.lastTickAt
    if (delta > 0) addEyeUsedMs(this.childId, delta, now)
    this.lastTickAt = now
  }

  private startTimer(): void {
    if (!this.autoTick || this.timer) return
    this.timer = setInterval(() => this.tick(), this.tickMs)
  }

  private stopTimer(): void {
    if (this.timer) {
      clearInterval(this.timer)
      this.timer = null
    }
  }

  /** 回前台 / 开始使用：按当前孩子开始或切换累计 */
  resume(childId?: string): void {
    const target = this.resolveChild(childId)
    if (!target) return
    const now = this.now()
    if (this.running && this.childId === target) {
      this.accrue(now)
      return
    }
    if (this.running && this.childId) {
      this.accrue(now)
    }
    this.running = true
    this.childId = target
    this.lastTickAt = now
    this.startTimer()
    this.checkReminders(now)
  }

  /** 切后台 / 锁屏 / 离开：结算并暂停 */
  pause(): void {
    if (!this.running) return
    this.accrue(this.now())
    this.running = false
    this.lastTickAt = 0
    this.stopTimer()
  }

  /** 每秒级节拍：累计时间、检测切换孩子与阈值 */
  tick(): void {
    if (!this.running) return
    const now = this.now()
    const active = this.resolveChild()
    if (active && active !== this.childId) {
      // 切换孩子：先结算旧孩子，再为新孩子独立计时
      this.accrue(now)
      this.childId = active
      this.lastTickAt = now
      this.checkReminders(now)
      return
    }
    this.accrue(now)
    this.checkReminders(now)
  }

  private checkReminders(now: number): void {
    if (!this.running || !this.childId) return
    const { softMin, hardMin } = getEyeThresholds()
    const used = getEyeUsedMs(this.childId, now)
    const flags = readFlags(this.childId, now)
    const hardMs = hardMin * EYE_MINUTE_MS
    const softMs = softMin * EYE_MINUTE_MS

    if (used >= hardMs) {
      if (!flags.hard) {
        writeFlags(this.childId, now, { soft: true, hard: true, snoozeUntil: 0 })
        this.handler('hard')
        return
      }
      if (flags.snoozeUntil > 0 && now >= flags.snoozeUntil) {
        writeFlags(this.childId, now, { soft: true, hard: true, snoozeUntil: 0 })
        this.handler('hard')
      }
      return
    }
    if (used >= softMs && !flags.soft) {
      writeFlags(this.childId, now, { ...flags, soft: true })
      this.handler('soft')
    }
  }

  /** 强提醒点「好的，休息」：今日不再弹强提醒 */
  acknowledgeHard(): void {
    const now = this.now()
    if (!this.childId) return
    const flags = readFlags(this.childId, now)
    writeFlags(this.childId, now, { ...flags, hard: true, snoozeUntil: 0 })
  }

  /** 强提醒点「再玩 5 分钟」（二次确认后调用）：若干分钟后再次强提醒 */
  snooze(minutes: number = 5): void {
    const now = this.now()
    if (!this.childId) return
    const flags = readFlags(this.childId, now)
    const mins = Math.max(1, Math.round(Number(minutes) || 5))
    writeFlags(this.childId, now, {
      ...flags,
      hard: true,
      snoozeUntil: now + mins * EYE_MINUTE_MS,
    })
  }
}

/** 全局单例：App 生命周期驱动，页面不各自建定时器 */
export const eyeTracker = new EyeTracker()
