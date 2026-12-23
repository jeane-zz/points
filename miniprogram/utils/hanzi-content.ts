/**
 * 汉字闪卡内容加载器：本地字序（wordbank.ts）+ 云端详卡（hanziCards 集合）+ 本地缓存。
 * 首次加载经 content 云函数按天取 8 字详卡并写缓存；后续翻卡零网络请求（需求规格 4.2-4）。
 * 不写任何家庭业务数据、不计分、不挂钩打卡。
 */
import { HANZI_CARDS, HanziCard } from '../components/hanzi-flashcard/cards'
import { getLearningDay } from '../components/hanzi-flashcard/wordbank'

export const HANZI_CONTENT_VERSION = 'v4'
const CACHE_PREFIX = `hanzi:day:${HANZI_CONTENT_VERSION}:`

const SEED_BY_CHAR = new Map<string, HanziCard>(
  HANZI_CARDS.map((card) => [card.char, card])
)

/** 本地兜底卡：已有详卡直接用，其余字保留字 + 空字段（可 TTS 朗读） */
export function makeFallbackCard(char: string): HanziCard {
  const seed = SEED_BY_CHAR.get(char)
  return seed ? { ...seed } : { char, pinyin: '', meaning: '', example: '', words: [], emoji: '' }
}

interface ContentResponse {
  ok: boolean
  data?: { cards?: HanziCard[]; collectionMissing?: boolean }
  error?: string
}

/** 命中本地缓存返回卡片数组，未命中返回 null */
export function getCachedHanziCards(day: number): HanziCard[] | null {
  try {
    const stored = wx.getStorageSync(`${CACHE_PREFIX}${day}`)
    if (!Array.isArray(stored) || !stored.length) return null
    return stored as HanziCard[]
  } catch (e) {
    return null
  }
}

/** 内容版本升级时清理旧缓存 */
export function clearHanziContentCache(): void {
  try {
    const info = wx.getStorageInfoSync()
    ;(info.keys || []).forEach((key) => {
      if (key.indexOf('hanzi:day:') === 0) wx.removeStorageSync(key)
    })
  } catch (e) {
    // 存储不可用则忽略
  }
}

/** 取某天闪卡：本地缓存优先 → 云端详卡 + 写缓存 → 失败降级本地种子卡 */
export async function loadHanziCards(day: number, perDay = 8): Promise<HanziCard[]> {
  const chars = getLearningDay(day, perDay)
  if (!chars.length) return []

  const cached = getCachedHanziCards(day)
  if (cached) return cached

  const fallback = chars.map(makeFallbackCard)
  if (!wx.cloud) return fallback

  try {
    const res = await wx.cloud.callFunction({
      name: 'content',
      data: { action: 'getHanziCards', chars },
    })
    const result = res.result as ContentResponse | undefined
    if (!result || !result.ok || !Array.isArray(result.data?.cards)) {
      return fallback
    }
    const remote = new Map<string, HanziCard>(
      (result.data.cards || []).map((card) => [card.char, card])
    )
    const cards = fallback.map((card) => remote.get(card.char) || card)
    try {
      wx.setStorageSync(`${CACHE_PREFIX}${day}`, cards)
    } catch (e) {
      // 缓存写入失败不影响本次展示
    }
    return cards
  } catch (e) {
    // 离线 / 云函数不可用 / 集合未创建：降级本地种子卡，翻卡与朗读不中断
    return fallback
  }
}

/** 静默预拉次日内容（不阻塞当前翻卡） */
export function prefetchHanziCards(day: number, perDay = 8): void {
  if (getCachedHanziCards(day)) return
  void loadHanziCards(day, perDay)
}
