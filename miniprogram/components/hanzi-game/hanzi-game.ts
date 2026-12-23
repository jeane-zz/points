// 汉字小游戏：选字挑战（看图/听音/组词/拼音/短句五题型随机）/ 配对消除 / 自由翻卡，共用 8 字数据。
// 纯本地学习，不写库、不计分、不挂钩打卡/积分；连对仅当次视觉反馈，不持久化。
import { HANZI_CARDS, HanziCard } from '../hanzi-flashcard/cards'
import { speak, stopTts, prefetchTts } from '../../utils/tts'
import { playCorrect, playWrong, playTap } from '../../utils/sfx'
import { pickSentence, blankSentence } from './sentences'

let preheatTimers: ReturnType<typeof setTimeout>[] = []

type Mode = 'quiz' | 'match' | 'flashcard'
type QuestionType = 'picture' | 'listen' | 'word' | 'pinyin' | 'sentence'
const QUESTION_TYPES: QuestionType[] = ['picture', 'listen', 'word', 'pinyin', 'sentence']

interface OptionItem {
  char: string
  state: '' | 'right' | 'wrong'
}

interface MatchTile {
  id: string
  char: string
  text: string
  flipped: boolean
  matched: boolean
}

let nextTimer: ReturnType<typeof setTimeout> | null = null
let flipTimer: ReturnType<typeof setTimeout> | null = null

function clearTimers() {
  if (nextTimer !== null) {
    clearTimeout(nextTimer)
    nextTimer = null
  }
  if (flipTimer !== null) {
    clearTimeout(flipTimer)
    flipTimer = null
  }
}

function shuffle<T>(arr: T[]): T[] {
  const out = arr.slice()
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = out[i]
    out[i] = out[j]
    out[j] = tmp
  }
  return out
}

function makeOptions(target: HanziCard): OptionItem[] {
  const others = shuffle(HANZI_CARDS.filter((c) => c.char !== target.char)).slice(0, 3)
  return shuffle([target, ...others].map((c) => ({ char: c.char, state: '' as const })))
}

// 组词选字：取含目标字的组词，把该字挖空成下划横线
function makeBlankWord(target: HanziCard): string {
  const word = target.words.find((w) => w.includes(target.char))
  return (word || `${target.char}字`).replace(target.char, '＿')
}

