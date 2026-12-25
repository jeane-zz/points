/**
 * 拼音内容加载器：本地四级词序（pinyin-bank.ts）+ 云端详卡（pinyinCards 集合）+ 本地缓存。
 * 首次加载经 content 云函数按批取卡片并写缓存；后续翻卡零网络请求。
 * 不写任何家庭业务数据、不计分、不挂钩打卡。
 */
import { PINYIN_BANK, PinyinCard } from '../components/pinyin-flashcard/pinyin-bank'
import { FlashcardItem } from '../components/flashcard-engine/types'
import { pinyinAudio } from './pinyin-audio'

export const PINYIN_CONTENT_VERSION = 'v1'
export const PINYIN_BATCH_SIZE = 8
const CACHE_PREFIX = `pinyin:batch:${PINYIN_CONTENT_VERSION}:`

/** 按批取本地词序 */
export function getPinyinBatch(batch: number): PinyinCard[] {
  const start = (Math.max(1, batch) - 1) * PINYIN_BATCH_SIZE
  if (start >= PINYIN_BANK.length) return []
  return PINYIN_BANK.slice(start, start + PINYIN_BATCH_SIZE)
}

/** 声母、韵母、整体认读正面只用本地录音。四声和拼读保留原朗读文本。 */
export function toFlashcardItem(card: PinyinCard): FlashcardItem {
  const frontAudio = pinyinAudio(card.id)
  return {
    id: card.id,
    front: { main: card.main },
    back: {
      pinyin: card.main,
      main: card.example,
      meaning: card.tip,
      words: card.words,
    },
    ...(frontAudio ? { frontAudio } : { speakText: card.speakText }),
  }
}

export function toFlashcardItems(cards: PinyinCard[]): FlashcardItem[] {
  return cards.map(toFlashcardItem)
}

interface ContentResponse {
  ok: boolean
  data?: { cards?: PinyinCard[]; collectionMissing?: boolean }
  error?: string
}

/** 命中本地缓存返回卡片数组，未命中返回 null */
export function getCachedPinyinCards(batch: number): PinyinCard[] | null {
  try {
    const stored = wx.getStorageSync(`${CACHE_PREFIX}${batch}`)
    if (!Array.isArray(stored) || !stored.length) return null
    return stored as PinyinCard[]
  } catch (e) {
    return null
  }
}

/** 内容版本升级时清理旧缓存 */
export function clearPinyinContentCache(): void {
  try {
    const info = wx.getStorageInfoSync()
    ;(info.keys || []).forEach((key) => {
      if (key.indexOf('pinyin:batch:') === 0) wx.removeStorageSync(key)
    })
  } catch (e) {
    // 存储不可用则忽略
  }
}

/** 取某批卡片：本地缓存优先 → 云端详卡 + 写缓存 → 失败降级本地词表 */
export async function loadPinyinCards(batch: number): Promise<PinyinCard[]> {
  const fallback = getPinyinBatch(batch)
  if (!fallback.length) return []

  const cached = getCachedPinyinCards(batch)
  if (cached) return cached
  if (!wx.cloud) return fallback

  try {
    const res = await wx.cloud.callFunction({
      name: 'content',
      data: { action: 'getPinyinCards', ids: fallback.map((c) => c.id) },
    })
    const result = res.result as ContentResponse | undefined
    if (!result || !result.ok || !Array.isArray(result.data?.cards)) {
      return fallback
    }
    const remote = new Map<string, PinyinCard>(
      (result.data.cards || []).map((card) => [card.id, card])
    )
    const cards = fallback.map((card) => remote.get(card.id) || card)
    try {
      wx.setStorageSync(`${CACHE_PREFIX}${batch}`, cards)
    } catch (e) {
      // 缓存写入失败不影响本次展示
    }
    return cards
  } catch (e) {
    // 离线 / 云函数不可用 / 集合未创建：降级本地词表，翻卡不中断
    return fallback
  }
}

/** 静默预拉下一批内容（不阻塞当前翻卡） */
export function prefetchPinyinCards(batch: number): void {
  if (getCachedPinyinCards(batch)) return
  void loadPinyinCards(batch)
}
