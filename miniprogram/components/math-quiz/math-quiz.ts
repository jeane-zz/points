// 数学小游戏：17 级参数化题目引擎 + 口算/选择作答 + 掌握度复习 + 批量提交。
// 学习数据只写 answerRecords / cardMasteries / progress，不打卡、不计积分。
import { callDb } from '../../utils/cloud'
import { reportError } from '../../utils/error'
import { getCurrentUserId, isConfigReady } from '../../utils/data'
import { AnswerItem, getLocalMastery, recordMasteryLocal } from '../../utils/mastery'
import {
  getLevelMeta,
  getSupportedLevels,
  MathLevelMeta,
  MathQuestion,
} from '../../utils/math-generator'
import { appendDigit, buildQuestionQueue, effectiveDuration, MATH_ROUND_SIZE } from '../../utils/math-session'
import { isReminderModalOpen, onReminderModalChange } from '../../utils/eye-time'

const TITLE = '数学 · 17 级'
const FEEDBACK_MS = 900
// 答错时毛毛虫抖动的时长
const CAT_OOP_MS = 560

interface ProgressDoc {
  level: number
}
interface ProgressResponse {
  progress: ProgressDoc[]
}
interface BatchResponse {
  level: number
}

interface QuizRuntime {
  queue: MathQuestion[]
  pending: AnswerItem[]
  answeredIds: Set<string>
  shownAt: number
  pausedAt: number
  pausedMs: number
  nextTimer: ReturnType<typeof setTimeout> | null
  catMoodTimer: ReturnType<typeof setTimeout> | null
  offModal: (() => void) | null
  detached: boolean
  levelUpTo: number
}

const runtimeByInstance = new WeakMap<object, QuizRuntime>()

function runtimeOf(instance: object): QuizRuntime {
  let runtime = runtimeByInstance.get(instance)
  if (!runtime) {
    runtime = {
      queue: [], pending: [], answeredIds: new Set(), shownAt: 0,
      pausedAt: 0, pausedMs: 0, nextTimer: null, catMoodTimer: null, offModal: null,
      detached: false, levelUpTo: 0,
    }
    runtimeByInstance.set(instance, runtime)
  }
  return runtime
}

function nearestSupportedLevel(level: number): number {
  const levels = getSupportedLevels()
  if (getLevelMeta(level)?.supported) return level
  let target = levels[0]
  for (const lv of levels) {
    if (lv <= level) target = lv
  }
  return target
}

