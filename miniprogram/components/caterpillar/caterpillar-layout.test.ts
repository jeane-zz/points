import {
  buildCaterpillarLayout,
  clampEaten,
  clampGoal,
  CAT_DEFAULT_GOAL,
  CAT_MAX_GOAL,
  CAT_START_RPX,
  CAT_STEP_RPX,
  CAT_TAIL_GAP_RPX,
} from './caterpillar-layout'

describe('caterpillar-layout', () => {
  it('默认 8 颗豆豆：起点只有脑袋，豆豆等距排在前方', () => {
    const layout = buildCaterpillarLayout(0, CAT_DEFAULT_GOAL)
    expect(layout.goal).toBe(8)
    expect(layout.eaten).toBe(0)
    expect(layout.headX).toBe(CAT_START_RPX)
    expect(layout.segments).toHaveLength(0)
    expect(layout.beans).toHaveLength(8)
    expect(layout.beans[0]).toEqual({ id: 1, x: CAT_START_RPX + CAT_STEP_RPX, eaten: false })
    expect(layout.beans[7].x).toBe(CAT_START_RPX + 8 * CAT_STEP_RPX)
    expect(layout.full).toBe(false)
  })

  it('吃一颗：脑袋落在第一颗豆豆位置，尾巴长出 1 节且标记 fresh', () => {
    const layout = buildCaterpillarLayout(1, 8)
    expect(layout.headX).toBe(CAT_START_RPX + CAT_STEP_RPX)
    expect(layout.beans[0].eaten).toBe(true)
    expect(layout.beans[1].eaten).toBe(false)
    expect(layout.segments).toEqual([
      { id: 1, x: layout.headX - CAT_TAIL_GAP_RPX, shade: 1, fresh: true },
    ])
  })

  it('吃满：full 为 true，体节数等于 goal，只有尾巴一节 fresh', () => {
    const layout = buildCaterpillarLayout(8, 8)
    expect(layout.full).toBe(true)
    expect(layout.beans.every((b) => b.eaten)).toBe(true)
    expect(layout.segments).toHaveLength(8)
    expect(layout.segments.filter((s) => s.fresh)).toHaveLength(1)
    expect(layout.segments[7].fresh).toBe(true)
    expect(layout.segments[6].fresh).toBe(false)
  })

  it('越界输入被夹紧：负数、超过目标、非整数、NaN', () => {
    expect(buildCaterpillarLayout(-3, 8).eaten).toBe(0)
    expect(buildCaterpillarLayout(99, 8).eaten).toBe(8)
    expect(buildCaterpillarLayout(2.9, 8).eaten).toBe(2)
    expect(buildCaterpillarLayout(NaN, 8).eaten).toBe(0)
  })

  it('goal 夹紧到 1..MAX_GOAL，非法值回退默认 8', () => {
    expect(clampGoal(0)).toBe(1)
    expect(clampGoal(99)).toBe(CAT_MAX_GOAL)
    expect(clampGoal(NaN)).toBe(CAT_DEFAULT_GOAL)
    expect(clampEaten(20, 5)).toBe(5)
  })

  it('最长的毛毛虫也不会越出 654rpx 内容区，豆豆不越界', () => {
    const layout = buildCaterpillarLayout(CAT_MAX_GOAL, CAT_MAX_GOAL)
    const rightEdge = layout.headX + 40 // 脑袋半径
    expect(rightEdge).toBeLessThanOrEqual(654)
    const tailX = layout.segments[layout.segments.length - 1].x
    expect(tailX - 30).toBeGreaterThanOrEqual(0)
  })
})
