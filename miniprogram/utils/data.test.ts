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
