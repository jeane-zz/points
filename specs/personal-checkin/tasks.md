# 实施计划：微信用户个人打卡模块

## 模块一：数据层 — 集合与云函数

- [ ] 1. 创建云数据库集合
  - 在云开发控制台创建 `checkinProjects`、`checkinCategories`、`checkinRecords` 三个集合
  - 为 `checkinProjects` 建 `userId` 单字段索引
  - 为 `checkinCategories` 建 `userId` 单字段索引
  - 为 `checkinRecords` 建复合索引 `(userId, date)` 和 `userId` 单字段索引
  - _Requirement: R17

- [ ] 2. 云函数新增 `getCheckinProjects` action（含首次初始化逻辑）
  - 查询 `checkinProjects.where({ userId: OPENID, enabled: true })`
  - 查询 `checkinCategories.where({ userId: OPENID })`
  - 若分类为空 → 批量插入 6 个预定义分类（健康/习惯/自律/放松/学习/其他）
  - 若项目为空 → 批量插入 14 个预置项目，默认关联预设分类
  - 返回 `{ projects, categories }`
  - _Requirement: R2, R6

- [ ] 3. 云函数新增 `saveCheckinRecord` action（打卡/取消核心）
  - `action: 'complete'`：once 幂等插入 / multi 次数 < 20 则插入新记录
  - `action: 'undo'`：once 删记录 / multi 删除最后一条
  - `action: 'cancelAll'`：清除当日该项目全部记录
  - 返回 `{ count, records }`
  - _Requirement: R3, R4, R5

- [ ] 4. 云函数新增 `getCheckinRecords` action
  - 无 date → 返回今日所有记录（按 timestamp 倒序）
  - 有 date → 返回指定日期记录 + 该日项目完成状态
  - _Requirement: R11, R12(点击查看详情), R14(点击查看详情)

- [ ] 5. 云函数新增 `getWeekStats` action（周统计聚合）
  - 入参 `{ weekStart, weekEnd }`
  - 聚合返回：dailyStats[]、weeklySummary、categoryDistribution[]
  - 服务端 JavaScript 内存聚合
  - _Requirement: R12

- [ ] 6. 云函数新增 `getMonthStats` action（月统计聚合）
  - 入参 `{ monthStart, monthEnd }`
  - 聚合返回：dailyStats[]、monthlySummary、categoryBreakdown[]
  - _Requirement: R14

- [ ] 7. 云函数新增项目管理 actions（`saveCheckinProject`、`deleteCheckinProject`）
  - save：新增（上限 20 检查）+ 编辑（名称/类型/分类），归属校验
  - delete：仅自定义项目可删，不删历史记录
  - _Requirement: R9, R10

- [ ] 8. 云函数新增分类管理 actions（`saveCheckinCategory`、`deleteCheckinCategory`）
  - save：自定义分类上限 10，颜色从 30 色调色板选取
  - delete：检查是否有项目关联，有则拦截
  - _Requirement: R7, R8

## 模块二：前端工具层 — 类型与 API 封装

- [ ] 9. 新增 `miniprogram/utils/checkin.ts`
  - 定义 `CheckinProject`、`CheckinCategory`、`CheckinRecord`、`DailyStats`、`WeekStats`、`MonthStats` 等接口
  - 封装 API 函数：`fetchCheckinData`、`saveRecord`、`fetchRecords`、`fetchWeekStats`、`fetchMonthStats`、`saveProject`、`deleteProject`、`saveCategory`、`deleteCategory`
  - 全部通过 `callDb` 调用，遵循现有 `{ ok: true, data }` 返回格式
  - _Requirement: R2, R11, R12, R14, R17

- [ ] 10. 新增 30 色调色板常量 `CATEGORY_COLORS`（在 `checkin.ts` 中）
  - 定义 30 个互不重复的 HEX 颜色（避开预定义 6 色），用于自定义分类选择
  - 预定义 6 色常量 `PRESET_CATEGORIES`
  - _Requirement: R6, R7

## 模块三：个人打卡页面 — 框架与 Today Tab

- [ ] 11. 注册页面路由 + 创建页面文件
  - 在 `app.json` 的 `pages` 数组中追加 `"pages/checkin/checkin"`
  - 创建 `checkin.ts`、`checkin.wxml`、`checkin.wxss`、`checkin.json`
  - 引入 navigation-bar 组件
  - _Requirement: R1

- [ ] 12. checkin 页面框架（三 Tab 切换）
  - data：`activeTab: 'today' | 'week' | 'month'`
  - 顶部 Tab 栏：今日 / 周视图 / 月视图，选中态高亮下划线
  - 每个 Tab 对应独立的 scroll-view，按需加载数据
  - 页面 `onShow` 时刷新今日数据
  - _Requirement: R1, R12, R14

- [ ] 13. Today Tab — Hero 统计卡片
  - 展示今日完成数 / 总项目数（如「8/14 项已完成」）
  - 完成率圆形/条状进度
  - 一句话鼓励语（根据完成率变化）
  - _Requirement: R2

- [ ] 14. Today Tab — 分类筛选横滑条
  - 横向可滚动的分类标签列表：「全部」+ 各分类色块 + 名称
  - 点击切换筛选，项目列表仅展示该分类项目
  - 分类顺序：预定义分类在前，自定义分类在后
  - _Requirement: R8

- [ ] 15. Today Tab — 项目列表交互
  - 渲染筛选后的项目列表卡片
  - **once 项目**：右侧勾选圆圈，点击切换（pop 动画），再次点击取消
  - **multi 项目**：显示当前次数 + 右侧 + 按钮，点击 +1（20 上限置灰）
  - **减少次数**：左滑露出红色 -1 按钮，或长按弹窗「减少 1 次」
  - 今天可交互，历史日期只读展示
  - _Requirement: R3, R4, R5

