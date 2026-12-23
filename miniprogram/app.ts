import { initStorage, loadFamily, loadConfig, getMyJoinRequest, getCurrentUserId, isConfigReady } from './utils/data'
import { initSfx, pauseBgm, resumeBgm } from './utils/sfx'
import { reportError } from './utils/error'
import { clearHanziContentCache } from './utils/hanzi-content'
import { eyeTracker, getEyeThresholds, EyeReminderLevel } from './utils/eye-time'

// 用眼强提醒：需主动确认；「再玩 5 分钟」要二次确认（规格 3.12）
function handleEyeReminder(level: EyeReminderLevel): void {
  if (level === 'soft') {
    wx.showToast({ title: '休息一下眼睛，看看远处', icon: 'none', duration: 4000 })
    return
  }
  const hardMin = getEyeThresholds().hardMin
  wx.showModal({
    title: '休息提醒',
    content: `今天已经使用小程序 ${hardMin} 分钟，建议休息一下`,
    confirmText: '好的，休息',
    cancelText: '再玩 5 分钟',
    success: (res) => {
      if (res.confirm) {
        eyeTracker.acknowledgeHard()
        wx.showToast({ title: '好的，休息一下眼睛吧', icon: 'none', duration: 2500 })
        return
      }
      wx.showModal({
        title: '再玩 5 分钟？',
        content: '眼睛需要休息，确定只再玩 5 分钟吗？',
        confirmText: '就 5 分钟',
        cancelText: '好的，休息',
        success: (res2) => {
          if (res2.confirm) eyeTracker.snooze(5)
          else eyeTracker.acknowledgeHard()
        },
      })
    },
  })
}

// 云开发环境 ID（OCR / db 等云函数依赖）
export const CLOUD_ENV = 'cloud1-d1gqdf46jde894b38'

App<IAppOption>({
  globalData: {},

  // config 就绪信号：页面在 onShow 里 `await getApp().ready` 后再拉数据，
  // 避免 bootstrap 异步解析家庭/config 期间页面读到空数据。
  ready: Promise.resolve(),
  _resolveReady: (() => {}) as () => void,
  // 从分享卡片打开时带入的邀请码（未加入家庭则自动加入，修改点 3/4）
  _pendingInviteCode: '',

  onLaunch(options?: WechatMiniprogram.App.LaunchShowOption) {
    initStorage()
    initSfx()
    clearHanziContentCache()
    eyeTracker.setChildResolver(() => (isConfigReady() ? getCurrentUserId() : ''))
    eyeTracker.setHandler(handleEyeReminder)

    const code = options && options.query && options.query.inviteCode
    if (code) this._pendingInviteCode = code

    if (wx.cloud) {
      wx.cloud.init({ env: CLOUD_ENV, traceUser: true })
    }

    const logs = wx.getStorageSync('logs') || []
    logs.unshift(Date.now())
    wx.setStorageSync('logs', logs)

    this.ready = new Promise<void>((resolve) => {
      this._resolveReady = resolve
    })
    this.setupUpdateManager()
    // 全局兜底：未捕获的 Promise rejection 统一收敛到 reportError，杜绝静默失败
    if (wx.onUnhandledRejection) {
      wx.onUnhandledRejection((res) => reportError(res.reason))
    }
    this.bootstrap()
  },

  // 版本更新：部署新版本后，微信默认会继续用缓存的旧代码包，
  // 直到用户杀进程冷重启才换上新代码（即「线上版本总显示缓存」）。
  // 用 UpdateManager 在后台检测到新版后主动提示重启，免去手动重启。
  setupUpdateManager() {
    if (!wx.getUpdateManager) return
    const updateManager = wx.getUpdateManager()
    updateManager.onCheckForUpdate((res) => {
      console.log('[update] 检测到新版本:', res.hasUpdate)
    })
    updateManager.onUpdateReady(() => {
      wx.showModal({
        title: '更新提示',
        content: '发现新版本，重启后即刻生效～',
        confirmText: '立即重启',
        success: (res) => {
          if (res.confirm) updateManager.applyUpdate()
        },
      })
    })
    updateManager.onUpdateFailed(() => {
      wx.showModal({
        title: '更新失败',
        content: '新版本下载失败，请退出小程序后重新打开',
        showCancel: false,
      })
    })
  },

  // 切后台暂停背景音与用眼计时，回前台续播、续算（规格 3.12）
  onHide() {
    pauseBgm()
    eyeTracker.pause()
  },

  onShow() {
    resumeBgm()
    eyeTracker.resume()
  },

  markReady() {
    this._resolveReady()
  },

  // 全局同步异常记录（原始信息），便于 DevTools 排查
  onError(msg: string) {
    console.error('[global-error]', msg)
  },

  async bootstrap() {
    try {
      console.log('[bootstrap] loadFamily start')
      const ctx = await loadFamily()
      console.log('[bootstrap] loadFamily result:', JSON.stringify(ctx))
      // B21 无 home 且无 spectating：先查待审核，再区分分享进入 / 全新用户
      if (!ctx) {
        try {
          const pending = await getMyJoinRequest()
          if (pending) {
            wx.reLaunch({ url: '/pages/join/join?mode=pending' })
            return
          }
        } catch (e) {
          console.error('getMyJoinRequest failed', e)
        }
        // 来自分享卡片：交给 landing 页处理（预选/三按钮），不在此覆盖
        if (this._pendingInviteCode) return
        wx.reLaunch({ url: '/pages/family/family' })
        return
      }
      // B22 有 home 或 spectating：loadFamily 已重算 active，重载 config 后 markReady
      console.log('[bootstrap] loadConfig start')
      try {
        await loadConfig(ctx.familyId)
      } catch (e) {
        console.warn('[bootstrap] loadConfig failed, retrying once...', e)
        try {
          await new Promise((r) => setTimeout(r, 2000))
          await loadConfig(ctx.familyId)
        } catch (e2) {
          console.error('[bootstrap] loadConfig retry also failed', e2)
          wx.showModal({
            title: '数据加载失败',
            content: '网络异常，已使用本地缓存数据，部分功能可能不可用',
            showCancel: false,
          })
        }
      }
      console.log('[bootstrap] markReady')
      this.markReady()
      eyeTracker.resume()
    } catch (e) {
      console.error('[bootstrap] fatal error', e)
      // 优先给用户友好的重试提示，而不是直接踢到家庭页
      wx.showModal({
        title: '加载失败',
        content: '请检查网络后重试',
        showCancel: false,
        success: () => {
          wx.reLaunch({ url: '/pages/family/family' })
        },
      })
    }
  },
})
