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
