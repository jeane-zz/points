/**
 * TTS 云函数 — 调用免费 TTS API，返回 base64 音频。
 * 无需任何 API Key，零配置即可使用。
 *
 * 入参：{ content: string, lang: 'zh_CN' | 'en_US' }
 * 出参：{ ok: true, audioBase64: string } | { ok: false, error: string }
 */
const cloud = require('wx-server-sdk')
const https = require('https')
const { URL } = require('url')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })

/**
 * 发起 HTTPS GET 请求，返回 Buffer
 */
function httpGet(urlStr) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(urlStr)
    const req = https.get(
      {
        hostname: parsed.hostname,
        path: parsed.pathname + parsed.search,
        port: 443,
        headers: {
          'User-Agent': 'Mozilla/5.0',
          'Accept': '*/*',
        },
      },
      (res) => {
        // 处理重定向
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          return httpGet(res.headers.location).then(resolve, reject)
        }
        const chunks = []
        res.on('data', (chunk) => chunks.push(chunk))
        res.on('end', () => resolve(Buffer.concat(chunks)))
        res.on('error', reject)
      }
    )
    req.on('error', reject)
    req.setTimeout(10000, () => {
      req.destroy()
      reject(new Error('TTS 请求超时'))
    })
  })
}

/**
 * 语言 → 语种短码 & 语速 & 音色参数
 */
const LANG_CONFIG = {
  zh_CN: {
    lan: 'zh',
    spd: 3,   // 稍慢
  },
  en_US: {
    lan: 'en',
    spd: 2,
  },
}

/**
 * 调用免费 TTS 服务获取音频
 */
async function fetchTts(text, lang) {
  const config = LANG_CONFIG[lang] || LANG_CONFIG.zh_CN
  const lan = config.lan
  const spd = config.spd

  // 方案1: 百度翻译 TTS（免费，国内可用）
  // URL 格式: https://fanyi.baidu.com/gettts?lan={zh|en}&text=xxx&spd=3&source=web
  const url = `https://fanyi.baidu.com/gettts?lan=${lan}&text=${encodeURIComponent(text)}&spd=${spd}&source=web`
  
  const audioBuffer = await httpGet(url)
  
  if (!audioBuffer || audioBuffer.length < 100) {
    throw new Error('TTS 返回音频数据异常，请重试')
  }

  // 检查是否为错误响应（百度 TTS 出错返回 JSON）
  const header = audioBuffer.slice(0, 10).toString()
  if (header.startsWith('{') || header.startsWith('<!')) {
    throw new Error('TTS 服务暂不可用，请稍后重试')
  }

  return audioBuffer.toString('base64')
}

// ==================== 云函数入口 ====================

exports.main = async (event) => {
  const { content, lang } = event || {}
  if (!content || typeof content !== 'string' || !content.trim()) {
    return { ok: false, error: '缺少朗读内容' }
  }
  if (!['zh_CN', 'en_US'].includes(lang)) {
    return { ok: false, error: `不支持的语言: ${lang}` }
  }

  // 限制文本长度
  const text = content.trim().slice(0, 300)
  if (!text) {
    return { ok: false, error: '朗读内容为空' }
  }

  try {
    const audioBase64 = await fetchTts(text, lang)
    return { ok: true, audioBase64 }
  } catch (err) {
    console.error('[tts] 调用异常:', err)
    return { ok: false, error: err.message || 'TTS 调用失败' }
  }
}
