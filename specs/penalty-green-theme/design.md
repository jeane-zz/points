# 设计：减分项视觉统一为绿色主题

## 架构与改动边界

纯客户端样式层改动，无逻辑/数据变更：

- **只改** `pages/index`、`pages/statistics`、`pages/history` 的 `.wxml`（仅加 class / 标签）与 `.wxss`，以及在 `app.wxss` 新增绿色 token。
- **不改** `utils/data.ts`、任意云函数、数据库结构、计分逻辑、加分项与固定项样式。
- 减分项计分语义不变（完成仍 -1），仅视觉效果变绿。

## 色板（新增 token，写入 `app.wxss`）

复用现有 `--mint: #3FE0C0`，新增两个变体用于文字对比与浅底：

```css
--mint-deep: #1FB89A;   /* 减分文字 / 深绿强调 */
--mint-soft: #E6FBF6;   /* 减分图标浅绿底 */
```

> 注：`--mint` 已存在（#3FE0C0），作为减分胶囊/勾选圈主色。

## 各页面改动

### 1. 首页 `pages/index`

**wxml**：三条任务卡片（fixed / bonus / penalty 的 `task-card`）统一加 `penalty` 修饰类：
```html
<view class="task-card {{item.completed ? 'done' : ''}} {{item.type === 'penalty' ? 'penalty' : ''}}" ...>
```
（penalty 块的 `item.type` 必为 `penalty`，条件写法对三块通用、可防误用。）

**wxss**：新增 `.task-card.penalty` 作用域覆盖，仅影响减分卡片：
```css
.task-card.penalty .point-pill.minus { background: var(--mint); }          /* -1 胶囊变绿 */
.task-card.penalty .check-circle { border-color: var(--mint); }           /* 勾选圈边框绿 */
.task-card.penalty .check-circle.checked { background: var(--mint); border-color: var(--mint); } /* 已完成填充绿 */
.task-card.penalty .task-name.active { color: var(--mint-deep); }         /* 未完成名称高亮绿 */
.task-card.penalty .task-icon-round { background: var(--mint-soft); }     /* 图标圆底浅绿 */
```

### 2. 统计报表 `pages/statistics`

**wxss**：将三处减分粉色改为薄荷绿（不动加分项的珊瑚/橙色）：
```css
.bp-minus { color: var(--mint-deep); }                       /* 汇总卡 -N 字样 */
.bd-row-minus .bd-progress { background: linear-gradient(90deg, #B8F0E0 0%, var(--mint) 100%); } /* 减分进度条绿渐变 */
.bd-count-minus { color: var(--mint-deep); }                 /* 减分次数文字 */
```
> 现有 `.bd-progress-minus` 实际由 `.bd-row-minus .bd-progress` 命中（进度条元素同时带这两个类，外层行带 `bd-row-minus`），覆盖该规则即生效。

### 3. 历史记录 `pages/history`

**wxml**：在任务名后、状态前，按 `type` 条件插入绿色「减分」标签：
```html
<text class="history-name">{{item.name}}</text>
<text wx:if="{{item.type === 'penalty'}}" class="penalty-tag">减分</text>
```
（`HistoryTask extends Task`，`item.type` 已可用，无需改 ts。）

**wxss**：新增标签样式：
```css
.penalty-tag {
  margin-left: var(--sp-2);
  padding: 1px 8px;
  font-size: 11px;
  font-weight: 700;
  color: #fff;
  background: var(--mint);
  border-radius: var(--r-pill);
  flex-shrink: 0;
}
```
> 加分项 / 固定项行不渲染该标签，保持原样。

## 风险与注意

- 选择器特异性：`.task-card.penalty .point-pill.minus` 比现有 `.point-pill.minus` 更具体，必然覆盖，无需 `!important`。
- 仅视觉：不改 `getActiveTasks` 返回结构，不影响 `renderTasks` 逻辑。
- 一致性：三页统一使用 `--mint` / `--mint-deep` / `--mint-soft`，避免硬编码色值漂移。

## 测试策略

- 纯样式改动，无单元测试；以开发者工具模拟器 + 真机预览人工核对：
  1. 首页：减分卡片胶囊、勾选圈、未完成名称、图标底均为绿；加分/固定卡片仍为珊瑚色。
  2. 统计报表：汇总卡 `-N`、减分进度条、减分次数文字为绿；加分项分组保持原色。
  3. 历史记录：减分任务行显示绿色「减分」标签；其他行无标签。
  4. 回归：加分项在三页样式与改动前完全一致。
