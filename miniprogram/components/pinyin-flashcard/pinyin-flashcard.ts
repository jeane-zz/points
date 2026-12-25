// 拼音闪卡适配层：按 L1 声母 → L2 韵母 → L3 整体认读 → L4 拼读分级，复用通用闪卡引擎。
// 翻卡 / 朗读 / 认识不认识 / 掌握度与批量提交均复用 components/flashcard-engine。
// 自由翻卡：按批（每批 8 张）随翻随加载；内容与缓存走 pinyin-content.ts；不写打卡、不计积分。
import { PINYIN_BANK, PinyinCard } from './pinyin-bank'
import {
  loadPinyinCards,
  getCachedPinyinCards,
  getPinyinBatch,
  toFlashcardItems,
  PINYIN_BATCH_SIZE,
} from '../../utils/pinyin-content'
import { prefetchTts } from '../../utils/tts'
import { pinyinAudio } from '../../utils/pinyin-audio'
import { getCurrentUserId, isConfigReady } from '../../utils/data'
import { FlashcardItem } from '../flashcard-engine/types'

const TITLE = '拼音 · 自由翻卡'
const MAX_BATCHES = Math.ceil(PINYIN_BANK.length / PINYIN_BATCH_SIZE)

interface FlashRuntime {
  deck: PinyinCard[]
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

Component({
  data: {
    items: [] as FlashcardItem[],
    title: TITLE,
    childId: '',
    moduleId: 'pinyin',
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
    /** 追加下一批 8 张：缓存/本地词表先渲染，再异步合并云端内容 */
    appendNextBatch() {
      const runtime = runtimeOf(this as unknown as object)
      if (runtime.detached) return
      const next = runtime.loadedBatch + 1
      if (next > MAX_BATCHES) {
        this.setData({ hasMore: false })
        return
      }
      const cached = getCachedPinyinCards(next)
      const cards = cached || getPinyinBatch(next)
      if (!cards.length) {
        this.setData({ hasMore: false })
        return
      }
      runtime.loadedBatch = next
      runtime.deck = runtime.deck.concat(cards)
      this.setData({
        items: toFlashcardItems(runtime.deck),
        hasMore: next < MAX_BATCHES,
      })
      this.preheatCards(cards)

      if (cached) return
      void loadPinyinCards(next).then((remote) => {
        if (runtime.detached || !remote.length) return
        const byId = new Map<string, PinyinCard>(remote.map((card) => [card.id, card]))
        runtime.deck = runtime.deck.map((card) => byId.get(card.id) || card)
        this.setData({ items: toFlashcardItems(runtime.deck) })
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

    /** 静默阶梯预热当前批次的朗读文本，点喇叭时命中本地缓存即时播放 */
    preheatCards(cards: PinyinCard[]) {
      const runtime = runtimeOf(this as unknown as object)
      runtime.preheatTimers.forEach((t) => clearTimeout(t))
      runtime.preheatTimers = cards.filter(card => !pinyinAudio(card.id)).map((card, i) =>
        setTimeout(() => prefetchTts(card.speakText, 'zh_CN'), i * 250)
      )
    },
  },
})
