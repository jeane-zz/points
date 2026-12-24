// 毛毛虫吃豆豆：纯布局计算（单位 rpx），不依赖小程序运行时，可单测。
// 规则：起点只有脑袋，每答对一题吃掉前方一颗豆豆、脑袋前进一步、尾巴长出一节。

export const CAT_STEP_RPX = 64 // 脑袋每吃一颗豆豆前进的距离
export const CAT_START_RPX = 62 // 起点脑袋中心 x
export const CAT_TAIL_GAP_RPX = 50 // 相邻体节中心间距（略小于体节直径，形成叠压）
export const CAT_DEFAULT_GOAL = 8 // 默认一轮吃 8 颗（与数学一轮题量一致）
export const CAT_MAX_GOAL = 8 // 上限：8 颗时 62 + 8×64 + 40 = 614rpx，仍在 654rpx 内容区内

export interface CaterpillarBean {
  id: number // 1..goal
  x: number // 中心 x（rpx）
  eaten: boolean
}

export interface CaterpillarSegment {
  id: number // 1 = 紧贴脑袋的脖子，越大越靠尾巴
  x: number // 中心 x（rpx）
  shade: number // 0/1/2 交替配色
  fresh: boolean // 最新长出的一节，触发弹出动画
}

export interface CaterpillarLayout {
  goal: number
  eaten: number
  headX: number
  beans: CaterpillarBean[]
  segments: CaterpillarSegment[]
  full: boolean
}

function toInt(value: number, fallback: number): number {
  if (typeof value !== 'number' || !isFinite(value)) return fallback
  return Math.floor(value)
}

export function clampGoal(goal: number): number {
  const n = toInt(goal, CAT_DEFAULT_GOAL)
  if (n < 1) return 1
  if (n > CAT_MAX_GOAL) return CAT_MAX_GOAL
  return n
}

export function clampEaten(eaten: number, goal: number): number {
  const n = toInt(eaten, 0)
  if (n < 0) return 0
  if (n > goal) return goal
  return n
}

export function buildCaterpillarLayout(eatenInput: number, goalInput: number): CaterpillarLayout {
  const goal = clampGoal(goalInput)
  const eaten = clampEaten(eatenInput, goal)
  const headX = CAT_START_RPX + eaten * CAT_STEP_RPX
  const beans: CaterpillarBean[] = []
  for (let i = 1; i <= goal; i += 1) {
    beans.push({ id: i, x: CAT_START_RPX + i * CAT_STEP_RPX, eaten: i <= eaten })
  }
  const segments: CaterpillarSegment[] = []
  for (let k = 1; k <= eaten; k += 1) {
    segments.push({
      id: k,
      x: headX - k * CAT_TAIL_GAP_RPX,
      shade: k % 3,
      fresh: k === eaten,
    })
  }
  return { goal, eaten, headX, beans, segments, full: eaten >= goal }
}
