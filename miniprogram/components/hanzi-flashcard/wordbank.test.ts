import {
  HANZI_DAYS,
  HANZI_GROUPS,
  HANZI_ALL_CHARS,
  SUPPLEMENT_BATCHES,
  SUPPLEMENT_ALL_CHARS,
  HANZI_WORDBANK_CHARS,
  TIER1_PRIORITY,
  TIER5_CHARS,
  HANZI_LEARNING_ORDER,
  HANZI_LEARNING_DAYS,
  getDayChars,
  getGroupDays,
  getSupplementBatch,
  getCharTier,
  getLearningDay,
  validateWordBank,
  validateSupplement,
  validateLearningOrder,
} from './wordbank'

describe('汉字字库（125 天识字计划）', () => {
  it('共 125 天，主题分组无缝覆盖 1–125 天', () => {
    expect(HANZI_DAYS.length).toBe(125)
    expect(HANZI_GROUPS[0].startDay).toBe(1)
    expect(HANZI_GROUPS[HANZI_GROUPS.length - 1].endDay).toBe(125)
    for (let i = 1; i < HANZI_GROUPS.length; i += 1) {
      expect(HANZI_GROUPS[i].startDay).toBe(HANZI_GROUPS[i - 1].endDay + 1)
    }
    HANZI_DAYS.forEach((item) => {
      expect(item.groupId).not.toBe('unknown')
    })
  })

  it('每天 8 字；第 23 天原文仅 7 字，合计 999 字', () => {
    const audit = validateWordBank()
    expect(audit.invalidDays).toEqual([23])
    expect(audit.totalChars).toBe(999)
    expect(HANZI_ALL_CHARS.length).toBe(999)
    expect(getDayChars(23)).toEqual(Array.from('秘律匠机司作者'))
    expect(getDayChars(126)).toEqual([])
  })

  it('无跨天重复字，且分组字数与天数一致', () => {
    const audit = validateWordBank()
    expect(audit.duplicates).toEqual([])
    expect(audit.uniqueChars).toBe(999)
    const groupDaysTotal = HANZI_GROUPS.reduce(
      (sum, group) => sum + getGroupDays(group.id).length,
      0
    )
    expect(groupDaysTotal).toBe(125)
  })

  it('补充常用字 3 批共 79 字，与原计划零重叠且自身无重复', () => {
    expect(SUPPLEMENT_BATCHES.map((batch) => batch.chars.length)).toEqual([20, 30, 29])
    expect(SUPPLEMENT_ALL_CHARS.length).toBe(79)
    expect(getSupplementBatch('core-function')[0]).toBe('的')
    expect(getSupplementBatch('reading-content')).toEqual(
      Array.from('见话言名比王力步事成岁喝帮丑臭朋勤懒算量等各另些且或如便即')
    )
    expect(getSupplementBatch('unknown')).toEqual([])
    const audit = validateSupplement()
    expect(audit.plannedChars).toBe(999)
    expect(audit.supplementChars).toBe(79)
    expect(audit.totalChars).toBe(1078)
    expect(audit.uniqueChars).toBe(1078)
    expect(audit.internalDuplicates).toEqual([])
    expect(audit.overlapWithPlan).toEqual([])
    expect(HANZI_WORDBANK_CHARS.length).toBe(1078)
  })
})

describe('由易到难学习序列', () => {
  it('覆盖全部 1078 字，无重复、无遗漏，档位单调不减', () => {
    const audit = validateLearningOrder()
    expect(audit.totalChars).toBe(1078)
    expect(audit.uniqueChars).toBe(1078)
    expect(audit.missingFromBank).toEqual([])
    expect(audit.extraNotInBank).toEqual([])
    expect(audit.tiersMonotonic).toBe(true)
    expect(audit.tierCounts[1]).toBeGreaterThanOrEqual(101)
    expect(audit.tierCounts[5]).toBeGreaterThanOrEqual(160)
    const sum = Object.values(audit.tierCounts).reduce((a, b) => a + b, 0)
    expect(sum).toBe(1078)
  })

  it('最易 101 字按优先级排在序列最前', () => {
    const easy = Array.from(TIER1_PRIORITY)
    expect(easy.length).toBe(101)
    expect(new Set(easy).size).toBe(101)
    expect(HANZI_LEARNING_ORDER.slice(0, 101)).toEqual(easy)
    expect(getCharTier('一')).toBe(1)
    expect(getCharTier('的')).toBe(2)
    expect(getCharTier('猩')).toBe(5)
  })

  it('优先序字面均在字库内，且 Tier1 与 Tier5 不重叠', () => {
    const bank = new Set(HANZI_WORDBANK_CHARS)
    const easy = Array.from(TIER1_PRIORITY)
    const hard = Array.from(TIER5_CHARS)
    expect(new Set(hard).size).toBe(hard.length)
    easy.forEach((char) => expect(bank.has(char)).toBe(true))
    hard.forEach((char) => expect(bank.has(char)).toBe(true))
    const easySet = new Set(easy)
    hard.forEach((char) => expect(easySet.has(char)).toBe(false))
  })

  it('按每天 8 字切分为 135 天，末日 6 字', () => {
    expect(HANZI_LEARNING_DAYS.length).toBe(135)
    expect(HANZI_LEARNING_DAYS.slice(0, 134).every((d) => d.chars.length === 8)).toBe(true)
    expect(HANZI_LEARNING_DAYS[134].chars.length).toBe(6)
    expect(getLearningDay(1)).toEqual(Array.from('一二三四五六七八'))
    expect(getLearningDay(136)).toEqual([])
  })
})
