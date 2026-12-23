// 汉字闪卡适配层：由易到难 1078 字连续学习队列 + 云端详卡，映射为通用闪卡引擎的卡面。
// 翻卡 / 朗读 / 认识不认识 / 掌握度与批量提交均复用 components/flashcard-engine。
// 自由翻卡：不按「第几天」绑定，也不限定每天必须学几个；队列只按掌握度取到期复习与未学新字，
// 每批 8 字仅作为分批加载大小，随翻随加载，想翻多少翻多少。
// 详卡经 content 云函数读取并本地缓存，首次加载后翻卡零网络请求；不写打卡、不计积分。
import { HanziCard } from './cards'
import {
  makeFallbackCard,
  getCachedHanziCardsForChars,
  loadHanziCardsForChars,
} from '../../utils/hanzi-content'
import { prefetchTts } from '../../utils/tts'
import { getCurrentUserId, isConfigReady } from '../../utils/data'
import { getLocalMastery } from '../../utils/mastery'
import { pickNextBatch, HANZI_FLASHCARD_BATCH } from './schedule'
import { FlashcardItem } from '../flashcard-engine/types'

const TITLE = '汉字闪卡 · 自由翻卡'

interface FlashRuntime {
  deck: HanziCard[]
  /** 本次会话已经取进过牌堆的字，避免重复取回 */
  loaded: Set<string>
  detached: boolean
  preheatTimers: ReturnType<typeof setTimeout>[]
}

const runtimeByInstance = new WeakMap<object, FlashRuntime>()

function runtimeOf(instance: object): FlashRuntime {
  let runtime = runtimeByInstance.get(instance)
  if (!runtime) {
    runtime = { deck: [], loaded: new Set<string>(), detached: false, preheatTimers: [] }
    runtimeByInstance.set(instance, runtime)
  }
  return runtime
}

// 数字键帽 emoji（1️⃣ 等）在卡面过抢眼，汉字卡改为纯汉字展示
function displayEmoji(emoji: string): string {
  return emoji && emoji.indexOf('\u20e3') >= 0 ? '' : emoji
}

function toFlashcardItem(card: HanziCard): FlashcardItem {
  const emoji = displayEmoji(card.emoji)
  return {
    id: card.char,
    front: { emoji, main: card.char },
    back: {
      emoji,
      pinyin: card.pinyin,
      main: card.char,
      meaning: card.meaning,
      example: card.example,
      words: card.words,
    },
    speakText: card.char,
  }
}

function toItems(cards: HanziCard[]): FlashcardItem[] {
  return cards.map(toFlashcardItem)
}

Component({
  data: {
    items: [] as FlashcardItem[],
    title: TITLE,
    childId: '',
    moduleId: 'hanzi',
    hasMore: true,
  },

  lifetimes: {
    attached() {
      const runtime = runtimeOf(this as unknown as object)
      runtime.deck = []
      runtime.loaded = new Set<string>()
      runtime.detached = false
      this.setData({
        childId: isConfigReady() ? getCurrentUserId() : '',
      })
      this.appendNextBatch()
    },
    detached() {
      const runtime = runtimeOf(this as unknown as object)
      runtime.detached = true
      runtime.preheatTimers.forEach((t) => clearTimeout(t))
      runtime.preheatTimers = []
    },
  },

  methods: {
    /**
     * 追加下一批可学/待复习的字：
     * 从全量连续序列里取「错卡 + 到期复习卡 + 未学新字」，已认识且未到期的字自然不出现；
     * 答「不认识」的字始终到期，重开闪卡仍在队列里，不会被整批跳过。
     */
    appendNextBatch() {
      const runtime = runtimeOf(this as unknown as object)
      if (runtime.detached) return
      const childId = this.data.childId || (isConfigReady() ? getCurrentUserId() : '')
      const moduleId = this.data.moduleId || 'hanzi'
      const states = childId ? getLocalMastery(childId, moduleId) : {}
      const now = Date.now()
      const next = pickNextBatch(states, runtime.loaded, now, undefined, HANZI_FLASHCARD_BATCH)

      if (!next.chars.length) {
        this.setData({ hasMore: false })
        return
      }

      next.chars.forEach((char) => runtime.loaded.add(char))
      const placeholders = next.chars.map(makeFallbackCard)
      runtime.deck = runtime.deck.concat(placeholders)
      this.setData({
        items: toItems(runtime.deck),
        hasMore: next.hasMore,
      })
      this.preheatCards(placeholders)

      // 同步命中缓存时直接替换，零网络请求、零占位闪烁
      const cached = getCachedHanziCardsForChars(next.chars)
      if (cached) {
        this.applyRemoteCards(cached)
        return
      }

      void loadHanziCardsForChars(next.chars).then((remote) => {
        if (runtime.detached || !remote.length) return
        this.applyRemoteCards(remote)
      })
    },

    /** 用云端/缓存的详卡替换牌堆里的占位卡（按字回填，不改顺序与当前位置） */
    applyRemoteCards(cards: HanziCard[]) {
      const runtime = runtimeOf(this as unknown as object)
      if (runtime.detached || !cards.length) return
      const byChar = new Map<string, HanziCard>(cards.map((card) => [card.char, card]))
      runtime.deck = runtime.deck.map((card) => byChar.get(card.char) || card)
      this.setData({ items: toItems(runtime.deck) })
    },

    /** 接近牌堆尾部时提前追加下一批 */
    onNearEnd() {
      this.appendNextBatch()
    },

    /** 翻到最后一张且还有新卡时追加下一批（追加后引擎自动前进） */
    onLoadmore() {
      this.appendNextBatch()
    },

    /** 静默阶梯预热当前批次，点喇叭时命中本地缓存即时播放 */
    preheatCards(cards: HanziCard[]) {
      const runtime = runtimeOf(this as unknown as object)
      runtime.preheatTimers.forEach((t) => clearTimeout(t))
      runtime.preheatTimers = cards.map((card, i) =>
        setTimeout(() => prefetchTts(card.char, 'zh_CN'), i * 250)
      )
    },
  },
})
