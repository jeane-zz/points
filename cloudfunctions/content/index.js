/**
 * 内容云函数 —— 只读下发汉字闪卡详卡，与家庭业务数据完全隔离。
 *
 * 集合：hanziCards（全局只读，不带 familyId；权限「仅云函数可读写」）
 * 入参：{ action: 'getHanziCards', chars: string[] }（单次最多 24 字）
 * 出参：{ ok: true, data: { cards: HanziCard[], collectionMissing?: boolean } }
 *      | { ok: false, error: string }
 *
 * 字序/档位由本地 wordbank.ts 决定；本函数只按字返回拼音/释义/组词/配图。
 * 客户端首次加载后写本地缓存，后续翻卡零网络请求（需求规格 4.2-4 / 9.1-C）。
 */
const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

const COLLECTION = 'hanziCards'
const MAX_CHARS = 24

const ok = (data) => ({ ok: true, data })
const fail = (error) => ({ ok: false, error })

exports.main = async (event) => {
  const { action, chars } = event || {}
  if (action !== 'getHanziCards') return fail(`未知 action: ${action}`)
  if (!Array.isArray(chars) || chars.length === 0) return ok({ cards: [] })
  if (chars.length > MAX_CHARS) return fail(`单次最多查询 ${MAX_CHARS} 字`)

  const unique = Array.from(new Set(
    chars.filter((c) => typeof c === 'string' && c.length === 1)
  ))
  if (!unique.length) return ok({ cards: [] })

  try {
    const res = await db.collection(COLLECTION).where({ char: _.in(unique) }).limit(MAX_CHARS).get()
    const cards = (res.data || []).map((doc) => ({
      char: doc.char,
      pinyin: doc.pinyin || '',
      meaning: doc.meaning || '',
      example: doc.example || '',
      words: Array.isArray(doc.words) ? doc.words : [],
      emoji: doc.emoji || '',
    }))
    return ok({ cards })
  } catch (err) {
    const msg = (err && (err.errMsg || err.message)) || ''
    // 集合尚未创建：返回空列表并标记，客户端降级用本地种子卡，不影响翻卡
    if (/collection|not exist|does not exist/i.test(msg)) {
      return ok({ cards: [], collectionMissing: true })
    }
    return fail(msg || '内容读取失败')
  }
}
