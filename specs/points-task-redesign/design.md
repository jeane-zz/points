# 设计：家庭积分任务模型重设计（spec: `points-task-redesign`）

> 关联需求：`requirements.md`（R1–R11）。本文件将验收标准落地为数据结构、计分、快照、并发同步与架构债清理的具体方案。

## D1. 数据模型

### D1.1 `Task` 增加分值
`miniprogram/utils/data.ts` 的 `Task` 接口新增可选字段：
```ts
export interface Task {
  id: string
  name: string
  type: TaskType
  enabled: boolean
  icon?: string
  deleted?: boolean
  points?: number // 新增：正向默认 1，减分默认 -1；缺失时按类型回退默认值
}
```

### D1.2 固定项家庭级分值覆盖（R2）
固定项（`FIXED_TASKS` 全局常量，不可改）的分值在家庭级覆盖，新增 `ConfigShape.fixedTaskPoints`：
```ts
fixedTaskPoints: Record<string, Record<string, number>> // userId -> taskId -> points（1~5）
```
- `getFixedPoints(userId, taskId): number` → 返回覆盖值或默认 `1`。
- `setFixedPoints(userId, taskId, points)` → `pushConfig({ fixedTaskPoints })`。
- `bonus` / `penalty` / `custom` 的 `points` 直接存在各自 `Task` 对象上（随种子与增删写入）。

### D1.3 分值边界
```ts
const POSITIVE_RANGE = { min: 1, max: 5 }   // fixed/bonus/custom
const PENALTY_RANGE  = { min: -5, max: -1 } // penalty
function defaultPoints(type: TaskType): number { return type === 'penalty' ? -1 : 1 }
function clampPoints(type: TaskType, v: number): number { /* 越界拒绝：抛错 */ }
```

### D1.4 历史快照（R4）
`DailyRecord` 新增：
```ts
export interface TaskSnapshot {
  id: string
  name: string
  icon?: string
  points: number
  type: TaskType
}
export interface DailyRecord {
  userId: string
  date: string
  completedTaskIds: string[]       // 保留：身份/兼容
  completedTaskSnapshots?: TaskSnapshot[] // 新增：冗余快照
  mealStatus: MealStatus
}
```

## D2. 计分统一（R3）

- 前端 `scoreOf(taskId)` 废弃，改为 `scoreOfTask(task: Task | TaskSnapshot)` 读 `points`。
- `computeScore(record)` 优先对 `completedTaskSnapshots` 求和；若无快照（旧记录）回退 `scoreOfId`（penalty 前缀逻辑）。
- 云函数 `scoreOfId(id)` 废弃，改为 `scoreOfSnapshot(snap)` 读 `points`；`computeRecordScore` / `sumEarned` / `updateMonthlyScore` 优先读 `completedTaskSnapshots`，无快照回退 penalty 前缀。
- 单一来源：客户端在 `saveDailyRecord` / `toggleTaskCompletion` 时构建快照（从 `getTasks`/当前定义取 points），云函数只信任快照的 points。

## D3. 快照写入链路（R4/R5）

- `toggleTaskCompletion(userId, date, taskId)`：在 push 任务时，同时用 `getTasks` 找到该 task，构造 `TaskSnapshot` 追加到 `completedTaskSnapshots`；移除时同步从快照数组删除。
- `saveDailyRecord` → 云函数 `saveRecord` 存储 `completedTaskSnapshots`，并用其 points 计算 `totalScore` 增量（`_.inc(delta)`）。

## D4. 配置并发合并 + 实时同步（R6 / R6b）

### D4.1 乐观锁
- `familyConfig` 文档增加 `version: number`（创建时 `0`）。
- `saveConfig`：`db.collection('familyConfig').where({ _id: familyId, version: cur }).update({ data: { ...patch, version: _.inc(1) } })`；若 `modifiedCount === 0` → 冲突：拉最新文档，按 id 合并 patch（users 按 id、各 tasks 数组按 id 合并、其余字段浅覆盖），重试（上限 3 次）。

### D4.2 实时监听
- `data.ts` 新增 `subscribeConfig(familyId)`：调用 `db.collection('familyConfig').doc(familyId).watch()`（经云函数或直连 SDK）；收到变更 → `normalizeConfig` 刷新 `configCache` → 触发一个轻量事件总线 `emitConfigChange()`，页面 `onShow`/订阅后重渲染。

## D5. 架构债