- [ ] 16. Today Tab — 时间轴
  - 项目列表下方分割线 + 「今日记录」标题
  - 按时间倒序展示所有打卡记录
  - 每条：分类色点 + `HH:mm:ss` + 项目名 +（multi 项目附带「第 N 次」）
  - realtime 更新：每次打卡后立即插入新记录到列表顶部
  - _Requirement: R11

## 模块四：周视图

- [ ] 17. Week Tab — 统计卡片行
  - 3 个等宽卡片：本周完成次数 / 本周打卡天数 / 日均完成次数
  - 使用 `fetchWeekStats` 获取数据
  - 切换周时重新请求
  - _Requirement: R12

- [ ] 18. Week Tab — 分类堆叠柱状图
  - 横轴周一至周日，纵轴按分类颜色堆叠当天完成项目数
  - 实现方式：纯 CSS flexbox 堆叠色块（简化 Canvas 方案），高度与 count 成正比
  - 顶部标注分类颜色图例
  - 更新：随周切换重新计算
  - _Requirement: R12

- [ ] 19. Week Tab — 周日历网格 + 日期详情浮层
  - 7 列 × (日期 + 完成标记) 网格
  - 当天高亮边框，有打卡的日期显示分类颜色小圆点
  - 点击日期 → 底部半屏弹出该日项目完成列表（只读）
  - 头部左右箭头 + 本周标签，点击切换上/下周
  - _Requirement: R12, R13

## 模块五：月视图

- [ ] 20. Month Tab — 统计卡片行
  - 3 个卡片：本月累计打卡、打卡天数 / 当月天数、最佳单日次数 + 日期
  - 使用 `fetchMonthStats` 获取数据
  - _Requirement: R14

- [ ] 21. Month Tab — 分类分布条形图
  - 按分类颜色展示水平条形图，右侧标注次数与百分比
  - 排序：次数从多到少
  - _Requirement: R14

- [ ] 22. Month Tab — 月日历热力图 + 日期详情浮层
  - 当月日历网格（6 行 × 7 列）
  - 有打卡的日期按完成密度显示不同深浅的背景色（浅 → 深），图例标注「少 / 中 / 多」
  - 点击日期 → 底部半屏弹出详情（同周视图浮层复用）
  - 顶部月份选择器（上/下月箭头 + 月份标签）
  - _Requirement: R14, R15

## 模块六：设置页 — 分类与项目管理

- [ ] 23. 创建设置页 `pages/checkin/settings`
  - 路由注册 + 页面文件（ts/wxml/wxss/json）
  - 页头标题「打卡设置」+ 返回按钮
  - 两大区块：「分类管理」和「项目管理」
  - _Requirement: R7, R8, R9

- [ ] 24. 设置页 — 分类管理
  - 预定义 6 分类：列表展示，名称可编辑（inline input），颜色固定不可改，不可删除
  - 自定义分类：列表展示，名称可编辑，颜色点击弹出 30 色选择面板，可删除
  - 「新增分类」按钮 → 弹出创建面板（输入名称 + 选择颜色）
  - 30 色调色板：网格展示 30 个色块，选中高亮边框
  - _Requirement: R6, R7

- [ ] 25. 设置页 — 项目管理
  - 预置项目列表：灰色背景，显示名称/类型/分类，可切换启用/停用，可改分类，不可删除
  - 自定义项目列表：可编辑名称、类型（once/multi 切换）、分类；左滑删除
  - 「新增项目」按钮 → 弹出创建面板（名称 + 类型 + 分类选择）
  - 项目列表可拖拽排序（复用现有类似逻辑或三方库）
  - _Requirement: R8, R9, R10

## 模块七：入口与集成

- [ ] 26. 首页底部新增「个人打卡」入口
  - `pages/index/index.wxml`：在 `.bottom-nav` 中新增一个 cell
  - `pages/index/index.ts`：`onGoCheckin` → `wx.navigateTo('/pages/checkin/checkin')`
  - 使用独立样式（柔和紫或独立色彩，与家庭模块珊瑚色/薄荷色区分）
  - _Requirement: R1

- [ ] 27. checkin 页头部 ⚙️ 按钮
  - 跳转 settings 页：`wx.navigateTo('/pages/checkin/settings')`
  - _Requirement: R7

## 模块八：联调与边界验证

- [ ] 28. 全流程联调测试
  - 新用户首次进入：自动初始化 14 个预置项目 + 6 个分类，项目列表正常展示
  - once 项目：点击完成 → 视觉反馈（打勾动画）→ 再点击取消完成
  - multi 项目：连续点击 +1 → 20 次上限置灰 + toast「今日已达上限」
  - multi 项目减少：左滑 -1 → 0 次恢复未完成状态
  - 时间轴：每次打卡即时插入新记录，时间精确到秒
  - 跨天切换：昨天项目只读不可操作，今天可正常操作
  - 周视图：统计卡片数据正确，堆叠柱状图按分类颜色渲染，上下周切换刷新
  - 月视图：热力图密度颜色正确，月份切换刷新，分类条形图数据正确
  - 自定义分类：创建/编辑/删除（含关联项目拦截）
  - 自定义项目：创建/编辑分类/删改
  - 预置项目：不可删除，可停用/启用/改分类
  - 首页入口：点击跳转至 checkin 页面，返回首页正常
  - _Requirement: 全量
