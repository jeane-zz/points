// 字库总览：1078 字全量表，按「认识 / 未认识」着色，点字格直接切换认识状态。
// 与汉字闪卡共用同一份掌握度（childId + 'hanzi'，本地缓存 + 云端 cardMasteries），
// 不弹详情卡、不做翻卡朗读，避免与游戏内自由翻卡重复；不写打卡、不计积分。
import {
  getCurrentUserId,
  getFamilyId,
  isConfigReady,
  isSpectator,
} from '../../utils/data'
import { HANZI_LEARNING_ORDER } from '../../components/hanzi-flashcard/wordbank'
import {
  getLocalMastery,
  recordMasteryLocal,
  MasteryState,
} from '../../utils/mastery'
import { callDb } from '../../utils/cloud'
import { reportError } from '../../utils/error'

type Filter = 'all' | 'known' | 'unknown'

interface Cell {
  char: string
  known: boolean
  mastered: boolean
}

const PAGE_SIZE = 100

/** 与闪卡「认识」同口径：最近一次作答为认识，且无未订正错卡 */
function isKnown(state?: MasteryState | null): boolean {
  return Boolean(state && state.knownCount > 0 && state.wrongCount === 0)
}

Page({
  // 页面实例字段：全量字格缓存与当前孩子，不进 setData
  allCells: [] as Cell[],
  childId: '',

  data: {
    cells: [] as Cell[],
    filter: 'all' as Filter,
    keyword: '',
    total: HANZI_LEARNING_ORDER.length,
    knownCount: 0,
    masteredCount: 0,
    percent: 0,
    visibleCount: PAGE_SIZE,
    hasMore: false,
    remaining: 0,
    isSpectator: false,
  },

  onShow() {
    void this.load()
  },

  async load() {
    await getApp<IAppOption>().ready
    if (!getFamilyId() || !isConfigReady()) return
    this.childId = getCurrentUserId()
    this.setData({ isSpectator: isSpectator() })
    this.rebuild()
  },

  /** 按本地掌握度重建全量字格与统计 */
  rebuild() {
    const states = this.childId ? getLocalMastery(this.childId, 'hanzi') : {}
    let knownCount = 0
    let masteredCount = 0
    this.allCells = HANZI_LEARNING_ORDER.map((char) => {
      const state = states[char]
      const known = isKnown(state)
      const mastered = known && state?.status === 'mastered'
      if (known) knownCount += 1
      if (mastered) masteredCount += 1
      return { char, known, mastered }
    })
    this.setData({
      knownCount,
      masteredCount,
      percent: Math.round((knownCount / Math.max(1, this.allCells.length)) * 100),
    })
    this.applyView()
  },

  /** 按筛选、搜索和分批大小刷新可见字格 */
  applyView() {
    const { filter, keyword, visibleCount } = this.data
    const kw = keyword.trim()
    const filtered = this.allCells.filter((cell) => {
      if (filter === 'known' && !cell.known) return false
      if (filter === 'unknown' && cell.known) return false
      if (kw && cell.char.indexOf(kw) < 0) return false
      return true
    })
    const cells = filtered.slice(0, visibleCount)
    this.setData({
      cells,
      hasMore: filtered.length > cells.length,
      remaining: filtered.length - cells.length,
    })
  },

  onFilterChange(e: WechatMiniprogram.TouchEvent) {
    const filter = e.currentTarget.dataset.filter as Filter
    if (!filter || filter === this.data.filter) return
    this.setData({ filter, visibleCount: PAGE_SIZE }, () => this.applyView())
  },

  onSearchInput(e: WechatMiniprogram.CustomEvent) {
    const keyword = (e.detail && e.detail.value) || ''
    this.setData({ keyword, visibleCount: PAGE_SIZE }, () => this.applyView())
  },

  onClearSearch() {
    this.setData({ keyword: '', visibleCount: PAGE_SIZE }, () => this.applyView())
  },

  onLoadMore() {
    this.setData({ visibleCount: this.data.visibleCount + PAGE_SIZE }, () => this.applyView())
  },

  /** 点字格直接切换：未认识 → 认识，已认识 → 不认识 */
  onToggleChar(e: WechatMiniprogram.TouchEvent) {
    if (this.data.isSpectator) {
      wx.showToast({ title: '围观中，不可修改', icon: 'none' })
      return
    }
    const char = e.currentTarget.dataset.char as string
    if (!char || !this.childId) return
    const cell = this.allCells.find((item) => item.char === char)
    if (!cell) return

    const correct = !cell.known
    const now = Date.now()
    // 复用闪卡同一套状态机；本地先更新保证即时反馈，再异步提交云端
    recordMasteryLocal(this.childId, 'hanzi', char, correct, now)
    this.rebuild()
    wx.vibrateShort({ type: 'light' })

    void callDb('submitLearningBatch', {
      moduleId: 'hanzi',
      childId: this.childId,
      answers: [{ cardId: char, correct, duration: 0, at: now }],
    }).catch((err) => reportError(err))
  },
})
