# 任务清单：家庭积分任务模型重设计（最小颗粒）

> 每个任务单一职责、可独立验证、可回溯到 R1–R11。勾选 `[x]` 表示完成。
> 执行顺序按「数据模型 → 计分 → 快照 → 并发同步 → 架构债 → UI → 测试」依赖推进。

## Phase A — 数据模型（无行为变更，纯类型/常量）

- [x] **A1** [R1/R2] `data.ts` 给 `Task` 接口加 `points?: number` 字段（含注释：正向默认 1，减分默认 -1）。
- [x] **A2** [R2] `data.ts` 新增常量 `POSITIVE_RANGE {min:1,max:5}`、`PENALTY_RANGE {min:-5,max:-1}`，及 `DEFAULT_POINTS: Record<TaskType, number>`（penalty→-1，其余→1）。
- [x] **A3** [R1/R2] `data.ts` 新增纯函数 `defaultPoints(type)`、`inRange(type, v)`、`clampPoints(type, v)`（越界抛 `RangeError`，禁止用 `any`），并加单元测试。
- [x] **A4** [R2] `data.ts` `ConfigShape` 增加 `fixedTaskPoints: Record<string, Record<string, number>>`；`blankConfig` / `normalizeConfig` 补默认 `{}`。
- [x] **A5** [R2] `data.ts` 新增 `getFixedPoints(userId, taskId): number`（覆盖优先，否则 `defaultPoints('fixed')`）与 `setFixedPoints(userId, taskId, points)`（先 `clampPoints('fixed', points)`，再 `pushConfig({ fixedTaskPoints })`）。
- [x] **A6** [R1] `data.ts` 给 `DEFAULT_BONUS_TASKS` / `DEFAULT_PENALTY_TASKS` 种子项补 `points`（bonus→1，penalty→-1）。
- [x] **A7** [R1] `data.ts` `addBonusTask` / `addPenaltyTask` / `addCustomTask` 创建时写入 `points: defaultPoints(type)`。

## Phase B — 计分统一（R3）

- [x] **B1** [R3] `data.ts` 新增 `scoreOfTask(task: { points?: number; type: TaskType }): number`（读 `points`，缺失回退 `defaultPoints`）。
- [x] **B2** [R3] `data.ts` 标记 `scoreOf` 为 `@deprecated`，保留实现供旧记录回退，不改调用。
- [x] **B3** [R3] 云函数 `db/index.js` 新增 `scoreOfSnapshot(snap)`（读 `points`），标记 `scoreOfId` 为 deprecated 仅供旧文档回退。
- [x] **B4** [R3] `data.ts` `computeScore(record)` 改为：优先对 `record.completedTaskSnapshots` 求和，无快照时回退旧 `scoreOf` 逻辑；加测试覆盖两种分支。
- [x] **B5** [R3] `data.ts` `computeBonusPenaltyStats` 改为基于快照 `type`/`points`（无快照回退前缀），保持返回结构不变。
- [x] **B6** [R3] 云函数 `computeRecordScore` / `sumEarned` / `updateMonthlyScore` / `computeMonthlyEarned` 改为优先读 `completedTaskSnapshots.points`，无快照回退 `scoreOfId`。

## Phase C — 历史快照（R4/R5）

- [x] **C1** [R4] `data.ts` 新增 `TaskSnapshot` 接口与 `DailyRecord.completedTaskSnapshots?: TaskSnapshot[]`。
- [x] **C2** [R4] `data.ts` 新增 `buildSnapshot(task: Task): TaskSnapshot`（取 id/name/icon/points/type）。
- [x] **C3** [R4] `data.ts` `toggleTaskCompletion`：完成任务时追加 `buildSnapshot(task)` 到 `completedTaskSnapshots`；取消时同步删除对应快照（按 id）。
- [x] **C4** [R4] `data.ts` `saveDailyRecord`：确保提交的 `record` 含 `completedTaskSnapshots`（与 `completedTaskIds` 同源）。
- [x] **C5** [R4/R5] 云函数 `saveRecord`：存储 `completedTaskSnapshots`，并用其 points 计算 `delta`（无快照回退旧逻辑）。
- [x] **C6** [R5] 历史页读取：优先展示 `completedTaskSnapshots` 的 name/icon/points；缺快照时经 `resolveTaskById` 回退（验证 `bonus_xxx` 改名/删建场景）。

## Phase D — 配置并发合并 + 实时同步（R6/R6b）

