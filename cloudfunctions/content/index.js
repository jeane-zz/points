/**
 * 内容云函数 —— 只读下发静态学习内容，与家庭业务数据完全隔离。
 *
 * 集合：hanziCards、pinyinCards（全局只读，不带 familyId；权限「仅云函数可读写」）
 * 入参：
 *   { action: 'getHanziCards', chars: string[] }（单次最多 24 字）
 *   { action: 'getPinyinCards', ids: string[] }（单次最多 24 条）
 * 出参：{ ok: true, data: { cards: object[], collectionMissing?: boolean } }
 *      | { ok: false, error: string }
 *
 * 字序/分级由本地词表决定；本函数只按主键返回详卡内容。
 * 客户端首次加载后写本地缓存，后续翻卡零网络请求（需求规格 4.2-4 / 9.1-C）。
 */
const cloud = require('wx-server-sdk')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

const MAX_ITEMS = 24
const ACTIONS = {
  getHanziCards: {
    collection: 'hanziCards',
    key: 'char',
    param: 'chars',
    pick: (doc) => ({
      char: doc.char,
      pinyin: doc.pinyin || '',
      meaning: doc.meaning || '',
      example: doc.example || '',
      words: Array.isArray(doc.words) ? doc.words : [],
      emoji: doc.emoji || '',
    }),
  },
  getPinyinCards: {
    collection: 'pinyinCards',
    key: 'id',
    param: 'ids',
    pick: (doc) => ({
      id: doc.id,
      level: doc.level,
      main: doc.main || '',
      tip: doc.tip || '',
      example: doc.example || '',
      speakText: doc.speakText || doc.example || '',
      words: Array.isArray(doc.words) ? doc.words : [],
    }),
  },
}

const ok = (data) => ({ ok: true, data })
const fail = (error) => ({ ok: false, error })

exports.main = async (event) => {
  const { action } = event || {}
  const spec = ACTIONS[action]
  if (!spec) return fail(`未知 action: ${action}`)

  const keys = event[spec.param]
  if (!Array.isArray(keys) || keys.length === 0) return ok({ cards: [] })
  if (keys.length > MAX_ITEMS) return fail(`单次最多查询 ${MAX_ITEMS} 条`)

  const unique = Array.from(new Set(
    keys.filter((k) => typeof k === 'string' && k.length > 0)
  ))
  if (!unique.length) return ok({ cards: [] })

  try {
    const res = await db.collection(spec.collection)
      .where({ [spec.key]: _.in(unique) })
      .limit(MAX_ITEMS)
      .get()
    return ok({ cards: (res.data || []).map(spec.pick) })
  } catch (err) {
    const msg = (err && (err.errMsg || err.message)) || ''
    // 集合尚未创建：返回空列表并标记，客户端降级用本地词表，不影响翻卡
    if (/collection|not exist|does not exist/i.test(msg)) {
      return ok({ cards: [], collectionMissing: true })
    }
    return fail(msg || '内容读取失败')
  }
}
