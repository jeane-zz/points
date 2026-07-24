// 通用印刷体 OCR 云函数（A 方案：微信 OCR 开放接口，无需密钥）。
// 入参：{ fileID }  小程序先把图片上传到云存储拿到 fileID 再传进来。
// 出参：{ ok, lines, text } 或 { ok:false, error }
//
// 依赖小程序具备 ocr.printedText 接口权限（部分个人主体类目不可用，
// 不可用时会返回错误码，前端据此提示改用手动录入）。
const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

exports.main = async (event) => {
  const { fileID } = event || {}
  if (!fileID) {
    return { ok: false, error: '缺少 fileID' }
  }

  try {
    const res = await cloud.openapi.ocr.printedText({ imgUrl: fileID })
    const items = (res && res.items) || []
    const lines = items
      .map((it) => (it && typeof it.text === 'string' ? it.text.trim() : ''))
      .filter(Boolean)
    return { ok: true, lines, text: lines.join('\n') }
  } catch (err) {
    return {
      ok: false,
      error: (err && (err.errMsg || err.message)) || 'OCR 调用失败',
      errCode: err && err.errCode,
    }
  }
}