- [x] **D1** [R6] 云函数 `createFamily` / 建家庭默认 config 补 `version: 0` 与 `budgetPlan`（修复 R2 缺字段）。
- [x] **D2** [R6] 云函数 `saveConfig`：改为 `where({_id, version}).update({ data:{...patch, version:_.inc(1)} })`；`modifiedCount===0` 视为冲突，拉最新 + 合并 + 重试（上限 3 次）。
- [x] **D3** [R6] 新增 `mergeConfigPatch(base, patch)`：`users` 按 id 合并、`*Tasks` 数组按 id 合并、`fixedTaskPoints` 按 userId→taskId 合并，其余浅覆盖；加单元测试。
- [x] **D4** [R6b] `data.ts` 新增轻量事件总线 `emitConfigChange()` / `onConfigChange(cb)`，供页面订阅。
- [x] **D5** [R6b] `data.ts` 新增 `subscribeConfig(familyId)`：经云函数 / SDK `watch` `familyConfig` 文档；变更后 `normalizeConfig` 刷新 `configCache` 并 `emitConfigChange()`；返回取消函数。
- [x] **D6** [R6b] `data.ts` `loadConfig` 末尾 `emitConfigChange()` 刷新；`resetFamilyState` 时 `unsubscribeConfig()`。
- [x] **D7** [R6b] 设置页 `pages/tasks` 在 `onLoad` 调 `subscribeConfig`，`onUnload` 取消，并在 `onConfigChange` 中 `loadTasks`/`setData` 重渲染（避免各自陈旧副本）。

## Phase E — 架构债（R7/R8/R9/R10）

- [x] **E1** [R7] 读取核实：`grep` 确认 `utils/checkin.ts` 仍调用 `getCheckinProjects`/`saveCheckinRecord`/`getCheckinRecords`/`saveCheckinProject` 等，云函数 `checkinCategories/Projects/Records` 三个集合**仍在被 personal-checkin 模块（pages/checkin + utils/checkin.ts）使用，非死代码**。结论：不删。
- [x] **E2** [R7] 因 E1 确认 personal-checkin 仍依赖，**不删除**云函数旧 action、也不做迁移（与「排除 personal-checkin 模块」范围一致）。本项为有意的 no-op。
- [x] **E3** [R8] `data.ts` 删除 `migrateLocalToCloud`（旧本地存储迁移）及唯一调用点（`family.ts:onCreate`，含迁移 loading UI）；`WeeklyMenu` 等其余引用不受影响。
- [x] **E4** [R9] 已有 `CST_OFFSET`/`todayCST`，且 `computeStats`/`getDateRange`/`getWeekStart` 走东八区；本次补全 `getWeekStart`/`getStatsRangeLabels` 为 UTC 安全解析，确保非东八区设备周起点/文案与归日口径一致（与云 `getMonthKey` 对齐）。
- [x] **E5** [R9] `formatDateKey` 对 `Date` 入参按 `CST_OFFSET` 偏移；新增单测（美东 23:30→CST 次日、CST 00:30→同日、`getWeekStart` 周日回退周一）验证非东八区设备归日正确（G1 覆盖）。
- [x] **E6** [R10] 云函数 `saveConfig`：非 admin 提交 `ADMIN_ONLY_FIELDS` 时收集 `ignored` 并返回 `{ ok:false, error:'包含越权字段', ignored }`，不再静默忽略。
- [x] **E7** [R10] `data.ts` `pushConfig`：解析越权返回，对 `ignored` 调用 `reportError` 显式提示被忽略的字段，并回滚到云端最新。

## Phase F — UI 模块重组成「主标题 + 说明」+ 分值编辑（R11/R1）

> 实现前须先读 `rules/ui-design/rule.md` 产出设计稿（标题层级、字号、说明文案、留白）。

- [x] **F1** [R11] `tasks.wxml` 将现有「固定项目」「自定义项目」「加分项」「减分项」重组成三模块：积分项目（固定+自定义）/ 加分项 / 减分项，每模块用「主标题 + 说明」容器。
- [x] **F2** [R11] `tasks.wxss` + 设计稿：实现主标题（较大字号/字重）+ 说明（次级灰字）版式与模块间距。
- [x] **F3** [R1] 每个任务行增加分值 stepper：正向类型区间 `1~5`、减分类型 `-5~-1`；越界禁用并提示。
- [x] **F4** [R1/R2] 固定项分值走 `setFixedPoints`（写 `fixedTaskPoints`）；bonus/penalty/custom 走现有 `save*Tasks` 时带上 `points`。
- [x] **F5** [R11] 三模块说明文案定稿（参考 design.md D6 草案，设计阶段与用户确认）。

## Phase G — 测试与验证

- [ ] **G1** 运行 `npm run test`，新增用例覆盖：A3 边界、B4 双分支、C2 快照、D3 合并、E5 时区。
- [ ] **G2** `npx tsc --noEmit` 通过（禁止 `any`/`as any`/`@ts-ignore`）。
- [ ] **G3** 手动验证：并发双成员改同一小朋友配置不丢；历史记录改名/删建后仍可读名称与分值；时区边界打卡归日正确。
- [ ] **G4** 部署云函数 `db` 后联调 `saveConfig` 乐观锁与 `watch` 实时同步。

## 依赖与顺序提示
- A 全部完成后再动 B/C（B/C 依赖 `points`/`TaskSnapshot` 类型）。
- D 可与 B/C 并行，但 D 的云函数改动与 B6 同文件，建议先后错开。
- E 中 E1 必须先于 E2（核实后再删）。
- F 依赖 A/B/C 完成；F 实现前必须完成 `ui-design` 设计稿。
- G 贯穿，最后整体回归。
