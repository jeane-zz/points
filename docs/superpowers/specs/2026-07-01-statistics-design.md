# 统计页完善 设计文档

日期：2026-07-01
范围：`miniprogram/pages/statistics/*` + `miniprogram/utils/data.ts`（仅新增纯函数）
渲染方式：纯 WXML/WXSS 柱状条，零依赖（方案 A）

## 目标

当前统计页只有三个汇总数字（今日 / 本周 / 本月总分）。本次补齐两方面：

1. **趋势图表**：近 7 天、近 30 天每日得分柱状图，两张常驻。
2. **项目明细**：每个积分项目在选定周期内的完成次数 / 应完成次数 / 完成率。

## 数据层（`utils/data.ts` 新增纯函数）

不改动任何存储结构，只读现有 `app_daily_records` 并复用现有函数。

```ts
export interface DailyScorePoint { date: string; label: string; score: number }

// 区间内每天的得分，按日期升序，缺失的天补 score:0；label 为 'M/D'
export function getDailyScores(userId: string, startDate: string, endDate: string): DailyScorePoint[]

export interface TaskBreakdownItem {
  id: string; name: string; icon?: string
  completed: number   // 区间内完成次数
  possible: number    // 区间内应完成次数（分母）
  rate: number        // completed / possible，0~1；possible 为 0 时 rate = 0
}

// 区间内每个项目的完成情况，按 rate 降序
export function getTaskBreakdown(userId: string, startDate: string, endDate: string): TaskBreakdownItem[]
```

### 完成率分母 `possible` 的口径

逐天遍历区间，对每天调用现有 `getActiveTasks(userId, date)`，只把"那天真正该打卡的项目"计入分母。由此自动排除：

- 已停用的固定项目
- 节假日/周末的"按时上学"（`isSchoolDay` 已处理）
- 项目以"当前项目列表"为准（当前 tasks 快照）

`completed` 来自该天 `DailyRecord.completedTaskIds`。加分项(bonus)同样按当天是否 active 累计分母。

### 边界

- 区间统一 clamp 到 `getDateRange()` 的「近一年 ~ 今天」范围内。
- 空数据（区间内无任何记录）时，`getDailyScores` 返回补零数组，`getTaskBreakdown` 返回 possible 计算值 / completed 为 0。

## 页面结构（`statistics.wxml / wxss / ts`）

保留顶部三个汇总数字（今日 / 本周 / 本月），下方新增：

### 趋势区（两张柱状图常驻，不切换）

- 「近 7 天」：7 根粗柱，柱顶标分数，柱下标 M/D。
- 「近 30 天」：30 根细柱，仅峰值柱标数值。
- 柱高 = `score / maxScore * 100%`；`maxScore = max(该图区间最大分, 1)` 避免除零。
- 区间无记录时显示"暂无记录"占位。

### 项目明细区（带周期切换）

- 顶部一个分段切换：`近 7 天 / 近 30 天`，默认「近 7 天」。
- 该切换只控制明细区跟随的周期；两张趋势图不受影响。
- 每行：图标 + 名称 + `完成 X/Y 次` + 百分比进度条 + 右侧百分比数字。
- 按完成率降序排列。

> 取舍说明：用户希望两张趋势图同时展示且明细"跟随当前周期"。因两图常驻无单一"当前周期"，故由明细区自己的分段切换定义其周期，兼顾两个诉求。

## 交互 / TS

- `onShow`：计算近 7 天、近 30 天两个区间 → 填两张趋势图数据；按当前选中的明细周期算 `getTaskBreakdown` → 填明细。
- 点分段切换：`setData` 重算并刷新明细区。
- 全部本地同步计算，无网络请求。
- 样式沿用现有 `.section` 卡片 + 粉橙渐变风格。

## 非目标

- 不引入任何图表库。
- 不改打卡 / 存储 / 食谱等其他页面逻辑。
- 不做多用户对比、连续打卡天数等激励指标（本次未选）。
