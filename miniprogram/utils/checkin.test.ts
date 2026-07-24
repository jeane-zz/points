import {
  PRESET_CATEGORIES,
  CATEGORY_COLORS,
  MAX_CUSTOM_PROJECTS,
  MAX_CUSTOM_CATEGORIES,
  MAX_MULTI_COUNT,
  type CheckinRecord,
  formatCheckinTime,
  todayDate,
  formatDateKey,
  getWeekStart,
  getWeekEnd,
  getMonthRange,
  getDateRangeLabel,
  getMonthLabel,
  getProjectCount,
  isToday,
  getEncouragement,
} from './checkin'

const pad = (n: number) => n.toString().padStart(2, '0')

describe('checkin 常量', () => {
  it('预定义 6 个分类', () => {
    expect(PRESET_CATEGORIES).toHaveLength(6)
    expect(PRESET_CATEGORIES.every((c) => typeof c.color === 'string' && c.color.startsWith('#'))).toBe(true)
  })

  it('自定义调色板 30 色且不与预设重复', () => {
    expect(CATEGORY_COLORS).toHaveLength(30)
    const preset = new Set(PRESET_CATEGORIES.map((c) => c.color))
    expect(CATEGORY_COLORS.some((c) => preset.has(c))).toBe(false)
  })

  it('上限常量均为正数', () => {
    expect(MAX_CUSTOM_PROJECTS).toBeGreaterThan(0)
    expect(MAX_CUSTOM_CATEGORIES).toBeGreaterThan(0)
    expect(MAX_MULTI_COUNT).toBeGreaterThan(0)
  })
})

describe('formatCheckinTime', () => {
  it('格式为 HH:MM:SS', () => {
    expect(formatCheckinTime(0)).toMatch(/^\d{2}:\d{2}:\d{2}$/)
  })

  it('与本地时间的时分秒一致', () => {
    const ts = new Date(2024, 0, 1, 13, 5, 9).getTime()
    const d = new Date(ts)
    const expected = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
    expect(formatCheckinTime(ts)).toBe(expected)
  })
})

describe('todayDate', () => {
  it('返回 YYYY-MM-DD 格式', () => {
    expect(todayDate()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})

describe('formatDateKey', () => {
  it('Date 转 YYYY-MM-DD 且补零', () => {
    expect(formatDateKey(new Date(2024, 0, 5))).toBe('2024-01-05')
    expect(formatDateKey(new Date(2024, 11, 31))).toBe('2024-12-31')
  })
})

describe('getWeekStart / getWeekEnd（周一为起点）', () => {
  it('周一本身返回自身', () => {
    expect(getWeekStart(new Date(2024, 0, 1))).toBe('2024-01-01')
  })

  it('周日回退到本周一（Jan7 周日所在周始于 Jan1）', () => {
    expect(getWeekStart(new Date(2024, 0, 7))).toBe('2024-01-01')
  })

  it('周日回退到上周一（Jan14 周日→Jan8）', () => {
    expect(getWeekStart(new Date(2024, 0, 14))).toBe('2024-01-08')
  })

  it('周三回退到本周一', () => {
    expect(getWeekStart(new Date(2024, 0, 3))).toBe('2024-01-01')
  })

  it('周末为起点加 6 天', () => {
    expect(getWeekEnd('2024-01-01')).toBe('2024-01-07')
    expect(getWeekEnd(new Date(2024, 0, 3))).toBe('2024-01-07')
  })
})

describe('getMonthRange（含闰年）', () => {
  it('普通月正确', () => {
    expect(getMonthRange(new Date(2024, 0, 15))).toEqual({ start: '2024-01-01', end: '2024-01-31', days: 31 })
  })

  it('闰二月为 29 天', () => {
    expect(getMonthRange(new Date(2024, 1, 10))).toEqual({ start: '2024-02-01', end: '2024-02-29', days: 29 })
  })
})

describe('标签与文案', () => {
  it('getDateRangeLabel 中文化区间', () => {
    expect(getDateRangeLabel('2024-01-01', '2024-01-07')).toBe('1月1日 — 1月7日')
  })

  it('getMonthLabel 年月', () => {
    expect(getMonthLabel(new Date(2024, 0, 5))).toBe('2024年1月')
  })
})

describe('getProjectCount', () => {
  const records = [
    { projectId: 'a', count: 1 },
    { projectId: 'a', count: 1 },
    { projectId: 'b', count: 1 },
  ] as unknown as CheckinRecord[]

  it('统计指定项目完成次数', () => {
    expect(getProjectCount(records, 'a')).toBe(2)
    expect(getProjectCount(records, 'b')).toBe(1)
    expect(getProjectCount(records, 'x')).toBe(0)
  })
})

describe('isToday', () => {
  it('与今天一致返回 true，否则 false', () => {
    expect(isToday(todayDate())).toBe(true)
    expect(isToday('2000-01-01')).toBe(false)
  })
})

describe('getEncouragement', () => {
  it('按完成率分级返回', () => {
    expect(getEncouragement(100)).toContain('全部达成')
    expect(getEncouragement(85)).toContain('大半')
    expect(getEncouragement(60)).toContain('保持节奏')
    expect(getEncouragement(10)).toContain('每一步')
    expect(getEncouragement(0)).toContain('第一件小事')
  })
})
