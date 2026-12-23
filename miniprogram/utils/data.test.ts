import {
  ENCOURAGEMENTS,
  getRandomEncouragement,
  pickEncouragement,
  FIXED_TASKS,
  REWARD_CATEGORIES,
  DEFAULT_BUDGET_PLAN,
  MAX_CUSTOM_TASKS,
  getActiveFamilyId,
  isSpectator,
  getRole,
  setFamilyState,
  setRoleOverride,
  resetFamilyState,
  formatDate,
  getWeekStart,
  todayCST,
  addBonusTask,
  removeBonusTask,
  getBonusTasks,
  resolveTaskById,
  addPenaltyTask,
  removePenaltyTask,
  getPenaltyTasks,
  addCustomTask,
  removeCustomTask,
  getCustomTasks,
  computeTaskBreakdown,
  DailyRecord,
  defaultPoints,
  inRange,
  clampPoints,
  POSITIVE_RANGE,
  PENALTY_RANGE,
  DEFAULT_POINTS,
  getFixedPoints,
  setFixedPoints,
  buildSnapshot,
  computeScore,
  computeBonusPenaltyStats,
  TaskSnapshot,
  ConfigShape,
  mergeConfigPatch,
  getDayType,
  DAY_TYPE_LABEL,
  loadConfig,
} from './data'

describe('鼓励话术', () => {
  it('getRandomEncouragement 命中预设数组', () => {
    for (let i = 0; i < 50; i++) {
      expect(ENCOURAGEMENTS).toContain(getRandomEncouragement())
    }
  })

  it('pickEncouragement 返回合法 index 与对应文本', () => {
    for (let i = 0; i < 50; i++) {
      const r = pickEncouragement()
      expect(r.index).toBeGreaterThanOrEqual(0)
      expect(r.index).toBeLessThan(ENCOURAGEMENTS.length)
      expect(r.text).toBe(ENCOURAGEMENTS[r.index])
    }
  })

  it('ENCOURAGEMENTS 共 20 条', () => {
    expect(ENCOURAGEMENTS).toHaveLength(20)
  })
})

describe('固定任务种子', () => {
  it('9 个固定任务且 id 唯一', () => {
    expect(FIXED_TASKS).toHaveLength(9)
    const ids = new Set(FIXED_TASKS.map((t) => t.id))
    expect(ids.size).toBe(FIXED_TASKS.length)
    expect(FIXED_TASKS.every((t) => t.type === 'fixed')).toBe(true)
  })
})

describe('积分兑换元信息', () => {
  it('三类奖励分类齐全', () => {
    expect(REWARD_CATEGORIES).toEqual([
      { key: 'cash', label: '换现金', icon: '💰' },
      { key: 'thing', label: '买东西', icon: '🎁' },
      { key: 'fun', label: '玩乐', icon: '🎡' },
    ])
  })

  it('默认预算三类占比和为 100', () => {
    expect(DEFAULT_BUDGET_PLAN.enabled).toBe(false)
    const { cash, thing, fun } = DEFAULT_BUDGET_PLAN.allocations
    expect(cash + thing + fun).toBe(100)
  })

  it('自定义任务上限常量', () => {
    expect(MAX_CUSTOM_TASKS).toBe(20)
  })
})

describe('家庭角色权限门控', () => {
  beforeEach(() => {
    setRoleOverride(null)
    resetFamilyState()
  })

  it('无家庭态时默认空与 user 角色', () => {
    expect(getActiveFamilyId()).toBe('')
    expect(isSpectator()).toBe(false)
    expect(getRole()).toBe('user')
  })

  it('管理员家庭态生效', () => {
    setFamilyState({ familyId: 'F1', role: 'admin', inviteCode: 'IC' })
    expect(getActiveFamilyId()).toBe('F1')
    expect(isSpectator()).toBe(false)
    expect(getRole()).toBe('admin')
  })

  it('身份预览覆盖：管理员临时切普通用户', () => {
    setFamilyState({ familyId: 'F1', role: 'admin', inviteCode: 'IC' })
    setRoleOverride('user')
    expect(getRole()).toBe('user')
    setRoleOverride(null)
    expect(getRole()).toBe('admin')
  })

  it('resetFamilyState 清空后回退默认', () => {
    setFamilyState({ familyId: 'F1', role: 'admin', inviteCode: 'IC' })
    resetFamilyState()
    expect(getActiveFamilyId()).toBe('')
    expect(getRole()).toBe('user')
  })
})

