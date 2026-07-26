# 实现计划与细节：自定义积分项保留与历史展示

> 状态：全部完成（10/10）。以下每个任务附实现细节（文件:行、关键代码、可追溯的验收标准）。

- [x] 1. `data.ts` 新增 `ensureCustomTasks`（全量、不过滤）
  - 位置：`miniprogram/utils/data.ts:625`
  - 实现：
    ```ts
    function ensureCustomTasks(userId: string): Task[] {
      const map = cfg().customTasks
      if (!(userId in map)) map[userId] = []
      return map[userId]
    }
    ```
  - 关键点：返回**全量**数组（含已删除项），且仅在此处保证 `userId` 桶存在，供读-改-写使用。
    避免 `saveCustomTasks` 整体覆盖时把已删除项冲掉（核心陷阱）。
  - _Requirement: R1, R6_

- [x] 2. `data.ts` 改写 `getCustomTasks` 过滤已删除
  - 位置：`miniprogram/utils/data.ts:632`
  - 实现：`return ensureCustomTasks(userId).filter((t) => !t.deleted)`
  - 影响面（均为期望行为）：
    - `getTasks` → `getActiveTasks` → 打卡/首页列表不再含已删除自定义项（R2）。
    - `pages/tasks/tasks.ts` 的 `loadTasks` 用它填充管理列表 → 管理页只显示未删除项（与加分/减分一致，无恢复入口）。
    - 配额校验 `getCustomTasks(userId).length` 只计未删除项（R5）。
  - _Requirement: R2, R5_

- [x] 3. `data.ts` 新增 `addCustomTask`（唯一 id + 全量写回）
  - 位置：`miniprogram/utils/data.ts:716`
  - 实现：
    ```ts
    export function addCustomTask(userId: string, name: string) {
      const tasks = ensureCustomTasks(userId)
      const id = `custom_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
      tasks.push({ id, name, type: 'custom', enabled: true })
      saveCustomTasks(userId, tasks)
    }
    ```
  - 关键点：
    - 基于 `ensureCustomTasks`（全量）写回，已删除项不会被冲掉。
    - 唯一 id 带随机串，避免「删除后同名重加」与遗留已删除项 id 冲突（R8）。
  - _Requirement: R1, R7, R8_

- [x] 4. `data.ts` 新增 `removeCustomTask`（软删除）
  - 位置：`miniprogram/utils/data.ts:724`
  - 实现：
    ```ts
    export function removeCustomTask(userId: string, taskId: string) {
      const tasks = ensureCustomTasks(userId)
      const t = tasks.find((x) => x.id === taskId)
      if (t) t.deleted = true
      saveCustomTasks(userId, tasks)
    }
    ```
  - 关键点：标记 `deleted: true` 而非从数组移除；保留在存储中供历史按 id 还原（R1, R7）。
  - _Requirement: R1, R7_

- [x] 5. `tasks.ts` `addTask` 改调 `addCustomTask`
  - 位置：`miniprogram/pages/tasks/tasks.ts:169`（调用点 `:182`）
  - 改动：删除内联构造 `custom_${Date.now()}` + `saveCustomTasks([...customTasks, task])`，改为
    `addCustomTask(userId, newTaskName.trim())`；上限校验保持用 `getCustomTasks(userId).length`（只计未删除，R5）。
  - 同步：导入由 `saveCustomTasks` 改为 `addCustomTask` / `removeCustomTask`（tasks.ts:5-6）。
  - _Requirement: R5, R8_

- [x] 6. `tasks.ts` `removeTask` 改调 `removeCustomTask`
  - 位置：`miniprogram/pages/tasks/tasks.ts:187`（调用点 `:192`）
  - 改动：删除内联 `getCustomTasks(userId).filter(t => t.id !== taskId)` + `saveCustomTasks`，
    改为 `removeCustomTask(userId, taskId)`（软删除，R1/R7）。
  - _Requirement: R1, R7_

- [x] 7. `resolveTaskById` 核对（custom 分支无需改动）
  - 位置：`miniprogram/utils/data.ts:787`，custom 分支 `:794`
    ```ts
    const custom = (cfg().customTasks[userId] || []).find((t) => t.id === taskId)
    ```
  - 确认：该分支**不过滤 `deleted`**，因此已删除自定义项仍可被历史按 id 还原（R3）。无代码改动。
  - _Requirement: R3_

- [x] 8. 历史页回归确认（零改动）
  - `miniprogram/pages/history/history.ts`：
    - `renderTasks()`（`:52`）用 `getActiveTasks`（已排除 deleted 项）得到 `activeList`，
      对 `completedTaskIds` 中未命中的 id 调 `resolveTaskById`（`:65`）还原 → 追加为只读行（R3）。
    - `toggleTask`（`:100`）守卫 `if (task && task.deleted) return` → 已删除项不可勾选改完成态（R3）。
  - `history.wxml`：`history-row` 类 `{{item.deleted ? 'deleted' : ''}}` + `已删除` 标签对 custom 同样生效。
  - 分值：`computeScore` 仅按 `completedTaskIds` 前缀计算，已删除项仍 +1，历史分值不变（R4）。
  - _Requirement: R3, R4_

- [x] 9. `data.test.ts` 新增「自定义项软删除与历史还原」用例
  - 位置：`miniprogram/utils/data.test.ts`（describe 块 `自定义项软删除与历史还原`）
  - 4 条用例：
    1. 删除后从激活列表消失，`resolveTaskById` 仍可还原并标记 `deleted`。
    2. 新增同名项不冲掉已软删除项（验证全量写回 + 唯一 id）。
    3. 配额只计未删除项（`MAX_CUSTOM_TASKS` 名额不被已删除项占用）。
    4. 不同 `userId` 自定义项互不影响（按用户隔离；B 看不到 A 的已删除项）。
  - 导入补充：`addCustomTask` / `removeCustomTask` / `getCustomTasks`。
  - _Requirement: R1, R3, R5, R6, R8_

- [x] 10. 验收：`tsc --noEmit` + `jest` 全绿，并给出 DevTools 手动核对清单
  - 静态：`tsc --noEmit` 仅剩 3 处既有的 `getWindowInfo`/`getDeviceInfo` @types 报错（与本需求无关）。
  - 单测：`jest` 59/59 通过（含本需求 4 条新增）。
  - DevTools 手动核对：
    1. 清缓存编译 → 给某自定义项打卡完成 → 管理页删除 → 历史翻到那天：半透明 + `已删除` 标签、分值不变；打卡/管理页不再列出。
    2. 删除后重加同名项 → 历史旧记录仍按旧 id 显示「已删除」旧项，新项独立。
    3. 两孩子账号分别增删 → 互不影响。
  - _Requirement: 全部_

## 兼容性与风险

- **旧数据兼容**：旧存储自定义项无 `deleted` 字段 → `!t.deleted` 为 `true` → 视为未删除，正常显示，无需迁移。
- **历史分值不变**（R4）：`computeScore` 走 `completedTaskIds` 前缀（自定义项无 `penalty_` 前缀 → +1），与删除无关。
- **修复的潜在隐患**：原 `removeTask`/`addTask` 基于 `getCustomTasks()` 作写回源，若 `getCustomTasks` 改为过滤，
  一次 `saveCustomTasks` 会冲掉已删除项；现统一走 `ensureCustomTasks` 全量，彻底规避。
