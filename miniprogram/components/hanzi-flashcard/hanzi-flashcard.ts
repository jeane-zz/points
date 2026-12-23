// 汉字闪卡适配层：按「由易到难」学习序列逐天取字与详卡，映射为通用闪卡引擎的卡面。
// 翻卡 / 朗读 / 认识不认识 / 掌握度与批量提交均复用 components/flashcard-engine。
// 详卡经 content 云函数读取并本地缓存，首次加载后翻卡零网络请求；不写打卡、不计积分。
import { HanziCard } from './cards'
import { getLearningDay } from './wordbank'
import {
  loadHanziCards,
  makeFallbackCard,
  getCachedHanziCards,
  prefetchHanziCards,
} from '../../utils/hanzi-content'
import { prefetchTts } from '../../utils/tts'
import { getCurrentUserId, isConfigReady } from '../../utils/data'
import { FlashcardItem } from '../flashcard-engine/types'

let preheatTimers: ReturnType<typeof setTimeout>[] = []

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
      words: card.words,
    },
    speakText: card.char,
  }
}

function toItems(cards: HanziCard[]): FlashcardItem[] {
  return cards.map(toFlashcardItem)
}

Component({
  properties: {
    // 学习日（1–135，对应 wordbank.ts 的 HANZI_LEARNING_DAYS）
    day: { type: Number, value: 1 },
  },

  data: {
    cards: fallbackCardsOfDay(1) as HanziCard[],
    items: toItems(fallbackCardsOfDay(1)),
    title: '汉字闪卡 · 第 1 天',
    childId: '',
    moduleId: 'hanzi',
    loadedDay: -1,
  },

  observers: {
    day(next: number) {
      this.loadDay(next)
    },
  },

  lifetimes: {
    attached() {
      this.loadDay(this.properties.day)
    },
    detached() {
      preheatTimers.forEach((t) => clearTimeout(t))
      preheatTimers = []
    },
  },

  methods: {
    /** 加载指定学习日的卡片：本地缓存/兜底先渲染，再异步合并云端详卡 */
    loadDay(day: number) {
      if (this.data.loadedDay === day) return
      const immediate = getCachedHanziCards(day) || fallbackCardsOfDay(day)
      this.setData({
        cards: immediate,
        items: toItems(immediate),
        title: `汉字闪卡 · 第 ${day} 天`,
        childId: isConfigReady() ? getCurrentUserId() : '',
        loadedDay: day,
      })
      this.preheatCards(immediate)
      if (day > 0) prefetchHanziCards(day + 1)

      void loadHanziCards(day).then((cards) => {
        if (this.properties.day !== day || !cards.length) return
        this.setData({ cards, items: toItems(cards) })
        this.preheatCards(cards)
      })
    },

    /** 静默阶梯预热当天 8 字，点喇叭时命中本地缓存即时播放 */
    preheatCards(cards: HanziCard[]) {
      preheatTimers.forEach((t) => clearTimeout(t))
      preheatTimers = cards.map((card, i) =>
        setTimeout(() => prefetchTts(card.char, 'zh_CN'), i * 250)
      )
    },
  },
})