describe('日期工具', () => {
  it('formatDate 输出 YYYY-MM-DD', () => {
    expect(formatDate(new Date(2024, 0, 5))).toBe('2024-01-05')
  })

  it('getWeekStart 与 checkin 一致（周一为起点）', () => {
    expect(getWeekStart(new Date(2024, 0, 14))).toBe('2024-01-08')
    expect(getWeekStart(new Date(2024, 0, 1))).toBe('2024-01-01')
  })
})

describe('时区归日（R9/E5）', () => {
  it('非东八区设备的 UTC 瞬时也能正确归到东八区日期', () => {
    // 2026-07-28T20:00:00Z → 东八区 2026-07-29 04:00 → 应归 2026-07-29
    expect(formatDate(new Date('2026-07-28T20:00:00Z'))).toBe('2026-07-29')
    // 2026-07-28T15:00:00Z → 东八区 2026-07-28 23:00 → 仍归 2026-07-28
    expect(formatDate(new Date('2026-07-28T15:00:00Z'))).toBe('2026-07-28')
  })

  it('todayCST 返回 YYYY-MM-DD 且落在合理范围', () => {
    const t = todayCST()
    expect(t).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('getWeekStart 对东八区跨日边界仍从周一开始', () => {
    // 2026-07-28T20:00:00Z 归为 2026-07-29（周三），其周一应为 2026-07-27
    expect(getWeekStart(new Date('2026-07-28T20:00:00Z'))).toBe('2026-07-27')
  })
})

describe('加分/减分项软删除与历史还原', () => {
  const uid = 'del_user_soft'

  it('加分项删除后从激活列表消失，但 resolveTaskById 仍可按 id 还原并标记 deleted', () => {
    addBonusTask(uid, '额外阅读')
    const added = getBonusTasks(uid).find((t) => t.name === '额外阅读')
    expect(added).toBeTruthy()
    expect(getBonusTasks(uid).some((t) => t.id === added!.id)).toBe(true)

    removeBonusTask(uid, added!.id)
    // 激活列表（打卡/设置）不再包含已删除项
    expect(getBonusTasks(uid).some((t) => t.id === added!.id)).toBe(false)
    // 历史记录仍可按 id 还原名称，并标记 deleted
    const resolved = resolveTaskById(uid, added!.id)
    expect(resolved).not.toBeNull()
    expect(resolved!.name).toBe('额外阅读')
    expect(resolved!.deleted).toBe(true)
  })

  it('新增加分项不会把已软删除的项清掉（保留历史可还原性）', () => {
    addBonusTask(uid, '额外阅读')
    const old = getBonusTasks(uid).find((t) => t.name === '额外阅读')!
    removeBonusTask(uid, old.id)
    addBonusTask(uid, '另一项')
    // 旧项仍可被还原
    expect(resolveTaskById(uid, old.id)!.deleted).toBe(true)
    // 激活列表只含未删除的新项（不含旧的）
    expect(getBonusTasks(uid).some((t) => t.id === old.id)).toBe(false)
    expect(getBonusTasks(uid).some((t) => t.name === '另一项')).toBe(true)
  })

  it('减分项软删除后同样可被 resolveTaskById 还原', () => {
    addPenaltyTask(uid, '超时看电视')
    const added = getPenaltyTasks(uid).find((t) => t.name === '超时看电视')
    expect(added).toBeTruthy()
    removePenaltyTask(uid, added!.id)
    expect(getPenaltyTasks(uid).some((t) => t.id === added!.id)).toBe(false)
    const resolved = resolveTaskById(uid, added!.id)
    expect(resolved).not.toBeNull()
    expect(resolved!.deleted).toBe(true)
  })

  it('resolveTaskById 对固定任务按 id 返回（含历史停用项兜底）', () => {
    expect(resolveTaskById(uid, 'school')!.id).toBe('school')
  })
})

describe('自定义项软删除与历史还原', () => {
  const uid = 'del_user_custom'

  it('自定义项删除后从激活列表消失，但 resolveTaskById 仍可按 id 还原并标记 deleted', () => {
    addCustomTask(uid, '帮忙做家务')
    const added = getCustomTasks(uid).find((t) => t.name === '帮忙做家务')
    expect(added).toBeTruthy()
    expect(getCustomTasks(uid).some((t) => t.id === added!.id)).toBe(true)

    removeCustomTask(uid, added!.id)
    // 激活列表（打卡/设置）不再包含已删除项
    expect(getCustomTasks(uid).some((t) => t.id === added!.id)).toBe(false)
    // 历史记录仍可按 id 还原名称，并标记 deleted
    const resolved = resolveTaskById(uid, added!.id)
    expect(resolved).not.toBeNull()
    expect(resolved!.name).toBe('帮忙做家务')
    expect(resolved!.deleted).toBe(true)
  })

  it('新增同名自定义项不会把已软删除的项清掉（验证全量写回 + 唯一 id）', () => {
    addCustomTask(uid, '帮忙做家务')
    const old = getCustomTasks(uid).find((t) => t.name === '帮忙做家务')!
    removeCustomTask(uid, old.id)
    addCustomTask(uid, '帮忙做家务') // 同名重加，应生成新 id
    // 旧项仍可被还原且为 deleted
    expect(resolveTaskById(uid, old.id)!.deleted).toBe(true)
    // 激活列表只含未删除的新项（旧 id 不在，新项名相同但 id 不同）
    expect(getCustomTasks(uid).some((t) => t.id === old.id)).toBe(false)
    expect(getCustomTasks(uid).filter((t) => t.name === '帮忙做家务').length).toBe(1)
  })

  it('配额只计未删除项（已删除不占 MAX_CUSTOM_TASKS 名额）', () => {
    // 删掉上面用例遗留的 1 个活跃项，重置为干净基线
    getCustomTasks(uid).forEach((t) => removeCustomTask(uid, t.id))
    expect(getCustomTasks(uid).length).toBe(0)
    // 反复增删到逼近上限，验证已删除不占名额
    for (let i = 0; i < MAX_CUSTOM_TASKS; i++) {
      addCustomTask(uid, `项_${i}`)
      const cur = getCustomTasks(uid).find((t) => t.name === `项_${i}`)!
      removeCustomTask(uid, cur.id) // 立即软删除
    }
    // 已删除项不计入，因此仍可新增 MAX_CUSTOM_TASKS 个活跃项
    for (let i = 0; i < MAX_CUSTOM_TASKS; i++) {
      addCustomTask(uid, `活跃_${i}`)
    }
    expect(getCustomTasks(uid).length).toBe(MAX_CUSTOM_TASKS)
  })

  it('不同 userId 的自定义项互不影响（按用户隔离）', () => {
    const a = 'iso_user_a'
    const b = 'iso_user_b'
    addCustomTask(a, 'A 专属')
    const aId = getCustomTasks(a).find((t) => t.name === 'A 专属')!.id
    removeCustomTask(a, aId)
    // B 从未添加过，应无任何自定义项，也不应看到 A 的已删除项
    expect(getCustomTasks(b).length).toBe(0)
    expect(resolveTaskById(b, aId)).toBeNull()
    // A 的已删除项仍只在 A 名下可还原
    expect(resolveTaskById(a, aId)!.deleted).toBe(true)
  })
})

describe('统计明细包含已删除/历史项', () => {
  const uid = 'bd_user'
  const rec = (date: string, ids: string[]): DailyRecord => ({ userId: uid, date, completedTaskIds: ids, mealStatus: {} })

  it('被软删除的加分项仍出现在项目明细中', () => {
    addBonusTask(uid, '自己擦屁股')
    const task = getBonusTasks(uid).find((t) => t.name === '自己擦屁股')!
    const records = [rec('2026-07-25', [task.id])]

    // 删除前：明细正常包含，完成 1 次
    let bd = computeTaskBreakdown(records, uid, '2026-07-25', '2026-07-25')
    expect(bd.find((b) => b.id === task.id)?.completed).toBe(1)

    // 软删除后：明细仍应保留该历史完成项（按 id 还原），不应丢失
    removeBonusTask(uid, task.id)
    bd = computeTaskBreakdown(records, uid, '2026-07-25', '2026-07-25')
    const row = bd.find((b) => b.id === task.id)
    expect(row).toBeTruthy()
    expect(row!.completed).toBe(1)
    expect(row!.type).toBe('bonus')
  })

  it('删除后重加导致 id 变化的历史项也能还原', () => {
    addBonusTask(uid, '睡前阅读')
    const oldTask = getBonusTasks(uid).find((t) => t.name === '睡前阅读')!
    const records = [rec('2026-07-20', [oldTask.id])]
    removeBonusTask(uid, oldTask.id) // 删除（旧 id）
    addBonusTask(uid, '睡前阅读')    // 重加（新 id）

    const bd = computeTaskBreakdown(records, uid, '2026-07-20', '2026-07-20')
    const row = bd.find((b) => b.id === oldTask.id)
    expect(row).toBeTruthy()
    expect(row!.name).toBe('睡前阅读')
    expect(row!.completed).toBe(1)
  })
})

describe('分值区间与默认值（R1/R2）', () => {
  it('DEFAULT_POINTS 与区间常量正确', () => {
    expect(DEFAULT_POINTS).toEqual({ fixed: 1, bonus: 1, custom: 1, penalty: -1 })
    expect(POSITIVE_RANGE).toEqual({ min: 1, max: 5 })
    expect(PENALTY_RANGE).toEqual({ min: -5, max: -1 })
  })

  it('defaultPoints 按类型回退', () => {
    expect(defaultPoints('fixed')).toBe(1)
    expect(defaultPoints('bonus')).toBe(1)
    expect(defaultPoints('custom')).toBe(1)
    expect(defaultPoints('penalty')).toBe(-1)
  })

  it('inRange 区分正/负类型区间', () => {
    expect(inRange('fixed', 1)).toBe(true)
    expect(inRange('fixed', 5)).toBe(true)
    expect(inRange('fixed', 0)).toBe(false)
    expect(inRange('fixed', 6)).toBe(false)
    expect(inRange('fixed', 2.5)).toBe(false)
    expect(inRange('penalty', -5)).toBe(true)
    expect(inRange('penalty', -1)).toBe(true)
    expect(inRange('penalty', 0)).toBe(false)
    expect(inRange('penalty', -6)).toBe(false)
  })

  it('clampPoints 越界抛 RangeError，边界内返回整数', () => {
    expect(clampPoints('fixed', 3)).toBe(3)
    expect(clampPoints('fixed', 3.6)).toBe(4)
    expect(() => clampPoints('fixed', 0)).toThrow(RangeError)
    expect(() => clampPoints('fixed', 9)).toThrow(RangeError)
    expect(() => clampPoints('penalty', 1)).toThrow(RangeError)
    expect(clampPoints('penalty', -3)).toBe(-3)
  })

  it('新增加分/减分/自定义项带默认 points', () => {
    const uid = 'pt_seed_user'
    addBonusTask(uid, '加分种子')
    addPenaltyTask(uid, '减分种子')
    addCustomTask(uid, '自定义种子')
    expect(getBonusTasks(uid).find((t) => t.name === '加分种子')!.points).toBe(1)
    expect(getPenaltyTasks(uid).find((t) => t.name === '减分种子')!.points).toBe(-1)
    expect(getCustomTasks(uid).find((t) => t.name === '自定义种子')!.points).toBe(1)
  })

  it('固定项分值：未覆盖回退默认 1，覆盖后走 fixedTaskPoints（R2）', () => {
    const uid = 'pt_fixed_user'
    expect(getFixedPoints(uid, 'wake')).toBe(1)
    setFixedPoints(uid, 'wake', 3)
    expect(getFixedPoints(uid, 'wake')).toBe(3)
    // 越界应抛错（不污染缓存）
    expect(() => setFixedPoints(uid, 'wake', 9)).toThrow(RangeError)
    expect(getFixedPoints(uid, 'wake')).toBe(3)
    // 其他固定项不受影响
    expect(getFixedPoints(uid, 'sleep')).toBe(1)
  })
})

describe('打卡快照与统一计分（R3/R4）', () => {
  const uid = 'snap_user'
  const snap = (id: string, name: string, type: any, points?: number): TaskSnapshot => ({ id, name, type, points })

  it('buildSnapshot 仅取历史所需字段', () => {
    const s = buildSnapshot({ id: 'wake', name: '按时起床', type: 'fixed', enabled: true, icon: '⏰', points: 2 })
    expect(s).toEqual({ id: 'wake', name: '按时起床', icon: '⏰', type: 'fixed', points: 2 })
  })

  it('computeScore 优先按快照 points 求和（与 completedTaskIds 不一致也不影响）', () => {
    const rec: DailyRecord = {
      userId: uid,
      date: '2026-07-28',
      completedTaskIds: ['wake'],
      completedTaskSnapshots: [snap('wake', '按时起床', 'fixed', 3), snap('penalty_tantrum', '发脾气', 'penalty', -2)],
      mealStatus: {},
    }
    // 快照求和：3 + (-2) = 1，与 completedTaskIds 数量无关
    expect(computeScore(rec)).toBe(1)
  })

  it('computeScore 无快照时按 id 解析 points 兜底', () => {
    addBonusTask(uid, '额外阅读半小时')
    const t = getBonusTasks(uid).find((x) => x.name === '额外阅读半小时')!
    const rec: DailyRecord = { userId: uid, date: '2026-07-28', completedTaskIds: [t.id], mealStatus: {} }
    expect(computeScore(rec)).toBe(1) // bonus 默认 1
  })

  it('computeBonusPenaltyStats 按快照 points 拆分加/减（R3）', () => {
    const rec: DailyRecord = {
      userId: uid,
      date: '2026-07-28',
      completedTaskIds: [],
      completedTaskSnapshots: [
        snap('wake', '按时起床', 'fixed', 2),
        snap('bonus_help', '帮忙', 'bonus', 1),
        snap('penalty_tantrum', '发脾气', 'penalty', -3),
      ],
      mealStatus: {},
    }
    const stats = computeBonusPenaltyStats([rec], uid, '2026-07-28')
    expect(stats.daily.bonus).toBe(3) // 2 + 1
    expect(stats.daily.penalty).toBe(3) // |-3|
  })
})

describe('配置并发合并 mergeConfigPatch（R6）', () => {
  const base: ConfigShape = {
    users: [
      { id: 'u1', name: '宝贝' },
      { id: 'u2', name: '哥哥' },
    ],
    customTasks: {},
    bonusTasks: { u1: [{ id: 'b1', name: '早起', type: 'bonus', enabled: true }] },
    penaltyTasks: {},
    disabledFixedTasks: {},
    fixedTaskOrder: {},
    fixedTaskPoints: { u1: { school: 2 } },
    holidayRules: [],
    reminder: { enabled: true, time: '20:30' },
    rewards: [],
    rewardsEnabled: false,
    budgetPlan: { enabled: false, allocations: { cash: 30, thing: 40, fun: 30 } },
    version: 5,
  }

  it('users 按 id 合并：同名覆盖、新增追加、保留未改项', () => {
    const patch: Partial<ConfigShape> = {
      users: [
        { id: 'u2', name: '哥哥改名' },
        { id: 'u3', name: '妹妹' },
      ],
    }
    const m = mergeConfigPatch(base, patch)
    expect(m.users).toHaveLength(3)
    expect(m.users.find((u) => u.id === 'u2')!.name).toBe('哥哥改名')
    expect(m.users.find((u) => u.id === 'u3')!.name).toBe('妹妹')
    expect(m.users.find((u) => u.id === 'u1')!.name).toBe('宝贝')
  })

  it('*Tasks 数组按 id 合并，不丢对方项', () => {
    const patch: Partial<ConfigShape> = {
      bonusTasks: { u1: [{ id: 'b2', name: '练琴', type: 'bonus', enabled: true }] },
    }
    const m = mergeConfigPatch(base, patch)
    expect(m.bonusTasks.u1).toHaveLength(2)
    expect(m.bonusTasks.u1.map((t) => t.id).sort()).toEqual(['b1', 'b2'])
  })

  it('fixedTaskPoints 按 userId->taskId 合并', () => {
    const patch: Partial<ConfigShape> = { fixedTaskPoints: { u1: { school: 3, read: 4 } } }
    const m = mergeConfigPatch(base, patch)
    expect(m.fixedTaskPoints.u1.school).toBe(3)
    expect(m.fixedTaskPoints.u1.read).toBe(4)
  })

  it('其余字段浅覆盖，且 version 不被 patch 覆盖（由云端维护）', () => {
    const patch: Partial<ConfigShape> = {
      rewardsEnabled: true,
      reminder: { enabled: false, time: '21:00' },
      version: 99,
    }
    const m = mergeConfigPatch(base, patch)
    expect(m.rewardsEnabled).toBe(true)
    expect(m.reminder.time).toBe('21:00')
    expect(m.version).toBe(5)
  })
})

describe('时区统一 todayCST / getWeekStart（R9/E5）', () => {
  afterEach(() => {
    jest.useRealTimers()
  })

  it('非东八区设备的当前时刻归到东八区日期（当地 23:30 美东 = CST 次日）', () => {
    // 美东夏令时 UTC-4：当地 2026-07-28 23:30 -> UTC 2026-07-29 03:30 -> +8h = 2026-07-29 CST
    const epoch = Date.UTC(2026, 6, 29, 3, 30, 0)
    jest.useFakeTimers().setSystemTime(new Date(epoch))
    expect(todayCST()).toBe('2026-07-29')
  })

  it('东八区午夜边界：当地 00:30 -> CST 同日', () => {
    // UTC = 2026-07-28 16:30 -> +8h = 2026-07-29 00:30 CST（即 CST 7/29 凌晨）
    const epoch = Date.UTC(2026, 6, 28, 16, 30, 0)
    jest.useFakeTimers().setSystemTime(new Date(epoch))
    expect(todayCST()).toBe('2026-07-29')
  })

  it('getWeekStart 周日起点回退到本周一（UTC 安全，无关设备时区）', () => {
    // 2026-07-26 为周日 -> 周一 2026-07-20
    expect(getWeekStart('2026-07-26')).toBe('2026-07-20')
    // 2026-07-27 为周一 -> 同日
    expect(getWeekStart('2026-07-27')).toBe('2026-07-27')
    // 2026-07-29 为周三 -> 周一 2026-07-27
    expect(getWeekStart('2026-07-29')).toBe('2026-07-27')
  })
})

describe('当前打卡类型 getDayType', () => {
  it('工作日为上学日，周六周日为周末', () => {
    expect(getDayType('2026-12-23')).toBe('school') // 周三
    expect(getDayType('2026-12-26')).toBe('weekend') // 周六
    expect(getDayType('2026-12-27')).toBe('weekend') // 周日
    expect(DAY_TYPE_LABEL.school).toBe('上学日')
    expect(DAY_TYPE_LABEL.weekend).toBe('周末')
    expect(DAY_TYPE_LABEL.holiday).toBe('节假日')
  })

  it('配置了节假日规则的工作日判为节假日，周末优先于节假日', async () => {
    const callFunction = wx.cloud.callFunction as unknown as jest.Mock
    callFunction.mockImplementation((opts: { success?: (res: { result: unknown }) => void }) => {
      opts.success?.({
        result: {
          ok: true,
          data: { holidayRules: [{ date: '2026-12-24' }, { date: '2026-12-26' }] },
        },
      })
    })
    await loadConfig()
    expect(getDayType('2026-12-24')).toBe('holiday') // 周四，命中午节假日规则
    expect(getDayType('2026-12-26')).toBe('weekend') // 周六，周末优先
    expect(getDayType('2026-12-23')).toBe('school')
    // 恢复空配置，避免影响同文件后续（当前已在末尾）
    callFunction.mockImplementation((opts: { success?: (res: { result: unknown }) => void }) => {
      opts.success?.({ result: { ok: true, data: null } })
    })
    await loadConfig()
    expect(getDayType('2026-12-24')).toBe('school')
  })
})
