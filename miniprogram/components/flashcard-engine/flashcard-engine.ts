// 通用闪卡引擎：翻卡 / 朗读 / 认识与不认识 / 本地掌握度调度 / 作答批量提交。
// 只认统一 FlashcardItem 接口，不感知具体学科；汉字闪卡等模块作为适配层传入卡组。
// 卡组支持增量追加（hasMore + loadmore/nearend 事件），不限制每天翻卡数量。
// 学习数据只写作答记录（云函数 db 的 submitLearningBatch），不写打卡、不计积分。
import { FlashcardItem } from './types'
import { mergeOrderedDeck } from './deck'
import {
  AnswerItem,
  getLocalMastery,
  recordMasteryLocal,
} from '../../utils/mastery'
import { callDb } from '../../utils/cloud'
import { reportError } from '../../utils/error'
import { speak, stopTts } from '../../utils/tts'

const BATCH_SIZE = 8
// 距离末尾还剩几张时提前通知外层追加下一批
const NEAR_END_GAP = 3
// 每个组件实例的待提交作答队列（不触发 setData）
const pendingByInstance = new WeakMap<object, AnswerItem[]>()
interface DeckRuntime {
  pendingAdvance: boolean
}
const deckRuntimeByInstance = new WeakMap<object, DeckRuntime>()

function pendingOf(instance: object): AnswerItem[] {
  let list = pendingByInstance.get(instance)
  if (!list) {
    list = []
    pendingByInstance.set(instance, list)
  }
  return list
}

function runtimeOf(instance: object): DeckRuntime {
  let runtime = deckRuntimeByInstance.get(instance)
  if (!runtime) {
    runtime = { pendingAdvance: false }
    deckRuntimeByInstance.set(instance, runtime)
  }
  return runtime
}

