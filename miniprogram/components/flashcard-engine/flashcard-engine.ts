// 通用闪卡引擎：翻卡 / 朗读 / 认识与不认识 / 本地掌握度调度 / 作答批量提交。
// 只认统一 FlashcardItem 接口，不感知具体学科；汉字闪卡等模块作为适配层传入卡组。
// 卡组支持增量追加（hasMore + loadmore/nearend 事件），不限制每天翻卡数量。
// 会话牌堆只含「新卡 + 到期复习卡」：点「认识」后该卡移出本组牌堆，学习正常往下推进；
// 未到期的卡不会再次出现，到了 nextReviewAt 的复习时间会重新进入牌堆。
// 学习数据只写作答记录（云函数 db 的 submitLearningBatch），不写打卡、不计积分。
import { FlashcardItem } from './types'
import { buildSessionDeck, mergeSessionDeck } from './deck'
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
  // 已经见过的原始卡 id（外层 items 是累积数组，用它区分新到达的卡）
  seenIds: Set<string>
  ownerKey: string
  loadmoreTimer: ReturnType<typeof setTimeout> | null
  detached: boolean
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
    runtime = {
      pendingAdvance: false,
      seenIds: new Set<string>(),
      ownerKey: '',
      loadmoreTimer: null,
      detached: false,
    }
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
    footnote: { type: String, value: '认识 / 不认识都会记下来 · 认识的卡到期自动来复习' },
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
      const runtime = runtimeOf(this as unknown as object)
      runtime.detached = false
      this.applyCards()
    },
    detached() {
      const runtime = runtimeOf(this as unknown as object)
      runtime.detached = true
      if (runtime.loadmoreTimer) {
        clearTimeout(runtime.loadmoreTimer)
        runtime.loadmoreTimer = null
      }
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
      const runtime = runtimeOf(this as unknown as object)
      const now = Date.now()
      const ownerKey = `${childId}|${moduleId}`
      const rawIds = raw.map((card) => card.id)

      // 初始 props 为空：等外层 appendNextBatch 填充 cards 后再建牌堆
      if (!raw.length) {
        if (runtime.ownerKey !== ownerKey) runtime.ownerKey = ownerKey
        return
      }

      const overlap = rawIds.some((id) => runtime.seenIds.has(id))
      const reset = runtime.ownerKey !== ownerKey || (runtime.seenIds.size > 0 && !overlap)

      if (reset) {
        runtime.pendingAdvance = false
        if (runtime.loadmoreTimer) {
          clearTimeout(runtime.loadmoreTimer)
          runtime.loadmoreTimer = null
        }
        runtime.ownerKey = ownerKey
        runtime.seenIds = new Set(rawIds)
        const ordered = buildSessionDeck(raw, states, now)
        this.setData({
          ordered,
          total: ordered.length,
          index: 0,
          current: ordered[0] || null,
          flipped: false,
          answered: 0,
          known: 0,
          shownAt: now,
        })
        this.emitNearEndIfNeeded()
        if (!ordered.length && this.properties.hasMore) this.scheduleLoadmore()
        return
      }

      const newCards = raw.filter((card) => !runtime.seenIds.has(card.id))
      rawIds.forEach((id) => runtime.seenIds.add(id))
      const prev = this.data.ordered || []
      const prevLen = prev.length
      const merged = mergeSessionDeck(prev, raw, newCards, states, now)
      const ordered = merged.ordered

      if (!ordered.length) {
        if (prevLen > 0 || newCards.length) {
          this.setData({ ordered: [], total: 0, index: 0, current: null, flipped: false })
        }
        if (this.properties.hasMore) this.scheduleLoadmore()
        return
      }

      if (merged.appended > 0) {
        // 追加了可学的新卡/到期卡：若此前在等下一张（或牌堆原本为空），顺势前进到第一张新卡
        if (runtime.pendingAdvance || prevLen === 0) {
          runtime.pendingAdvance = false
          const index = prevLen === 0 ? 0 : prevLen
          this.setData({
            ordered,
            total: ordered.length,
            index,
            current: ordered[index] || null,
            flipped: false,
            shownAt: now,
          })
        } else {
          const index = Math.min(this.data.index, ordered.length - 1)
          this.setData({
            ordered,
            total: ordered.length,
            index,
            current: ordered[index] || null,
          })
        }
        this.emitNearEndIfNeeded()
        return
      }

      // 本次只刷新了卡面（或新到达的卡都未到期）：保持当前位置
      const index = Math.min(this.data.index, ordered.length - 1)
      this.setData({
        ordered,
        total: ordered.length,
        index,
        current: ordered[index] || null,
      })
    },

    onFlip() {
      this.setData({ flipped: !this.data.flipped })
    },

    onSpeak() {
      const card = this.data.current
      if (!card) return
      if (!this.data.flipped && card.frontAudio) {
        this.setData({ loading: false })
        speak({
          src: card.frontAudio,
          onError: () => wx.showToast({ title: '播放失败，请重试', icon: 'none' }),
        })
        return
      }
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
      if (correct) {
        // 认识：本张移出当前牌堆，正常推进到下一张；到期后由复习调度重新带回
        this.removeCurrentCard()
      } else {
        wx.vibrateShort({ type: 'light' })
        this.goNext()
      }
    },

    /** 从当前会话牌堆移除刚答对（认识）的卡，并推进到下一张 */
    removeCurrentCard() {
      const list = this.data.ordered
      if (!list.length) return
      const runtime = runtimeOf(this as unknown as object)
      const idx = this.data.index
      const ordered = list.slice()
      ordered.splice(idx, 1)
      const remaining = ordered.length
      const now = Date.now()

      if (!remaining) {
        runtime.pendingAdvance = Boolean(this.properties.hasMore)
        this.setData({
          ordered: [],
          total: 0,
          index: 0,
          current: null,
          flipped: false,
          shownAt: now,
        })
        if (this.properties.hasMore) this.scheduleLoadmore()
        return
      }

      if (idx >= remaining) {
        // 刚移走的是牌堆最后一张
        if (this.properties.hasMore) {
          runtime.pendingAdvance = true
          const index = remaining - 1
          this.setData({
            ordered,
            total: remaining,
            index,
            current: ordered[index],
            flipped: false,
            shownAt: now,
          })
          this.scheduleLoadmore()
        } else {
          this.setData({
            ordered,
            total: remaining,
            index: 0,
            current: ordered[0],
            flipped: false,
            shownAt: now,
          })
          this.emitNearEndIfNeeded()
        }
        return
      }

      this.setData({
        ordered,
        total: remaining,
        index: idx,
        current: ordered[idx],
        flipped: false,
        shownAt: now,
      })
      this.emitNearEndIfNeeded()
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

    /** 当前会话牌堆暂时为空但外层还有卡：异步请求外层追加下一批（跳过已掌握未到期的批次） */
    scheduleLoadmore() {
      const runtime = runtimeOf(this as unknown as object)
      if (runtime.loadmoreTimer || runtime.detached) return
      runtime.loadmoreTimer = setTimeout(() => {
        runtime.loadmoreTimer = null
        if (runtime.detached) return
        if (!this.data.ordered.length && this.properties.hasMore) this.triggerEvent('loadmore')
      }, 0)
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
