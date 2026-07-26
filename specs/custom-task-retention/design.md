# 设计：自定义积分项保留与历史展示

## 1. 总体思路

复用上一轮加分/减分项已落地的**软删除 + 历史按 id 还原**模式，把同一能力补齐到 `type === 'custom'`。
核心原则：**存储里永不真正移除自定义项**，只打 `deleted` 标记；激活列表读取时过滤掉已删除项，
历史展示时通过 `resolveTaskById` 跨 `deleted` 还原。

关键陷阱：`saveCustomTasks(userId, tasks)` 会**整体覆盖**该用户数组。因此任何「读-改-写」都必须基于
**未过滤**的完整数组，否则一次保存会把已删除项冲掉。这正是当前 `removeTask` 出 bug 的根因
（它用 `getCustomTasks().filter(...)` 作写回源，而 `getCustomTasks` 一旦改为过滤 `!deleted`，
写回就会丢掉已删除项）。解决方式与 bonus/penalty 完全一致——引入不过滤的 `ensureCustomTasks`。

## 2. 数据模型

存储结构不变：`ConfigShape.customTasks: Record<userId, Task[]>`。

`Task` 接口已含 `deleted?: boolean`（上一轮加的），无需改动。

```ts
interface Task {
  id: string
  name: string
  type: TaskType            // 本轮只关心 'custom'
  enabled: boolean
  icon?: string
  deleted?: boolean        // 软删除标记；undefined 视为未删除（兼容旧数据）
}
```

**兼容性**：旧存储里的自定义项没有 `deleted` 字段 → `!t.deleted` 为 `true` → 视为未删除、正常展示。
无需数据迁移；新增删除时才写入 `deleted: true`。

## 3. 模块改动（`miniprogram/utils/data.ts`）

### 3.1 新增私有 `ensureCustomTasks`（完整数组，不过滤）
```ts
function ensureCustomTasks(userId: string): Task[] {
  const map = cfg().customTasks
  if (!(userId in map)) map[userId] = []
  return map[userId]
}
```

### 3.2 改写 `getCustomTasks`（激活列表用，过滤已删除）
```ts
export function getCustomTasks(userId: string): Task[] {
  return ensureCustomTasks(userId).filter((t) => !t.deleted)
}
```
影响面（均为期望行为）：
- `getTasks` (line 872) → `getActiveTasks` → 打卡/首页列表不再含已删除自定义项。
- `pages/tasks/tasks.ts` `loadTasks` 用其填充管理列表 → 管理页只显示未删除项（与加分/减分一致，无恢复入口）。

### 3.3 新增 `addCustomTask`（集中生成唯一 id + 写全量）
```ts
export function addCustomTask(userId: string, name: string) {
  const tasks = ensureCustomTasks(userId)
  const id = `custom_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
  tasks.push({ id, name, type: 'custom', enabled: true })
  saveCustomTasks(userId, tasks)
}
```
- 唯一 id 避免「删除后同名重加」与遗留已删除项 id 冲突（满足 R8）。
- 基于 `ensureCustomTasks`（全量）写回，已删除项不会被冲掉。

### 3.4 新增 `removeCustomTask`（软删除）
```ts
export function removeCustomTask(userId: string, taskId: string) {
  const tasks = ensureCustomTasks(userId)
  const t = tasks.find((x) => x.id === taskId)
  if (t) t.deleted = true
  saveCustomTasks(userId, tasks)
}
```

### 3.5 `resolveTaskById` —— 无需改动
custom 分支 `(cfg().customTasks[userId] || []).find((t) => t.id === taskId)` 不过滤 `deleted`，
天然能还原已删除项供历史展示（满足 R3）。

## 4. 页面改动（`miniprogram/pages/tasks/tasks.ts`）

- `addTask`：删除内联构造 + `saveCustomTasks([...customTasks, task])`，改为调用
  `addCustomTask(userId, newTaskName.trim())`。上限校验仍用 `getCustomTasks(userId).length`
  （只计未删除项，满足 R5）。
- `removeTask`：删除内联 `filter().save`，改为调用 `removeCustomTask(userId, taskId)`。

## 5. 历史页（`history.ts` / `history.wxml` / `history.wxss`）—— 无需改动

- `renderTasks`：`getActiveTasks` 已不含已删除自定义项 → `activeIds` 不含它们；
  `completedTaskIds` 中未能命中的项走 `resolveTaskById` 还原 → 追加为只读行。custom 自动复用。
- `toggleTask`：已有 `if (task && task.deleted) return` 守卫 → 已删除自定义项不可勾选（满足 R3）。
- `history.wxml`：`<view class="history-row {{item.deleted ? 'deleted' : ''}}">` + `已删除` 标签对
  custom 同样生效（满足 R3 的标记展示）。

## 6. 数据流图

```
用户管理页删除 custom 项
   └─ removeCustomTask(userId, id)
        └─ ensureCustomTasks(全量).find(id).deleted = true
             └─ saveCustomTasks(全量写回)   ✅ 已删除项保留在存储

某历史日 completedTaskIds 含该 id
   └─ history.renderTasks
        ├─ getActiveTasks → getCustomTasks(过滤 !deleted) → 不含该项
        └─ resolveTaskById(id) → 命中全量里的 deleted 项 → 追加只读行 + “已删除”标签

用户重加同名 custom 项
   └─ addCustomTask → 唯一 id（带随机串）→ 新项与遗留 deleted 项 id 不冲突
```

## 7. 测试策略

### 7.1 单元（`miniprogram/utils/data.test.ts`）
沿用上一轮 bonus/penalty 软删除用例的结构，新增 `describe('自定义项软删除与历史还原')`：
- 删除后从激活列表消失，但 `resolveTaskById` 仍可按 id 还原并标记 `deleted`。
- 新增加同名项不会把已软删除项清掉（验证 `ensureCustomTasks` 全量写回 + 唯一 id）。
- `getCustomTasks` 配额口径：`getCustomTasks(userId).length` 只计未删除（R5）。
- 不同 `userId` 的自定义项互不影响（R6）。

### 7.2 手动（DevTools）
- 清缓存编译 → 给某个自定义项打卡完成 → 管理页删除它 →
  历史翻到那天：该项仍以半透明 + `已删除` 标签显示，当天分值不变；
  打卡/管理页已不再列出该项。
- 删除后重新添加同名自定义项 → 历史旧记录仍按旧 id 显示「已删除」旧项，新项独立。
- 用两个孩子账号分别增删自定义项 → 互不干扰。

## 8. 取舍

- **不提供恢复入口**：与加分/减分一致，管理页只展示未删除项；删除即「仅保留于历史」。
- **已删除项留在存储**：数组会随删除增长，但受「活跃上限 20 + 历史删除量」约束，体量可控，
  且换来了历史记录永不丢失，收益远大于成本。
- **复用而非新造**：直接套用已验证的 `ensure/get/remove + resolveTaskById` 模式，降低回归风险、
  保持代码风格一致。
