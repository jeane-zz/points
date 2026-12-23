import { getWeekRangeKey, toWeeklyLearningView, buildWeeklyLearning, toLearningOverview } from './weekly'
import { WeeklyLearningSummary } from './mastery'

describe('weekly 周报学习块', () => {
  test('自然周范围按周一至周日', () => {
    // 2026-12-23 是周三
    expect(getWeekRangeKey(new Date(2026, 11, 23))).toEqual({ weekStart: '2026-12-21', weekEnd: '2026-12-27' })
    // 周日归属本周
    expect(getWeekRangeKey(new Date(2026, 11, 27))).toEqual({ weekStart: '2026-12-21', weekEnd: '2026-12-27' })
    // 周一
    expect(getWeekRangeKey(new Date(2026, 11, 21))).toEqual({ weekStart: '2026-12-21', weekEnd: '2026-12-27' })
  })

  test('展示字段：正确率按题量加权、时长换算分钟', () => {
    const summary: WeeklyLearningSummary = { literacyCount: 7, accuracy: 0.825, studyDuration: 125000, answerCount: 40 }
    expect(toWeeklyLearningView(summary)).toEqual({
      literacyCount: 7,
      accuracyPct: '83%',
      durationMin: 2,
      answerCount: 40,
    })
    expect(toWeeklyLearningView({ literacyCount: 0, accuracy: null, studyDuration: 0, answerCount: 0 }).accuracyPct).toBe('—')
  })

  test('聚合：识字量按本周 mastered 去重，与打卡数据无关', () => {
    const t = Date.parse('2026-12-23T10:00:00+08:00')
    const answers = [
      { cardId: '一', correct: true, duration: 1000, at: t },
      { cardId: '二', correct: true, duration: 1000, at: t },
      { cardId: '三', correct: false, duration: 500, at: t },
    ]
    const masteries = [
      { cardId: '一', status: 'mastered', masteredAt: t },
      { cardId: '一', status: 'mastered', masteredAt: t + 1000 },
      { cardId: '四', status: 'mastered', masteredAt: Date.parse('2026-12-15T10:00:00+08:00') },
    ]
    expect(buildWeeklyLearning(answers, masteries, '2026-12-21', '2026-12-27')).toEqual({
      literacyCount: 1,
      accuracy: 0.667,
      studyDuration: 2500,
      answerCount: 3,
    })
  })

  test('累计学习概况：汇总各模块作答量、正确率与最高等级', () => {
    expect(toLearningOverview(undefined)).toEqual({
      totalAnswers: 0,
      correctAnswers: 0,
      accuracyPct: '—',
      level: 1,
    })
    expect(
      toLearningOverview([
        { moduleId: 'hanzi', level: 2, totalAnswers: 30, correctAnswers: 27 },
        { moduleId: 'pinyin', level: 3, totalAnswers: 10, correctAnswers: 6 },
      ])
    ).toEqual({ totalAnswers: 40, correctAnswers: 33, accuracyPct: '83%', level: 3 })
  })
})