Component({
  data: {
    mode: 'quiz' as Mode,
    questionType: 'picture' as QuestionType,
    blankWord: '',
    sentenceBlank: '', // 短句选字：挖空目标字后的短句
    sentenceFilled: '', // 答对后回填目标字的完整短句（也用于朗读）
    target: null as HanziCard | null,
    options: [] as OptionItem[],
    feedback: '' as '' | 'right' | 'wrong',
    round: 0,
    total: HANZI_CARDS.length,
    streak: 0,
    done: false,
    matchTiles: [] as MatchTile[],
    matchFirst: null as string | null,
    matchPairs: 0,
    matchDone: false,
    matchLock: false,
    loading: false,
  },

  lifetimes: {
    attached() {
      this.makeQuestion()
      // 静默阶梯预热 8 字，听音选字/答对朗读时直接命中本地缓存
      preheatTimers.forEach((t) => clearTimeout(t))
      preheatTimers = HANZI_CARDS.map((card, i) =>
        setTimeout(() => prefetchTts(card.char, 'zh_CN'), i * 250)
      )
    },
    detached() {
      preheatTimers.forEach((t) => clearTimeout(t))
      preheatTimers = []
      clearTimers()
      stopTts()
    },
  },

  methods: {
    speakChar(char: string, withWord = false) {
      const card = HANZI_CARDS.find((c) => c.char === char)
      const content = withWord && card ? `${char}，${card.words[0]}` : char
      speak({
        content,
        lang: 'zh_CN',
        onLoading: () => this.setData({ loading: true }),
        onReady: () => this.setData({ loading: false }),
        onError: () => this.setData({ loading: false }),
      })
    },

    makeQuestion() {
      clearTimers()
      const round = Math.min(this.data.round + 1, this.data.total)
      const target = HANZI_CARDS[Math.floor(Math.random() * HANZI_CARDS.length)]
      const options = makeOptions(target)
      const sentence = pickSentence(target.char)
      // 没短句题库的字不出短句题；其余题型随机，避免连续两题同类型
      const types = QUESTION_TYPES.filter((t) => t !== 'sentence' || !!sentence)
      let questionType = types[Math.floor(Math.random() * types.length)]
      if (questionType === this.data.questionType && types.length > 1) {
        const others = types.filter((t) => t !== this.data.questionType)
        questionType = others[Math.floor(Math.random() * others.length)]
      }
      const blankWord = makeBlankWord(target)
      this.setData({
        target,
        options,
        feedback: '',
        round,
        questionType,
        blankWord,
        sentenceBlank: sentence ? blankSentence(sentence, target.char) : '',
        sentenceFilled: sentence || '',
        loading: false,
      })
      if (questionType === 'listen') {
        this.speakChar(target.char)
      }
    },

    onSwitchMode(e: any) {
      const mode = e.currentTarget.dataset.mode as Mode
      if (mode === this.data.mode) return
      clearTimers()
      stopTts()
      this.setData({ mode, done: false, feedback: '', streak: 0, loading: false })
      if (mode === 'quiz') {
        this.setData({ round: 0 })
        this.makeQuestion()
      } else if (mode === 'match') {
        this.initMatch()
      }
    },

    onPick(e: any) {
      if (this.data.feedback === 'right' || this.data.done || !this.data.target) return
      const char = e.currentTarget.dataset.char as string
      const target = this.data.target
      if (char === target.char) {
        const options = this.data.options.map((o) =>
          o.char === char ? { ...o, state: 'right' as const } : o
        )
        playCorrect()
        // 短句题答对后读整句，其余读「字 + 组词」
        if (this.data.questionType === 'sentence' && this.data.sentenceFilled) {
          speak({
            content: this.data.sentenceFilled,
            lang: 'zh_CN',
            onLoading: () => this.setData({ loading: true }),
            onReady: () => this.setData({ loading: false }),
            onError: () => this.setData({ loading: false }),
          })
        } else {
          this.speakChar(target.char, true)
        }
        this.setData({ options, feedback: 'right', streak: this.data.streak + 1 })
        // 留出「字 + 组词」朗读时间再切下一题
        nextTimer = setTimeout(() => {
          nextTimer = null
          if (this.data.round >= this.data.total) {
            this.setData({ done: true })
          } else {
            this.makeQuestion()
          }
        }, 1500)
      } else {
        playWrong()
        wx.vibrateShort({ type: 'light' })
        const options = this.data.options.map((o) =>
          o.char === char ? { ...o, state: 'wrong' as const } : o
        )
        this.setData({ options, feedback: 'wrong', streak: 0 })
      }
    },

    onReplay() {
      if (this.data.target) {
        this.speakChar(this.data.target.char)
      }
    },

    initMatch() {
      clearTimers()
      const picked = shuffle(HANZI_CARDS).slice(0, 4)
      const tiles: MatchTile[] = shuffle(
        picked.reduce<MatchTile[]>((acc, card) => {
          acc.push({ id: `c-${card.char}`, char: card.char, text: card.char, flipped: false, matched: false })
          acc.push({ id: `e-${card.char}`, char: card.char, text: card.emoji, flipped: false, matched: false })
          return acc
        }, [])
      )
      this.setData({
        matchTiles: tiles,
        matchFirst: null,
        matchPairs: 0,
        matchDone: false,
        matchLock: false,
      })
    },

    onTapTile(e: any) {
      if (this.data.matchLock || this.data.matchDone) return
      const id = e.currentTarget.dataset.id as string
      const tiles = this.data.matchTiles.slice()
      const idx = tiles.findIndex((t) => t.id === id)
      if (idx < 0) return
      const tile = tiles[idx]
      if (tile.flipped || tile.matched) return
      tiles[idx] = { ...tile, flipped: true }
      playTap()

      if (!this.data.matchFirst) {
        this.setData({ matchTiles: tiles, matchFirst: id })
        return
      }
      const first = tiles.find((t) => t.id === this.data.matchFirst)
      if (!first) {
        this.setData({ matchTiles: tiles, matchFirst: id })
        return
      }
      if (first.char === tile.char) {
        const updated = tiles.map((t) =>
          t.char === tile.char ? { ...t, matched: true, flipped: true } : t
        )
        const matchPairs = this.data.matchPairs + 1
        const matchDone = matchPairs === 4
        playCorrect()
        this.speakChar(tile.char)
        this.setData({ matchTiles: updated, matchFirst: null, matchPairs, matchDone })
        if (matchDone) {
          wx.showToast({ title: '全部配对成功！', icon: 'none' })
          wx.vibrateShort({ type: 'medium' })
        }
      } else {
        playWrong()
        this.setData({ matchTiles: tiles, matchLock: true })
        flipTimer = setTimeout(() => {
          flipTimer = null
          const reset = this.data.matchTiles.map((t) =>
            t.flipped && !t.matched ? { ...t, flipped: false } : t
          )
          this.setData({ matchTiles: reset, matchFirst: null, matchLock: false })
        }, 700)
      }
    },

    onRestart() {
      clearTimers()
      stopTts()
      if (this.data.mode === 'match') {
        this.initMatch()
        return
      }
      this.setData({ round: 0, streak: 0, done: false, feedback: '', loading: false })
      this.makeQuestion()
    },
  },
})
