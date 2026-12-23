/**
 * 汉字闪卡内容加载器：本地字序（wordbank.ts 全量连续序列）+ 云端详卡（hanziCards 集合）+ 本地缓存。
 * 闪卡不按「第几天」绑卡，只按连续序列位置切成每 8 字一组做加载/缓存分片；
 * 首次用到某分片时经 content 云函数取详卡并写缓存，之后翻卡零网络请求（需求规格 4.2-4）。
 * 不写任何家庭业务数据、不计分、不挂钩打卡。
 */
import { HANZI_CARDS, HanziCard } from '../components/hanzi-flashcard/cards'
import { HANZI_LEARNING_ORDER } from '../components/hanzi-flashcard/wordbank'

export const HANZI_CONTENT_VERSION = 'v5'
export const HANZI_CHUNK_SIZE = 8
const CACHE_PREFIX = `hanzi:chunk:${HANZI_CONTENT_VERSION}:`

const SEED_BY_CHAR = new Map<string, HanziCard>(
  HANZI_CARDS.map((card) => [card.char, card])
)

/** 字 → 分片下标（按由易到难连续序列每 8 字一片） */
const CHAR_CHUNK = new Map<string, number>()
HANZI_LEARNING_ORDER.forEach((char, index) => {
  if (!CHAR_CHUNK.has(char)) CHAR_CHUNK.set(char, Math.floor(index / HANZI_CHUNK_SIZE))
})

/** 本地兜底卡：已有详卡直接用，其余字保留字 + 空字段（可 TTS 朗读） */
export function makeFallbackCard(char: string): HanziCard {
  const seed = SEED_BY_CHAR.get(char)
  return seed ? { ...seed } : { char, pinyin: '', meaning: '', example: '', words: [], emoji: '' }
}

/** 取某分片包含的字（按连续学习序列，仅作加载分片用，不绑定「第几天」） */
export function getChunkChars(chunk: number): string[] {
  const start = Math.max(0, Math.floor(chunk)) * HANZI_CHUNK_SIZE
  return HANZI_LEARNING_ORDER.slice(start, start + HANZI_CHUNK_SIZE)
}

interface ContentResponse {
  ok: boolean
  data?: { cards?: HanziCard[]; collectionMissing?: boolean }
  error?: string
}

/** 命中本地缓存的分片返回卡片数组，未命中返回 null */
export function getCachedHanziChunk(chunk: number): HanziCard[] | null {
  try {
    const stored = wx.getStorageSync(`${CACHE_PREFIX}${chunk}`)
    if (!Array.isArray(stored) || !stored.length) return null
    return stored as HanziCard[]
  } catch (e) {
    return null
  }
}

/** 内容版本升级时清理旧缓存（含旧版按天缓存键） */
export function clearHanziContentCache(): void {
  try {
    const info = wx.getStorageInfoSync()
    ;(info.keys || []).forEach((key) => {
      if (key.indexOf('hanzi:day:') === 0 || key.indexOf('hanzi:chunk:') === 0) {
        wx.removeStorageSync(key)
      }
    })
  } catch (e) {
    // 存储不可用则忽略
  }
}

/** 取某分片详卡：本地缓存优先 → 云端详卡 + 写缓存 → 失败降级本地种子卡 */
export async function loadHanziChunk(chunk: number): Promise<HanziCard[]> {
  const chars = getChunkChars(chunk)
  if (!chars.length) return []

  const cached = getCachedHanziChunk(chunk)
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
      wx.setStorageSync(`${CACHE_PREFIX}${chunk}`, cards)
    } catch (e) {
      // 缓存写入失败不影响本次展示
    }
    return cards
  } catch (e) {
    // 离线 / 云函数不可用 / 集合未创建：降级本地种子卡，翻卡与朗读不中断
    return fallback
  }
}

function findInChunk(cards: HanziCard[], char: string): HanziCard | undefined {
  return cards.find((card) => card.char === char)
}

/**
 * 同步读取任意字组的详卡（仅当涉及的分片全部已缓存时返回数组，否则返回 null）。
 * 用于命中缓存时零网络请求、零占位闪烁。
 */
export function getCachedHanziCardsForChars(chars: string[]): HanziCard[] | null {
  const result: HanziCard[] = []
  const chunkCache = new Map<number, HanziCard[] | null>()
  for (const char of chars) {
    const chunk = CHAR_CHUNK.get(char)
    if (chunk === undefined) {
      result.push(makeFallbackCard(char))
      continue
    }
    let cards = chunkCache.get(chunk)
    if (cards === undefined) {
      cards = getCachedHanziChunk(chunk)
      chunkCache.set(chunk, cards)
    }
    if (!cards) return null
    result.push(findInChunk(cards, char) || makeFallbackCard(char))
  }
  return result
}

/**
 * 按任意字组取详卡：按字所在分片合并加载（已缓存分片不发请求），
 * 返回顺序与传入字序一致；失败时降级本地种子/占位卡。
 */
export async function loadHanziCardsForChars(chars: string[]): Promise<HanziCard[]> {
  if (!chars.length) return []
  const chunkIds = new Set<number>()
  chars.forEach((char) => {
    const chunk = CHAR_CHUNK.get(char)
    if (chunk !== undefined) chunkIds.add(chunk)
  })
  const byChunk = new Map<number, Map<string, HanziCard>>()
  await Promise.all(
    Array.from(chunkIds).map(async (chunk) => {
      const cards = await loadHanziChunk(chunk)
      byChunk.set(chunk, new Map(cards.map((card) => [card.char, card])))
    })
  )
  return chars.map((char) => {
    const chunk = CHAR_CHUNK.get(char)
    if (chunk === undefined) return makeFallbackCard(char)
    const found = byChunk.get(chunk)?.get(char)
    return found || makeFallbackCard(char)
  })
}
