# 设计：微信用户个人打卡模块

## 1. 架构与模块边界

```
小程序端                                    云函数 db/index.js
─────────────                             ───────────────────
pages/checkin/  (个人打卡页 3 Tab)          getCheckinProjects → 查 checkinProjects(where userId)
  ├─ today   (今日打卡 + 时间轴)             saveCheckinRecord  → 写 checkinRecords
  ├─ week    (周视图 + 分类统计)             getCheckinRecords  → 聚合查询(按日期范围)
  └─ month   (月视图 + 热力图 + 统计)        getWeekStats       → 周分类统计聚合
pages/index/  (首页入口按钮)                getMonthStats      → 月分类统计聚合
utils/data.ts (封装 callDb)                saveCheckinProject → 写 checkinProjects
utils/checkin.ts (新增：打卡专用工具)        deleteCheckinProject → 删项目(不影响记录)
```

**职责划分**：
- **云函数**：新增 7 个 action，不依赖家庭身份（仅凭 OPENID 隔离数据）
- **checkin 页**：3 个 Tab 各自独立数据加载，公用页面级分类/项目缓存
- **首页入口**：底部导航栏新增入口按钮，`navigateTo('/pages/checkin/checkin')`
- **utils/data.ts**：新增 checkin 相关类型与 API 封装

## 2. 数据模型

### 2.1 `checkinProjects` 集合（新建）
```ts
{
  _id: string          // 自动生成
  userId: string       // openid（索引字段）
  name: string         // 项目名称 1-15 字
  type: 'once' | 'multi'  // 单次/多次
  categoryId: string   // 分类ID（'health'/'habit'/'discipline'/'relax'/'learn'/'other' 或自定义ID）
  categoryName: string // 冗余：分类名称（方便查询时展示）
  categoryColor: string // 冗余：分类颜色 HEX
  isPreset: boolean    // 是否预置项目（true 不可删除）
  sortOrder: number    // 排序序号
  enabled: boolean     // 是否启用（默认 true）
  createdAt: Date
  updatedAt: Date
}
```

### 2.2 `checkinCategories` 集合（新建，存储用户自定义分类）
```ts
{
  _id: string          // 自动生成
  userId: string       // openid
  name: string         // 分类名称 1-6 字
  color: string        // 颜色 HEX（从 30 色调色板选取）
  isCustom: boolean    // true=自定义, false=预定义
  createdAt: Date
}
```

### 2.3 `checkinRecords` 集合（新建）
```ts
{
  _id: string              // 自动生成
  userId: string           // openid（索引字段）
  date: string             // 日期 YYYY-MM-DD（索引字段）
  projectId: string        // 关联 checkinProjects._id
  projectName: string      // 冗余：项目名称
  projectType: string      // 冗余：'once' | 'multi'
  categoryId: string       // 冗余：分类 ID
  categoryColor: string    // 冗余：分类颜色（时间轴着色）
  timestamp: Date          // 精确打卡时间
  count: number            // 本次打卡计数（once=1, multi=第N次）
}
```

**索引设计**：
- `checkinProjects`: `userId` 单字段索引
- `checkinCategories`: `userId` 单字段索引
- `checkinRecords`: 复合索引 `(userId, date)` + `userId` 单字段索引

### 2.4 客户端类型（新增 `utils/checkin.ts`）
```ts
export interface CheckinProject {
  _id: string
  userId: string
  name: string
  type: 'once' | 'multi'
  categoryId: string
  categoryName: string
  categoryColor: string
  isPreset: boolean
  sortOrder: number
  enabled: boolean
}

export interface CheckinCategory {
  _id: string
  name: string
  color: string
  isCustom: boolean
}

export interface CheckinRecord {
  _id: string
  date: string
  projectId: string
  projectName: string
  projectType: string
  categoryId: string
  categoryColor: string
  timestamp: number       // 客户端转 Date.getTime()
  count: number
}

export interface DailyStats {
  date: string
  totalCount: number
  completedProjects: number
  byCategory: Record<string, number>  // categoryId → count
}
```

## 3. 云函数接口设计（db/index.js 新增 7 个 action）

公共前置：`exports.main` 中按 `OPENID` 获取用户身份，**不要求已加入家庭**（个人模块独立）。

### 3.1 项目管理

#### getCheckinProjects
- 查询 `checkinProjects.where({ userId: OPENID, enabled: true }).orderBy('sortOrder', 'asc')`
- 额外查询 `checkinCategories.where({ userId: OPENID })`，合并返回 `{ projects, categories }`
- 新用户首次调用时，在服务端初始化 14 个预置项目 + 6 个预定义分类
- 返回空分类列表时自动写入预定义分类

