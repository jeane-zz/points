/** 通用闪卡卡面模型：所有学习单元（汉字、拼音、古诗、笔顺…）共用 */
export interface FlashcardItem {
  /** 卡片唯一 id（作答记录 / 掌握度以它为准） */
  id: string
  front: {
    emoji?: string
    main: string
    sub?: string
  }
  back: {
    emoji?: string
    pinyin?: string
    main?: string
    meaning?: string
    example?: string
    words?: string[]
  }
  /** 朗读文本；缺省用正面主文本 */
  speakText?: string
  /** 正面专用录音，优先于文本朗读 */
  frontAudio?: string
}
