interface DbResult<T> {
  ok: boolean
  data?: T
  error?: string
}

// 统一调用云函数 db；失败抛错，调用方负责 catch 提示
export function callDb<T>(action: string, payload: Record<string, unknown> = {}): Promise<T> {
  return new Promise((resolve, reject) => {
    wx.cloud.callFunction({
      name: 'db',
      data: Object.assign({ action }, payload),
      success: (res) => {
        const result = res.result as DbResult<T>
        if (result && result.ok) {
          resolve(result.data as T)
        } else {
          reject(new Error((result && result.error) || '请求失败'))
        }
      },
      fail: (err) => reject(new Error(err.errMsg || '网络错误')),
    })
  })
}
