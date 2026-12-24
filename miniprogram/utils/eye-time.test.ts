import {
  EyeTracker,
  EYE_MINUTE_MS,
  eyeDayKey,
  getEyeUsedMs,
  addEyeUsedMs,
  getEyeThresholds,
  setEyeThresholds,
  DEFAULT_EYE_THRESHOLDS,
  isReminderModalOpen,
  setReminderModalOpen,
  onReminderModalChange,
} from './eye-time'

const T0 = Date.parse('2026-12-23T02:00:00+08:00')

function setupStorage() {
  const store: Record<string, unknown> = {}
  const mockGet = wx.getStorageSync as jest.Mock
  const mockSet = wx.setStorageSync as jest.Mock
  mockGet.mockImplementation((k: string) => store[k])
  mockSet.mockImplementation((k: string, v: unknown) => { store[k] = v })
  return store
}

describe('eye-time 用眼健康计时', () => {
  let store: Record<string, unknown>

  beforeEach(() => {
    store = setupStorage()
    ;(wx.getStorageSync as jest.Mock).mockClear()
    ;(wx.setStorageSync as jest.Mock).mockClear()
  })

  test('东八区自然日归日与跨天清零', () => {
    expect(eyeDayKey(Date.parse('2026-12-22T16:00:00Z'))).toBe('2026-12-23')
    addEyeUsedMs('c1', 5 * EYE_MINUTE_MS, T0)
    expect(getEyeUsedMs('c1', T0)).toBe(5 * EYE_MINUTE_MS)
    // 次日同 key 不存在 → 归零
    expect(getEyeUsedMs('c1', T0 + 24 * 60 * 60 * 1000)).toBe(0)
  })

  test('多孩独立计时', () => {
    addEyeUsedMs('c1', 3 * EYE_MINUTE_MS, T0)
    addEyeUsedMs('c2', 7 * EYE_MINUTE_MS, T0)
    expect(getEyeUsedMs('c1', T0)).toBe(3 * EYE_MINUTE_MS)
    expect(getEyeUsedMs('c2', T0)).toBe(7 * EYE_MINUTE_MS)
  })

  test('阈值可配且有边界回退', () => {
    expect(getEyeThresholds()).toEqual(DEFAULT_EYE_THRESHOLDS)
    setEyeThresholds(5, 15)
    expect(getEyeThresholds()).toEqual({ softMin: 5, hardMin: 15 })
    setEyeThresholds(0, 0)
    expect(getEyeThresholds()).toEqual(DEFAULT_EYE_THRESHOLDS)
  })

  test('前台累计：切后台暂停、回前台续算', () => {
    let now = T0
    const reminders: string[] = []
    const tracker = new EyeTracker({ now: () => now, autoTick: false })
    tracker.setHandler((l) => reminders.push(l))

    tracker.resume('c1')
    now += 4 * EYE_MINUTE_MS
    tracker.tick()
    expect(getEyeUsedMs('c1', now)).toBe(4 * EYE_MINUTE_MS)

    tracker.pause()
    // 后台停留 1 小时不计
    now += 60 * EYE_MINUTE_MS
    tracker.resume('c1')
    expect(getEyeUsedMs('c1', now)).toBe(4 * EYE_MINUTE_MS)

    now += 6 * EYE_MINUTE_MS
    tracker.tick()
    expect(getEyeUsedMs('c1', now)).toBe(10 * EYE_MINUTE_MS)
    expect(reminders).toEqual(['soft'])
  })

  test('满 30 分钟触发强提醒，再玩 5 分钟二次确认后再次强提醒', () => {
    let now = T0
    const reminders: string[] = []
    const tracker = new EyeTracker({ now: () => now, autoTick: false })
    tracker.setHandler((l) => reminders.push(l))
    tracker.resume('c1')
    now += 30 * EYE_MINUTE_MS
    tracker.tick()
    expect(reminders).toEqual(['hard'])

    // 未确认前不重复弹
    now += EYE_MINUTE_MS
    tracker.tick()
    expect(reminders).toEqual(['hard'])

    tracker.snooze(5)
    now += 5 * EYE_MINUTE_MS
    tracker.tick()
    expect(reminders).toEqual(['hard', 'hard'])

    tracker.acknowledgeHard()
    now += 10 * EYE_MINUTE_MS
    tracker.tick()
    expect(reminders).toEqual(['hard', 'hard'])
  })

  test('切换孩子互不重置：旧孩子结算，新孩子独立累计', () => {
    let now = T0
    let active = 'c1'
    const reminders: string[] = []
    const tracker = new EyeTracker({ now: () => now, getActiveChildId: () => active, autoTick: false })
    tracker.setHandler((l) => reminders.push(l))
    tracker.resume()
    expect(tracker.getCurrentChildId()).toBe('c1')
    now += 8 * EYE_MINUTE_MS
    active = 'c2'
    tracker.tick()
    expect(tracker.getCurrentChildId()).toBe('c2')
    expect(getEyeUsedMs('c1', now)).toBe(8 * EYE_MINUTE_MS)
    expect(getEyeUsedMs('c2', now)).toBe(0)

    now += 8 * EYE_MINUTE_MS
    tracker.tick()
    expect(getEyeUsedMs('c2', now)).toBe(8 * EYE_MINUTE_MS)
    expect(reminders).toEqual([])

    active = 'c1'
    tracker.tick() // 在下一次节拍立即识别切回 c1，不把间隔记到旧孩子
    now += 2 * EYE_MINUTE_MS
    tracker.tick()
    expect(getEyeUsedMs('c1', now)).toBe(10 * EYE_MINUTE_MS)
    expect(reminders).toEqual(['soft'])
  })
})

describe('强提醒弹窗状态订阅', () => {
  afterEach(() => setReminderModalOpen(false))

  test('打开与关闭通知订阅者，取消订阅后不再收到通知', () => {
    const seen: boolean[] = []
    const off = onReminderModalChange((open) => seen.push(open))
    setReminderModalOpen(true)
    expect(isReminderModalOpen()).toBe(true)
    setReminderModalOpen(true) // 重复设置不触发
    setReminderModalOpen(false)
    off()
    setReminderModalOpen(true)
    expect(seen).toEqual([true, false])
  })
})