Component({
  properties: {
    cards: { type: Array, value: [] as FlashcardItem[] },
    moduleId: { type: String, value: 'hanzi' },
    childId: { type: String, value: '' },
    title: { type: String, value: '闪卡' },
    footnote: { type: String, value: '认识 / 不认识都会记下来 · 答错的字会更快再出现' },
    // 外层是否还有更多卡可追加；为 true 时翻到末尾会触发 loadmore 而不是回到第一张
    hasMore: { type: Boolean, value: false },
  },

  data: {
    ordered: [] as FlashcardItem[],
    index: 0,
    total: 0,
    current: null as FlashcardItem | null,
    flipped: false,
    loading: false,
    answered: 0,
    known: 0,
    shownAt: 0,
  },

  observers: {
    'cards, childId, moduleId'() {
      this.applyCards()
    },
  },

  lifetimes: {
    attached() {
      this.applyCards()
    },
    detached() {
      this.flushAnswers()
      stopTts()
    },
  },

  methods: {
    applyCards() {
      const raw = (this.properties.cards || []) as FlashcardItem[]
      const childId = this.properties.childId || ''
      const moduleId = this.properties.moduleId || 'hanzi'
      const states = childId ? getLocalMastery(childId, moduleId) : {}
      const prev = this.data.ordered || []
      const runtime = runtimeOf(this as unknown as object)
      const merged = mergeOrderedDeck(prev, raw, states)

      if (merged.mode === 'refresh') {
        // 同一套卡内容更新：只换卡面，不重置位置
        const index = Math.min(this.data.index, Math.max(0, merged.ordered.length - 1))
        this.setData({
          ordered: merged.ordered,
          total: merged.ordered.length,
          index,
          current: merged.ordered[index] || null,
        })
        return
      }

      if (merged.mode === 'extend') {
        // 末尾追加新卡：保持已翻进度；若此前点「下一个」在等新卡，则顺势前进一张
        const advance = runtime.pendingAdvance
        runtime.pendingAdvance = false
        const firstNew = prev.length
        const index = advance ? Math.min(firstNew, merged.ordered.length - 1) : this.data.index
        this.setData({
          ordered: merged.ordered,
          total: merged.ordered.length,
          index,
          current: merged.ordered[index] || null,
          flipped: advance ? false : this.data.flipped,
          shownAt: advance ? Date.now() : this.data.shownAt,
        })
        this.emitNearEndIfNeeded()
        return
      }

      runtime.pendingAdvance = false
      this.setData({
        ordered: merged.ordered,
        total: merged.ordered.length,
        index: 0,
        current: merged.ordered[0] || null,
        flipped: false,
        answered: 0,
        known: 0,
        shownAt: Date.now(),
      })
      this.emitNearEndIfNeeded()
    },

    onFlip() {
      this.setData({ flipped: !this.data.flipped })
    },

    onSpeak() {
      const card = this.data.current
      if (!card) return
      const words = card.back.words && card.back.words.length ? card.back.words.join('，') : ''
      const content = this.data.flipped && words
        ? `${card.back.main || card.front.main}，${words}`
        : (card.speakText || card.front.main)
      speak({
        content,
        lang: 'zh_CN',
        onLoading: () => this.setData({ loading: true }),
        onReady: () => this.setData({ loading: false }),
        onError: () => this.setData({ loading: false }),
      })
    },

    onPrev() {
      stopTts()
      const list = this.data.ordered
      if (list.length <= 1) return
      const index = (this.data.index - 1 + list.length) % list.length
      this.setData({ index, current: list[index], flipped: false, shownAt: Date.now() })
    },

    onNext() {
      stopTts()
      this.goNext()
    },

    onShuffle() {
      stopTts()
      const list = this.data.ordered.slice()
      for (let i = list.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1))
        const tmp = list[i]
        list[i] = list[j]
        list[j] = tmp
      }
      this.setData({ ordered: list, index: 0, current: list[0] || null, flipped: false, shownAt: Date.now() })
      wx.vibrateShort({ type: 'light' })
    },

    onKnown() {
      this.handleAnswer(true)
    },

    onUnknown() {
      this.handleAnswer(false)
    },

    handleAnswer(correct: boolean) {
      const card = this.data.current
      if (!card) return
      const now = Date.now()
      const childId = this.properties.childId || ''
      const moduleId = this.properties.moduleId || 'hanzi'
      if (childId) recordMasteryLocal(childId, moduleId, card.id, correct, now)
      const duration = Math.max(0, now - (this.data.shownAt || now))
      pendingOf(this as unknown as object).push({ cardId: card.id, correct, duration, at: now })
      this.setData({
        answered: this.data.answered + 1,
        known: this.data.known + (correct ? 1 : 0),
      })
      this.triggerEvent('answer', { cardId: card.id, correct })
      this.flushIfNeeded()
      if (!correct) wx.vibrateShort({ type: 'light' })
      this.goNext()
    },

    goNext() {
      const list = this.data.ordered
      if (!list.length) return
      const atLast = this.data.index >= list.length - 1
      if (atLast && this.properties.hasMore) {
        // 已经是最后一张且外层还有新卡：不回到第一张，等新卡追加后自动前进
        runtimeOf(this as unknown as object).pendingAdvance = true
        this.triggerEvent('loadmore')
        return
      }
      const index = atLast ? 0 : this.data.index + 1
      this.setData({ index, current: list[index], flipped: false, shownAt: Date.now() })
      this.emitNearEndIfNeeded()
    },

    /** 接近牌堆尾部时通知外层提前追加下一批，减少翻到底等待 */
    emitNearEndIfNeeded() {
      const total = this.data.total
      if (!total || !this.properties.hasMore) return
      if (total - (this.data.index + 1) <= NEAR_END_GAP) this.triggerEvent('nearend')
    },

    flushIfNeeded() {
      if (pendingOf(this as unknown as object).length >= BATCH_SIZE) this.flushAnswers()
    },

    /** 批量提交作答（云函数服务端注入 familyId、校验 childId 归属） */
    flushAnswers() {
      const childId = this.properties.childId || ''
      const list = pendingOf(this as unknown as object)
      if (!childId || !list.length) return
      const answers = list.splice(0, list.length)
      const moduleId = this.properties.moduleId || 'hanzi'
      callDb('submitLearningBatch', { moduleId, childId, answers }).catch((err) => reportError(err))
    },
  },
})