#### saveCheckinProject({ project: Partial<CheckinProject> })
- 校验：name 非空 ≤15 字，type 为 once/multi，categoryId 必填
- 自定义项目上限检查：`checkinProjects.where({ userId, isPreset: false }).count() < 20`
- 新增：`checkinProjects.add({ data: { ...project, userId: OPENID, isPreset: false, enabled: true, sortOrder: nextOrder, createdAt, updatedAt } })`
- 编辑：`checkinProjects.doc(id).update({ name, type, categoryId, categoryName, categoryColor, updatedAt })`（校验 id 属于当前用户）
- 返回完整项目对象

#### saveCheckinCategory({ category: Partial<CheckinCategory> })
- 校验：name 非空 ≤6 字，color 为有效 HEX 值，isCustom 为 true
- 自定义分类上限：`checkinCategories.where({ userId, isCustom: true }).count() < 10`
- 新增：`checkinCategories.add({ ... })`
- 编辑：`checkinCategories.doc(id).update({ name, color })`
- 返回分类对象

#### deleteCheckinProject({ projectId })
- 校验 `projectId` 属于当前用户 且 `isPreset === false`
- `checkinProjects.doc(projectId).remove()`
- **不删除** `checkinRecords` 中的历史记录

#### deleteCheckinCategory({ categoryId })
- 校验 `categoryId` 属于当前用户 且 `isCustom === true`
- **前置检查**：是否有项目关联此分类 → 如有关联则 fail('请先移除关联该分类的项目')
- `checkinCategories.doc(categoryId).remove()`

### 3.2 打卡记录

#### saveCheckinRecord({ projectId, date, action })
- `action`: `'complete'`（完成/+1）| `'undo'`（取消/-1）| `'cancelAll'`（清空当日该项目所有记录）
- **once 项目**：
  - `complete`：当天无记录 → 插入一条；已有记录 → 忽略（幂等）
  - `undo`：删除当天该项目的唯一记录
- **multi 项目**：
  - `complete`：查询当日该项目已有记录数 < 20 → 插入新记录（count = 已有数 + 1, timestamp = now）
  - `undo`：删除当日该项目的最后一条记录（按 timestamp 倒序取第一条）
  - `cancelAll`：删除当日该项目所有记录
- 返回 `{ count: 当前已完成次数, records: 当日该项目所有记录 }`

#### getCheckinRecords({ date? })
- 不传 date → 返回今日所有记录 `checkinRecords.where({ userId, date: today }).orderBy('timestamp', 'desc')`
- 传 date → 返回指定日期记录（用于周/月视图点击查看详情）
- 单日点击详情时，额外返回该日期的项目列表（含完成状态）

### 3.3 统计数据

#### getWeekStats({ weekStart, weekEnd })
- 聚合查询 `checkinRecords.where({ userId, date: _.gte(weekStart).and(_.lte(weekEnd)) })`
- 服务端聚合返回：
  - `dailyStats[]`: 每天 totalCount, completedProjects
  - `weeklySummary`: { totalCount, checkinDays, avgDailyCount }
  - `categoryDistribution[]`: 每天按分类的完成次数 `[{ date, health: 3, habit: 2, ... }]`
- 用于周视图分类堆叠柱状图

#### getMonthStats({ monthStart, monthEnd })
- 聚合查询 `checkinRecords.where({ userId, date: _.gte(monthStart).and(_.lte(monthEnd)) })`
- 服务端聚合返回：
  - `dailyStats[]`: 每天 totalCount, completedProjects（用于热力图密度）
  - `monthlySummary`: { totalCount, checkinDays: '已打卡天数/当月天数', bestDayCount: number, bestDayDate }
  - `categoryBreakdown[]`: `[{ categoryId, categoryName, categoryColor, count, percentage }]`

## 4. 前端设计

### 4.1 页面路由

`app.json` 新增：
```json
"pages/checkin/checkin"
```

### 4.2 checkin 页面（3 Tab 结构）

```
┌─────────────────────────────────┐
│  个人打卡          ⚙️ 设置入口    │  ← 固定头部
├─────────────────────────────────┤
│  [ 今日 ]  [ 周视图 ]  [ 月视图 ]  │  ← Tab 切换
├─────────────────────────────────┤
│  Tab 内容区（scroll-view）        │
│                                 │
│  [今日 Tab]                      │
│  ├─ Hero 卡片（今日统计）         │
│  ├─ 分类筛选横滑条               │
│  ├─ 项目列表（可打卡交互）         │
│  └─ 时间轴（今日完成记录）         │
│                                 │
│  [周视图 Tab]                    │
│  ├─ 统计卡片行（3 个数值卡）       │
│  ├─ 分类分布堆叠柱状图            │
│  ├─ 周日历网格（7 天）            │
│  └─ 点击日期 → 底部弹出详情        │
│                                 │
│  [月视图 Tab]                    │
│  ├─ 统计卡片行（3 个数值卡）       │
│  ├─ 分类占比环形图/条形图         │
│  ├─ 月日历热力图                 │
│  └─ 点击日期 → 底部弹出详情        │
└─────────────────────────────────┘
```

