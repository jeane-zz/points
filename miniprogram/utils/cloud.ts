import { makeAppError, toAppError } from './error'

interface DbResult<T> {
  ok: boolean
  data?: T
  error?: string
}

// 统一调用云函数 db；失败时 reject 结构化 AppError（带 code），调用方用 reportError/toastError 提示
export function callDb<T>(action: string, payload: Record<string, unknown> = {}): Promise<T> {
  return new Promise((resolve, reject) => {
    wx.cloud.callFunction({
      name: 'db',
      data: Object.assign({ action }, payload),
      success: (res) => {
        const result = res.result as DbResult<T> | undefined
        if (result && result.ok) {
          resolve(result.data as T)
        } else {
          reject(toAppError((result && result.error) || '请求失败'))
        }
      },
      fail: (err) => reject(makeAppError('NETWORK', (err && err.errMsg) || '网络错误', err)),
    })
  })
}