- **R7 旧集合清理（gated）**：先用读取核实 `miniprogram/pages/checkin`、`utils/checkin.ts` 是否仍读写 `checkinCategories/Projects/Records`。仅当确认 personal-checkin 已不依赖时，才删除云函数对应 action；若仍有存量 `checkinRecords` 数据，提供一次性 `migrateCheckinRecords` action 并入 `records`。
- **R8 死代码**：删除 `migrateLocalToCloud` 及调用点（grep 调用方）。
- **R9 时区**：新增 `CST_OFFSET = 8*3600*1000` 与 `todayCST()`，前端日期分桶改用东八区；云函数 `getMonthKey` 已 `+8h`，保持一致。
- **R10 权限**：`saveConfig` 对非 admin 提交 `ADMIN_ONLY_FIELDS` 时返回 `{ ok:false, error:'包含越权字段', ignored: [...] }`；客户端 `pushConfig` 上报该列表。

## D6. UI（R11，实现前须读 `ui-design`）

设置页 `pages/tasks/tasks` 重组为三模块，每个模块为「主标题 + 说明」复合形态：
- **积分项目**：主标题「积分项目」+ 说明「小朋友每日打卡项，完成得 1~5 分」；含固定项（启停/排序/分值 stepper）+ 自定义项（增删/分值）。
- **加分项**：主标题「加分项」+ 说明「额外表现好的行为，完成加 1~5 分」。
- **减分项**：主标题「减分项」+ 说明「需提醒的行为，完成扣 1~5 分」。
- 每个任务行增加按类型区间限定的分值 stepper（1~5 / -5~-1）。

### D6.1 UI 设计稿（Phase F · R11/R1，已产出待确认）

> 遵循 `rules/ui-design/rule.md`：**品牌逃逸**——本项目 `配色.md` 已规定马卡龙色系，故沿用 `Soft/pastel` 基调；但默认规则禁止紫色系，故**禁用薰衣草 #D4C5F9 于任何交互控件**，减分项语义色改用暖珊瑚 `#FF8E7A`。

**DESIGN SPECIFICATION**
1. **Purpose**：设置页重组为三模块（积分项目/加分项/减分项）「主标题+说明」形态，每行带类型限界分值 stepper（正向 1~5、减分 −5~−1），可视化差异化激励。
2. **Aesthetic Direction**：`Soft/pastel`（马卡龙，沿用品牌）。
3. **Color Palette**：
   - 页面底 `linear-gradient(180deg,#FFFAF5,#FFF2EA)`；主文字 `#4A3F38`、说明 `#8C827A`、弱提示 `#B5ACA4`
   - 卡片 `#FFFFFF`、分割线 `#F2EDE8`、输入框底 `#FFF8F5`
   - 正向语义 草莓 `#FFAFA3`/深 `#FF8577`/浅底 `#FFF0EE`；**减分语义 暖珊瑚 `#FF8E7A`/深 `#F2685C`（替代薰衣草，规避禁色）**
   - 模块左 accent 竖条色：积分项目=薄荷 `#6ECBA0`、加分项=蜜桃 `#FFD3B4`、减分项=珊瑚 `#FF8E7A`
   - 阴影 `--sh-card:0 8rpx 30rpx rgba(255,175,163,.12)`
4. **Typography**：`"Yuanti SC","PingFang SC",sans-serif`（品牌指定，非禁用字体）；模块主标题 21px/800/#4A3F38、说明 13px/400/行高1.6/#8C827A、任务名 15px/500、stepper 值 16px/700/白。禁用纯黑。
5. **Layout Strategy（非对称/破局）**：三模块纵向堆叠（间距40rpx），每模块=头部块+卡片块；头部块左侧 8rpx×48rpx 圆角 accent 竖条（模块语义色）+ 标题/说明左对齐堆叠（非居中）；卡片块白卡 `radius:24rpx`+软阴影；任务行三栏 `[拖拽手柄/icon] · 任务名(弹性) · [分值stepper]`（fixed 行再加 switch，custom/bonus/penalty 行右端删除 icon），stepper 紧贴右缘形成疏密对比。

**模块文案定稿**：积分项目/「小朋友每日打卡项，完成得 1~5 分」；加分项/「额外表现好的行为，完成加 1~5 分」；减分项/「需提醒的行为，完成扣 1~5 分」。

**分值 Stepper 规范**：`[−] ◯值 [+]` 药丸；正向 1~5（初值 `points??1`，到界禁用+toast）；减分 −5~−1（显示 `−3`，到界禁用+toast）；fixed 走 `setFixedPoints`，bonus/penalty/custom 改 `item.points` 随 `save*Tasks` 持久化。Motion：数值 pop(scale 1→1.18→1)、按压 scale(.94)、卡片错峰入场。

## D7. 测试与验证

- 单元测试：`clampPoints` / `scoreOfTask` / `computeScore`（含旧记录回退）/ `getFixedPoints` 覆盖回退。
- 集成：并发双写模拟（乐观锁不丢）、快照读历史、时区边界。
- 运行 `npm run test` + `tsc --noEmit` 验证。