### 4.3 首页入口改造

- `pages/index/index.ts`：底部导航新增一个 cell → `onGoCheckin` → `wx.navigateTo({ url: '/pages/checkin/checkin' })`
- `pages/index/index.wxml`：在现有 `.bottom-nav` 中新增 `个人打卡` 入口（独立样式区分于家庭模块）

### 4.4 今日 Tab 交互

- **Hero 卡片**：今日完成数 / 总项目数、完成率进度条、一句话鼓励语
- **分类筛选**：横向滚动条，展示分类色块 + 名称，默认「全部」，点击筛选
- **项目列表**：
  - once 项目：左侧分类色点 + 项目名，右侧勾选圆圈（点击切换完成/未完成，带 pop 动画）
  - multi 项目：左侧分类色点 + 项目名 + 当前次数，右侧 + 按钮（点击 +1，达到 20 置灰）
  - 减少次数：左滑露出「-1」按钮，或长按弹窗确认
- **时间轴**：项目列表下方，按 `timestamp` 倒序展示今日所有打卡记录，每条：分类色点 + `HH:mm:ss` + 项目名 + `（第N次）`

### 4.5 周视图交互

- **统计卡片**：本周完成次数、打卡天数 / 7、日均完成次数
- **分类堆叠柱状图**：Canvas 绘制或纯 CSS 实现，横轴周一~周日，每列按分类颜色堆叠
- **周日历**：7 列网格，每格显示日期 + 完成数量小圆点，点击弹出当日详情浮层
- **上下周切换**：顶部左右箭头按钮 + 本周标识
- **日期详情浮层**：底部弹出，展示该日项目完成列表（只读），带「返回今日」按钮

### 4.6 月视图交互

- **统计卡片**：本月累计打卡、打卡天数 / 当月天数、最佳单日
- **分类分布**：按分类颜色展示条形图，右侧显示次数与百分比
- **月日历热力图**：当月日历网格，有打卡的日期根据完成密度显示不同深浅颜色
- **月份切换**：顶部月份选择器
- **日期详情**：同周视图浮层

### 4.7 设置页

- 从 checkin 页头部 ⚙️ 按钮进入（或新页面 `pages/checkin/settings`）
- **分类管理**：
  - 预定义 6 分类列表（名称可编辑，颜色固定 6 色）
  - 自定义分类列表（名称可编辑，颜色从 30 色调色板重选）
  - 新增自定义分类按钮
  - 删除（自定义可删，预定义不可删）
- **项目管理**：
  - 预置项目列表（灰色，不可删除，可停用/启用，可改分类）
  - 自定义项目列表（可编辑名称、类型、分类，可删除）
  - 新增项目按钮
  - 拖拽排序

## 5. 安全与测试策略

- **OPENID 隔离**：所有查询/写入基于 `cloud.getWXContext().OPENID`，用户只能操作自己的数据
- **写操作校验**：
  - 自定义项目上限 20、分类上限 10
  - multi 每日上限 20 次
  - 项目/分类归属校验（仅允许操作自己的数据）
  - 预置项目不可删除
- **测试用例**：
  - 新用户首次进入自动初始化 14 个预置项目
  - once 项目点击完成/取消完成
  - multi 项目连续 +1 至 20 上限后置灰
  - multi 项目 -1 至 0 恢复未完成状态
  - 左滑减次数 / 长按减少
  - 跨天切换：今天可操作，昨天只读
  - 周/月视图点击日期查看详情（只读）
  - 自定义分类创建/编辑/删除（含关联项目拦截）
  - 自定义项目创建/编辑/删除
  - 首页入口按钮跳转正常

## 6. 风险与权衡

- **云函数 action 膨胀**：`db/index.js` 已含 24 个 action，新增 7 个后达 31 个；后续可考虑拆分为独立 checkin 云函数
- **预置项目初始化**：新用户首次请求时在服务端批量写入 20 条文档（14 项目 + 6 分类），需处理并发初始化竞态
- **周/月统计聚合**：客户端不做聚合，云函数内用 JavaScript 内存聚合（数据量可控，单用户单月最多 ~1000 条记录）
- **删除分类的引用检查**：删除分类前需扫描项目表确认无关联，采用同步检查保证数据一致性
