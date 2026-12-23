// 汉字闪卡适配层：由易到难 1078 字学习序列 + 云端详卡，映射为通用闪卡引擎的卡面。
// 翻卡 / 朗读 / 认识不认识 / 掌握度与批量提交均复用 components/flashcard-engine。
// 自由翻卡：不限定每天必须学几个，牌堆按批（每批 8 字）随翻随加载，想翻多少翻多少。
// 详卡经 content 云函数读取并本地缓存，首次加载后翻卡零网络请求；不写打卡、不计积分。
import { HanziCard } from './cards'
import { getLearningDay, HANZI_LEARNING_DAYS } from './wordbank'
import {
  loadHanziCards,
  makeFallbackCard,
  getCachedHanziCards,
} from '../../utils/hanzi-content'
import { prefetchTts } from '../../utils/tts'
import { getCurrentUserId, isConfigReady } from '../../utils/data'
import { getLocalMastery } from '../../utils/mastery'
import { isCardDue } from '../flashcard-engine/deck'
import { FlashcardItem } from '../flashcard-engine/types'

const TITLE = '汉字闪卡 · 自由翻卡'
const MAX_BATCHES = HANZI_LEARNING_DAYS.length

interface FlashRuntime {
  deck: HanziCard[]
  loadedBatch: number
  detached: boolean
  preheatTimers: ReturnType<typeof setTimeout>[]
}

const runtimeByInstance = new WeakMap<object, FlashRuntime>()

function runtimeOf(instance: object): FlashRuntime {
  let runtime = runtimeByInstance.get(instance)
  if (!runtime) {
    runtime = { deck: [], loadedBatch: 0, detached: false, preheatTimers: [] }
    runtimeByInstance.set(instance, runtime)
  }
  return runtime
}

function fallbackCardsOfDay(day: number): HanziCard[] {
  const chars = getLearningDay(day)
  return chars.length ? chars.map(makeFallbackCard) : []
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
      runtime.loadedBatch = 0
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
     * 只把「新字 + 已到复习时间的字」放进牌堆，已认识未到期的整批直接跳过，
     * 所以再次打开时会自动接着上次的进度往下学，到期复习的字也会重新出现。
     */
    appendNextBatch() {
      const runtime = runtimeOf(this as unknown as object)
      if (runtime.detached) return
      const childId = this.data.childId || (isConfigReady() ? getCurrentUserId() : '')
      const moduleId = this.data.moduleId || 'hanzi'
      const states = childId ? getLocalMastery(childId, moduleId) : {}
      const now = Date.now()
      let picked: HanziCard[] = []
      let pickedBatch = 0
      let pickedCached = false

      while (runtime.loadedBatch < MAX_BATCHES) {
        const next = runtime.loadedBatch + 1
        const cached = getCachedHanziCards(next)
        const cards = cached || fallbackCardsOfDay(next)
        runtime.loadedBatch = next
        if (!cards.length) continue
        const dueCards = cards.filter((card) => isCardDue(states[card.char], now))
        if (dueCards.length) {
          picked = dueCards
          pickedBatch = next
          pickedCached = Boolean(cached)
          break
        }
      }

      if (!picked.length) {
        this.setData({ hasMore: false })
        return
      }

      runtime.deck = runtime.deck.concat(picked)
      this.setData({
        items: toItems(runtime.deck),
        hasMore: runtime.loadedBatch < MAX_BATCHES,
      })
      this.preheatCards(picked)

      if (pickedCached) return
      void loadHanziCards(pickedBatch).then((remote) => {
        if (runtime.detached || !remote.length) return
        const byChar = new Map<string, HanziCard>(remote.map((card) => [card.char, card]))
        runtime.deck = runtime.deck.map((card) => byChar.get(card.char) || card)
        this.setData({ items: toItems(runtime.deck) })
      })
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
