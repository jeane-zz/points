// 系统错误处理：结构化错误模型 + 前端分类 + 统一用户提示。
// 云函数 db 的 fail(error) 只返回纯文本中文，错误分类在此处依据已知文案完成（云函数不改）。

export type ErrorCode = 'NETWORK' | 'AUTH' | 'NO_FAMILY' | 'BIZ' | 'UNKNOWN'

export interface AppError {
  code: ErrorCode
  message: string // 用于展示的文案；BIZ 即服务端原文
  cause?: unknown // 原始错误，便于 DevTools 排查
}

// 把云函数返回的 error 文本（或任意错误信息）映射到 ErrorCode。
// 匹配顺序即优先级：命中即返回。
export function classify(message: string): ErrorCode {
  const m = message || ''
  if (m.indexOf('无法获取用户身份') >= 0) return 'AUTH'
  if (
    m.indexOf('尚未加入家庭') >= 0 ||
    m.indexOf('未指定家庭') >= 0 ||
    m.indexOf('无权访问该家庭') >= 0 ||
    m.indexOf('你并非该家庭围观者') >= 0
  ) {
    return 'NO_FAMILY'
  }
  if (m.indexOf('未知 action') >= 0 || m.indexOf('云函数执行失败') >= 0 || m === '') return 'UNKNOWN'
  // 传输层失败：wx.cloud.callFunction 的 fail 文案（含 ocr.ts 未捕获的传输失败）
  if (/cloud\.callFunction|network|timeout|request:fail|invokeFunction/i.test(m)) return 'NETWORK'
  // 其余（业务校验友好中文，如「已加入该家庭」「仅管理员可操作」）按 BIZ 展示原文
  return 'BIZ'
}

export function makeAppError(code: ErrorCode, message: string, cause?: unknown): AppError {
  return { code, message, cause }
}

export function isAppError(e: unknown): e is AppError {
  return (
    typeof e === 'object' &&
    e !== null &&
    typeof (e as AppError).code === 'string' &&
    typeof (e as AppError).message === 'string'
  )
}

// 把任意被 reject/throw 的值归一化为 AppError，保留原始文案。
export function toAppError(e: unknown): AppError {
  if (isAppError(e)) return e
  const msg = e as { message?: string } | null
  const raw = typeof e === 'string' ? e : (msg != null ? msg.message || String(e) : String(e))
  return makeAppError(classify(raw), raw, e)
}

// 统一友好文案（仅 NETWORK / AUTH / UNKNOWN 需要；BIZ 直接用服务端原文）
const FRIENDLY: Partial<Record<ErrorCode, string>> = {
  NETWORK: '网络不给力，请检查网络后重试',
  AUTH: '登录状态异常，请重新打开小程序',
  UNKNOWN: '出错了，请稍后重试',
}

export function friendlyMessage(e: unknown): string {
  const ae = toAppError(e)
  if (ae.code === 'BIZ' || ae.code === 'NO_FAMILY') return ae.message
  return FRIENDLY[ae.code] || ae.message
}

// 统一的用户提示出口。
// - NO_FAMILY：弹 modal 引导回家庭页（用户可取消）
// - 其余：icon:'none' 的 toast
export function toastError(e: unknown): void {
  const ae = toAppError(e)
  if (ae.code === 'NO_FAMILY') {
    wx.showModal({
      title: '提示',
      content: '请先加入或创建一个家庭',
      confirmText: '去家庭页',
      showCancel: true,
      success: (r) => {
        if (r.confirm) wx.reLaunch({ url: '/pages/family/family' })
      },
    })
    return
  }
  wx.showToast({ title: friendlyMessage(ae), icon: 'none' })
}

// 记录 + 提示：页面 catch、全局兜底都用它。
export function reportError(e: unknown): void {
  const ae = toAppError(e)
  console.error('[app-error]', ae.code, ae.message, ae.cause != null ? ae.cause : '')
  toastError(ae)
}
