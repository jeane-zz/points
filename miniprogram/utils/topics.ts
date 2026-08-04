// 互动话题库：支持16个话题分类。
// TopicBag 保证每个分类在轮完所有话题前不重复。
// 话题内容按 tab 分散在 topics/ 子目录下各文件中。

export { CHAT_TOPICS } from './topics/chat'
export { POEM_TOPICS } from './topics/poem'
export { WORD_TOPICS } from './topics/word'
export { QNA_TOPICS } from './topics/qna'
export { MATH_TOPICS } from './topics/math'
export { PHYSICS_TOPICS } from './topics/physics'
export { CHEMISTRY_TOPICS } from './topics/chemistry'
export { IDIOM_TOPICS } from './topics/idiom'
export { HISTORY_TOPICS } from './topics/history'
export { FAMOUS_TOPICS } from './topics/famous'
export { LIFE_COMMON_TOPICS } from './topics/life_common'
export { PROVERB_TOPICS } from './topics/proverb'
export { ASTRONOMY_TOPICS } from './topics/astronomy'
export { ANIMALS_TOPICS } from './topics/animals'
export { PLANTS_TOPICS } from './topics/plants'
export { SPACE_TOPICS } from './topics/space'

import { CHAT_TOPICS } from './topics/chat'
import { POEM_TOPICS } from './topics/poem'
import { WORD_TOPICS } from './topics/word'
import { QNA_TOPICS } from './topics/qna'
import { MATH_TOPICS } from './topics/math'
import { PHYSICS_TOPICS } from './topics/physics'
import { CHEMISTRY_TOPICS } from './topics/chemistry'
import { IDIOM_TOPICS } from './topics/idiom'
import { HISTORY_TOPICS } from './topics/history'
import { FAMOUS_TOPICS } from './topics/famous'
import { LIFE_COMMON_TOPICS } from './topics/life_common'
import { PROVERB_TOPICS } from './topics/proverb'
import { ASTRONOMY_TOPICS } from './topics/astronomy'
import { ANIMALS_TOPICS } from './topics/animals'
import { PLANTS_TOPICS } from './topics/plants'
import { SPACE_TOPICS } from './topics/space'

// ─────── 统一分类与洗牌袋 ───────
export type TopicCategory = 'chat' | 'poem' | 'word' | 'qna' | 'math' | 'physics' | 'chemistry' | 'idiom' | 'history' | 'famous' | 'life_common' | 'proverb' | 'astronomy' | 'animals' | 'plants' | 'space'

export const CATEGORY_META: Record<TopicCategory, { label: string; emoji: string }> = {
  chat: { label: '聊天', emoji: '💬' },
  poem: { label: '古诗', emoji: '📜' },
  word: { label: '英语', emoji: '🔤' },
  qna: { label: '为什么', emoji: '❓' },
  math: { label: '数学', emoji: '🔢' },
  physics: { label: '物理', emoji: '⚡' },
  chemistry: { label: '化学', emoji: '🧪' },
  idiom: { label: '成语', emoji: '📖' },
  history: { label: '历史', emoji: '🏛️' },
  famous: { label: '名人', emoji: '🌟' },
  life_common: { label: '常识', emoji: '💡' },
  proverb: { label: '谚语', emoji: '📘' },
  astronomy: { label: '天文', emoji: '🔭' },
  animals: { label: '动物', emoji: '🐾' },
  plants: { label: '植物', emoji: '🌿' },
  space: { label: '航天', emoji: '🚀' },
}

export const TOPIC_BY_CATEGORY: Record<TopicCategory, string[]> = {
  chat: CHAT_TOPICS,
  poem: POEM_TOPICS,
  word: WORD_TOPICS,
  qna: QNA_TOPICS,
  math: MATH_TOPICS,
  physics: PHYSICS_TOPICS,
  chemistry: CHEMISTRY_TOPICS,
  idiom: IDIOM_TOPICS,
  history: HISTORY_TOPICS,
  famous: FAMOUS_TOPICS,
  life_common: LIFE_COMMON_TOPICS,
  proverb: PROVERB_TOPICS,
  astronomy: ASTRONOMY_TOPICS,
  animals: ANIMALS_TOPICS,
  plants: PLANTS_TOPICS,
  space: SPACE_TOPICS,
}

/** 构建 tab 标签映射：用于 wxml 动态渲染 */
export function buildTabLabels(): Record<string, string> {
  const map: Record<string, string> = {}
  for (const [key, meta] of Object.entries(CATEGORY_META)) {
    map[key] = `${meta.emoji} ${meta.label}`
  }
  return map
}

/**
 * 话题洗牌袋：保证在轮完当前分类所有话题前不会重复。
 * 内部 Fisher–Yates 洗牌后依次取出，取完重新洗牌。
 */
class TopicBag {
  private queue: number[]
  private topicCount: number
  private category: TopicCategory

  constructor(category: TopicCategory) {
    this.queue = []
    this.topicCount = 0
    this.category = category
    this.topicCount = TOPIC_BY_CATEGORY[category].length
    this.shuffle()
  }

  private shuffle() {
    this.queue = Array.from({ length: this.topicCount }, (_, i) => i)
    for (let i = this.queue.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      const t = this.queue[i]
      this.queue[i] = this.queue[j]
      this.queue[j] = t
    }
  }

  /** 取出下一个不重复的索引 */
  next(): number {
    if (this.queue.length === 0) this.shuffle()
    return this.queue.pop()!
  }

  /** 获取当前分类 */
  getCategory(): TopicCategory {
    return this.category
  }
}

/** 各分类的洗牌袋单例 */
const bagMap = new Map<TopicCategory, TopicBag>()

export function getTopicBag(category: TopicCategory): TopicBag {
  let bag = bagMap.get(category)
  if (!bag) {
    bag = new TopicBag(category)
    bagMap.set(category, bag)
  }
  return bag
}

// 兼容旧代码：默认睡前聊天
export const topicBag = getTopicBag('chat')

// 随机选一个话题（指定分类）
export function pickTopic(category: TopicCategory = 'chat'): { index: number; text: string } {
  const topics = TOPIC_BY_CATEGORY[category]
  const index = Math.floor(Math.random() * topics.length)
  return { index, text: topics[index] }
}

/**
 * 主题洗牌袋：保证 16 个分类在轮完一遍前不重复。
 * 用于「随机主题」模式：一次转动 = 先随机选分类，再从该分类随机取一条话题。
 */
class CategoryBag {
  private queue: TopicCategory[]
  private readonly all: TopicCategory[]

  constructor() {
    this.all = Object.keys(CATEGORY_META) as TopicCategory[]
    this.queue = []
    this.shuffle()
  }

  private shuffle() {
    this.queue = [...this.all]
    for (let i = this.queue.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      const t = this.queue[i]
      this.queue[i] = this.queue[j]
      this.queue[j] = t
    }
  }

  /** 取出下一个不重复的分类 */
  next(): TopicCategory {
    if (this.queue.length === 0) this.shuffle()
    return this.queue.pop()!
  }
}

const categoryBag = new CategoryBag()

/**
 * 一次转动 = 随机主题 + 随机话题。
 * 主题用主题洗牌袋（16 类轮完不重复），话题用各分类的 TopicBag（同分类话题轮完不重复）。
 * 返回 { category, index, text }。
 */
export function pickRandomTopic(): { category: TopicCategory; index: number; text: string } {
  const category = categoryBag.next()
  const bag = getTopicBag(category)
  const index = bag.next()
  return { category, index, text: TOPIC_BY_CATEGORY[category][index] || '' }
}