Component({
  data: {
    title: TITLE,
    level: 1,
    levelMeta: getLevelMeta(1) as MathLevelMeta,
    supportedLevels: getSupportedLevels(),
    digits: ['1', '2', '3', '4', '5', '6', '7', '8', '9'],
    childId: '',
    question: null as MathQuestion | null,
    index: 0,
    total: MATH_ROUND_SIZE,
    inputValue: '',
    showTip: false,
    feedback: '' as '' | 'correct' | 'wrong',
    feedbackTip: '',
    answered: 0,
    correctCount: 0,
    done: false,
    unsupported: false,
    levelUpTo: 0,
    catGoal: MATH_ROUND_SIZE,
    catEaten: 0,
    catMood: '' as '' | 'oops',
  },

  lifetimes: {
    attached() {
      const runtime = runtimeOf(this as unknown as object)
      runtime.detached = false
      runtime.pending = []
      runtime.answeredIds = new Set()
      runtime.levelUpTo = 0
      runtime.offModal = onReminderModalChange((open) => {
        if (runtime.detached) return
        const now = Date.now()
        if (open) {
          runtime.pausedAt = now
        } else if (runtime.pausedAt) {
          runtime.pausedMs += Math.max(0, now - runtime.pausedAt)
          runtime.pausedAt = 0
        }
      })
      this.setData({ childId: isConfigReady() ? getCurrentUserId() : '' })
      void this.loadProgress().then(() => this.startRound())
    },
    detached() {
      const runtime = runtimeOf(this as unknown as object)
      runtime.detached = true
      if (runtime.nextTimer) clearTimeout(runtime.nextTimer)
      runtime.nextTimer = null
      if (runtime.catMoodTimer) clearTimeout(runtime.catMoodTimer)
      runtime.catMoodTimer = null
      if (runtime.offModal) runtime.offModal()
      runtime.offModal = null
      this.flushAnswers()
    },
  },

  methods: {
    async loadProgress(): Promise<void> {
      const childId = this.data.childId
      if (!childId) return
      try {
        const res = await callDb<ProgressResponse>('getProgress', { moduleId: 'math', childId })
        const raw = res && Array.isArray(res.progress) && res.progress.length ? res.progress[0].level : 1
        const level = nearestSupportedLevel(Number(raw) || 1)
        this.setData({ level, levelMeta: getLevelMeta(level) as MathLevelMeta })
      } catch (err) {
        // 离线或云函数不可用：按本地 L1 开始，不中断练习
        reportError(err)
      }
    },

    startRound() {
      const runtime = runtimeOf(this as unknown as object)
      const level = this.data.level
      const mastery = this.data.childId ? getLocalMastery(this.data.childId, 'math') : {}
      const queue = buildQuestionQueue({ level, mastery, count: MATH_ROUND_SIZE })
      runtime.queue = queue
      runtime.shownAt = Date.now()
      runtime.pausedMs = 0
      runtime.pausedAt = 0
      if (runtime.catMoodTimer) clearTimeout(runtime.catMoodTimer)
      runtime.catMoodTimer = null
      if (!queue.length) {
        this.setData({
          question: null, index: 0, total: 0, inputValue: '', feedback: '',
          feedbackTip: '', showTip: false, done: false, unsupported: true,
          catEaten: 0, catMood: '',
        })
        return
      }
      this.setData({
        question: queue[0], index: 0, total: queue.length, inputValue: '',
        feedback: '', feedbackTip: '', showTip: false, answered: 0,
        correctCount: 0, done: false, unsupported: false, levelUpTo: 0,
        catGoal: queue.length, catEaten: 0, catMood: '',
      })
    },

    onSelectOption(e: { currentTarget: { dataset: { value?: string } } }) {
      const value = e.currentTarget.dataset.value
      if (typeof value === 'string') this.submitAnswer(value)
    },

    onDigit(e: { currentTarget: { dataset: { digit?: string | number } } }) {
      if (this.data.feedback || this.data.done) return
      const digit = e.currentTarget.dataset.digit
      if (digit === undefined || digit === null) return
      const inputValue = appendDigit(this.data.inputValue || '', digit)
      if (inputValue !== this.data.inputValue) this.setData({ inputValue })
    },

    onClearInput() {
      if (this.data.feedback) return
      this.setData({ inputValue: '' })
    },

    onSubmitInput() {
      const value = this.data.inputValue
      if (!value) return
      this.submitAnswer(value)
    },

    onShowTip() {
      this.setData({ showTip: !this.data.showTip })
    },

    submitAnswer(value: string) {
      const runtime = runtimeOf(this as unknown as object)
      const question = this.data.question
      if (!question || this.data.feedback || this.data.done) return
      if (isReminderModalOpen() || runtime.pausedAt) return
      if (runtime.answeredIds.has(question.id)) return

      const now = Date.now()
      const pausedMs = runtime.pausedMs + (runtime.pausedAt ? Math.max(0, now - runtime.pausedAt) : 0)
      const correct = value === question.answer
      const duration = effectiveDuration(runtime.shownAt, now, pausedMs)
      const childId = this.data.childId
      if (childId) recordMasteryLocal(childId, 'math', question.id, correct, now)
      runtime.answeredIds.add(question.id)
      runtime.pending.push({ cardId: question.id, correct, duration, at: now })

      const answered = this.data.answered + 1
      const correctCount = this.data.correctCount + (correct ? 1 : 0)
      if (runtime.catMoodTimer) {
        clearTimeout(runtime.catMoodTimer)
        runtime.catMoodTimer = null
      }
      const catEaten = correct
        ? Math.min(this.data.catEaten + 1, this.data.catGoal)
        : this.data.catEaten
      this.setData({
        feedback: correct ? 'correct' : 'wrong',
        feedbackTip: correct ? '吃到一颗豆豆！🐛' : (question.tip || `正确答案是 ${question.answer}`),
        answered,
        correctCount,
        showTip: false,
        catEaten,
        catMood: correct ? '' : 'oops',
      })
      if (!correct) {
        runtime.catMoodTimer = setTimeout(() => {
          runtime.catMoodTimer = null
          if (!runtime.detached) this.setData({ catMood: '' })
        }, CAT_OOP_MS)
      }
      if (runtime.pending.length >= MATH_ROUND_SIZE) this.flushAnswers()
      runtime.nextTimer = setTimeout(() => this.nextQuestion(), FEEDBACK_MS)
    },

    nextQuestion() {
      const runtime = runtimeOf(this as unknown as object)
      runtime.nextTimer = null
      const nextIndex = this.data.index + 1
      if (nextIndex >= runtime.queue.length) {
        this.flushAnswers()
        this.setData({ done: true, feedback: '', feedbackTip: '', inputValue: '' })
        void this.loadProgress()
        return
      }
      runtime.shownAt = Date.now()
      runtime.pausedMs = 0
      runtime.pausedAt = 0
      this.setData({
        question: runtime.queue[nextIndex],
        index: nextIndex,
        inputValue: '',
        feedback: '',
        feedbackTip: '',
        showTip: false,
      })
    },

    flushAnswers() {
      const runtime = runtimeOf(this as unknown as object)
      const childId = this.data.childId
      if (!childId || !runtime.pending.length) return
      const answers = runtime.pending.splice(0, runtime.pending.length)
      callDb<BatchResponse>('submitLearningBatch', { moduleId: 'math', childId, answers })
        .then((res) => {
          if (res && res.level > this.data.level) {
            runtime.levelUpTo = res.level
            if (this.data.done) this.setData({ levelUpTo: res.level })
          }
        })
        .catch((err) => reportError(err))
    },

    onNextRound() {
      void this.loadProgress().then(() => this.startRound())
    },

    /** 家长手动切换可玩单元；回退由服务端保留掌握度 */
    onAdjustLevel(e: { currentTarget: { dataset: { delta?: string } } }) {
      const levels = this.data.supportedLevels
      const pos = levels.indexOf(this.data.level)
      const delta = Number(e.currentTarget.dataset.delta) || 0
      const next = levels[pos + delta]
      if (!next) return
      this.setData({ level: next, levelMeta: getLevelMeta(next) as MathLevelMeta })
      const childId = this.data.childId
      if (childId) {
        callDb('setProgressLevel', { moduleId: 'math', childId, level: next })
          .catch((err) => reportError(err))
      }
      this.startRound()
    },
  },
})
