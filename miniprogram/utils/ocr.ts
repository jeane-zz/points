// 食谱图片 OCR（需求 3.2）—— A 方案：云开发 + 微信 OCR 开放接口。
// 流程：把临时图片上传到云存储拿 fileID → 调用 ocr 云函数 → 返回多行文本，
// 再交给 data.ts 的 parseWeeklyMenuText 解析。识别失败时 reject，调用方退回手动录入。

function uploadTempFile(tempFilePath: string): Promise<string> {
  const ext = (tempFilePath.match(/\.(\w+)$/) || [, 'jpg'])[1]
  // 用时间戳+随机数避免文件名碰撞
  const cloudPath = `ocr/${Date.now()}-${Math.floor(Math.random() * 1e6)}.${ext}`
  return new Promise((resolve, reject) => {
    wx.cloud.uploadFile({
      cloudPath,
      filePath: tempFilePath,
      success: (res) => {
        if (res && res.fileID) {
          resolve(res.fileID)
        } else {
          // 上传接口回调成功但没拿到 fileID（异常情况），显式报错而非传空值
          reject(new Error('图片上传失败：未获取到 fileID'))
        }
      },
      fail: (err) => {
        // 把云存储上传的真实报错带出来，便于定位（权限/环境/网络）
        console.error('uploadFile fail', err)
        reject(new Error(`图片上传失败：${(err && err.errMsg) || '未知错误'}`))
      },
    })
  })
}

// 识别一张图片，返回拼好的多行文本（供 parseWeeklyMenuText 使用）。
// 识别不可用或失败时 reject，调用方应退回手动录入。
export async function recognizeImage(tempFilePath: string): Promise<string> {
  if (!wx.cloud) {
    throw new Error('云开发不可用，请手动录入食谱文本')
  }
  const fileID = await uploadTempFile(tempFilePath)

  const res: any = await wx.cloud.callFunction({
    name: 'ocr',
    data: { fileID },
  })
  const result = res && res.result
  if (!result || !result.ok) {
    const err = (result && result.error) || '识别失败，请手动录入'
    throw new Error(err)
  }
  if (!result.text || !result.text.trim()) {
    throw new Error('未识别到文字，请换一张更清晰的图片或手动录入')
  }
  return result.text as string
}
