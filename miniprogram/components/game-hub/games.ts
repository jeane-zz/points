// 游戏入口配置：按分类小组展示，数据驱动。
// 新增游戏只需在对应分组追加一条并把 status 改为 'ready'，同时在 game-hub.wxml 接入对应组件。
// 纯本地学习入口，不写库、不计分、不挂钩打卡/积分。

export type GameStatus = 'ready' | 'coming'
export type GameTint = 'coral' | 'peach' | 'mint' | 'sky' | 'lavender'

export interface GameEntry {
  id: string
  title: string
  desc: string
  icon: string
  status: GameStatus
  tint: GameTint
}

export interface GameGroup {
  id: string
  title: string
  subtitle: string
  icon: string
  tint: GameTint
  games: GameEntry[]
}

export const GAME_GROUPS: GameGroup[] = [
  {
    id: 'chinese',
    title: '语文',
    subtitle: '识字 · 拼读 · 书写与表达',
    icon: '📖',
    tint: 'coral',
    games: [
      { id: 'hanzi', title: '汉字闪卡', desc: '翻卡认字 · 拼音组词', icon: '🀄', status: 'ready', tint: 'coral' },
      { id: 'pinyin', title: '拼音闪卡', desc: '翻卡听音 · 认读例词', icon: '🔤', status: 'ready', tint: 'peach' },
      { id: 'pinyin-sounds', title: '声母韵母表', desc: '看拼音 · 点读跟练', icon: '🔊', status: 'ready', tint: 'mint' },
      { id: 'strokes', title: '笔画顺序', desc: '逐笔跟写 · 规范书写', icon: '✍️', status: 'coming', tint: 'mint' },
      { id: 'poem', title: '古诗', desc: '诵读 · 跟读背诵', icon: '📜', status: 'coming', tint: 'lavender' },
      { id: 'reading', title: '阅读理解', desc: '看图问答 · 图文理解', icon: '🖼️', status: 'coming', tint: 'sky' },
      { id: 'speaking', title: '口语表达', desc: '看图说话 · 提示引导', icon: '💬', status: 'coming', tint: 'peach' },
    ],
  },
  {
    id: 'math',
    title: '数学',
    subtitle: '17 级进度 · 由易到难',
    icon: '🔢',
    tint: 'mint',
    games: [
      { id: 'math', title: '数学', desc: '口算 · 选择 · 填空', icon: '➕', status: 'ready', tint: 'mint' },
      { id: 'logic', title: '思维训练', desc: '图形 · 规律 · 逻辑', icon: '🧩', status: 'coming', tint: 'sky' },
    ],
  },
  {
    id: 'english',
    title: '英语',
    subtitle: '字母音 · 单词 · 情景',
    icon: '🌍',
    tint: 'sky',
    games: [
      { id: 'phonics', title: '自然拼读', desc: '字母音 · 组合发音', icon: '🔠', status: 'coming', tint: 'sky' },
      { id: 'english', title: '英语启蒙', desc: '图词闪卡 · 主题分级', icon: '🍎', status: 'coming', tint: 'peach' },
      { id: 'english-talk', title: '口语互动', desc: '听一听 · 跟读对话', icon: '🎙️', status: 'coming', tint: 'lavender' },
    ],
  },
  {
    id: 'encyclopedia',
    title: '趣味百科',
    subtitle: '艺术 · 音乐 · 科学 · 生活',
    icon: '🌈',
    tint: 'lavender',
    games: [
      { id: 'encyclopedia', title: '趣味百科', desc: '6 类素质拓展闪卡', icon: '🔭', status: 'coming', tint: 'lavender' },
    ],
  },
]
