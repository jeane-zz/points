# 云端数据共享 设计文档

日期：2026-07-01
背景：现应用为纯本地（`wx.getStorageSync`）、全同步、按当前用户隔离。目标是让**多个微信号共享同一家庭的全部数据，并在不同设备/环境保持一致**。
架构：**方案 A —— 云函数网关 + 云开发数据库为唯一数据源**。
云环境：`cloud1-d1gqdf46jde894b38`（已在 `app.ts` init）。

## 1. 术语

- **家长**：操作小程序的微信号，用 `openid` 标识。
- **小朋友**：被记积分的对象，即现有 `User[]`（`app_users`）。
- **家庭**：共享空间，含多个小朋友 + 全部记录；家长通过邀请码加入同一家庭。

## 2. 数据模型（云数据库集合）

所有集合权限设为「仅管理端可读写」。客户端**不直连数据库**，一切经云函数（admin 权限）读写，由云函数按 openid 校验家庭成员身份。这是共享 + 安全的关键。

| 集合 | 文档结构 | 说明 |
|---|---|---|
| `families` | `{ _id, inviteCode, ownerOpenid, createdAt }` | 一个家庭一条，`inviteCode` 唯一（建有索引） |
| `members` | `{ _id: openid, familyId, role, joinedAt }` | openid→家庭 的 O(1) 查询；`role`: `admin`/`user` |
| `familyConfig` | `{ _id: familyId, users, customTasks, bonusTasks, disabledFixedTasks, holidayRules, reminder }` | 全部配置类数据，一个家庭一条 |
| `records` | `{ _id: "{familyId}_{userId}_{date}", familyId, userId, date, completedTaskIds, mealStatus }` | 每日打卡，一天一条，按 `familyId`+`userId`+日期区间查 |
| `menus` | `{ _id: "{familyId}_{userId}_{weekStart}", familyId, userId, weekStart, days, imagePath, sourceText }` | 每周食谱 |

**留本地、不共享的数据**（每台设备各自偏好）：
- `currentUserId`（当前选中哪个小朋友）
- 各页 UI 临时态

## 3. 邀请码

- 格式：6 位大写字母 + 数字（如 `K7P2QX`）。
- 生成：云函数端随机生成，查重后写入；冲突则重试。

## 4. 角色 / 权限

- 角色绑定成员身份：**创建家庭者 = admin，通过邀请码加入者 = user**。
- **去掉设置页的「手动切换角色」**（与原需求 7 的手动切换不同，改为按成员身份）。
- admin 可改项目配置；user 仅可勾选完成/增删自定义项目（沿用现有页面对 role 的判断，role 来源改为成员身份）。

## 5. 云函数 `db`（单入口，按 action 分发）

从 `cloud.getWXContext().OPENID` 取调用者身份。除 `create/join/getMyFamily` 外，每个 action 先校验 openid ∈ 目标 familyId 成员。

| action | 入参 | 行为 / 返回 |
|---|---|---|
| `createFamily` | — | 生成邀请码、建 `families`、把自己写入 `members`(admin)、建空 `familyConfig`；返回 `{ familyId, inviteCode, role:'admin' }` |
| `joinFamily` | `{ inviteCode }` | 校验码 → 写 `members`(user)；返回 `{ familyId, role:'user' }`；码无效返回错误 |
| `getMyFamily` | — | 由 openid 查 `members`；返回 `{ familyId, role }` 或 `null` |
| `getConfig` | — | 返回该家庭 `familyConfig` |
| `saveConfig` | `{ patch }` | 合并写入 `familyConfig`（admin 才可写配置项；user 仅可写 customTasks 自己那部分——沿用现有权限口径） |
| `getRecords` | `{ userId, start, end }` | 返回区间内该小朋友的 `records[]` |
| `saveRecord` | `{ record }` | upsert 单条 `records` |
| `getMenu` | `{ userId, weekStart }` | 返回 `menus` 单条 |
| `saveMenu` | `{ menu }` | upsert `menus` |

**统计不在云端算**：客户端拉 config + 区间 records，复用既有纯函数 `getDailyScores` / `getTaskBreakdown` / `getStats` 计算。统计逻辑只有一份。

## 6. 客户端数据层改造（`utils/data.ts` → 异步）

- 新增 `utils/cloud.ts`：`wx.cloud.callFunction({ name:'db', data:{ action, ... } })` 的薄封装 + 错误处理。
- **配置类**：`app.onLaunch` 解析家庭 + 拉一次 `getConfig` 存入 `app.globalData.config`；页面**同步**从内存读（改动最小）。写操作：更新内存 + 异步 `saveConfig` 推云端。
- **记录类**：各页 `onShow` 按需异步 `getRecords`（带 loading 态）；打卡 `saveRecord` 异步写。
- `initStorage` 的职责收窄为初始化本地 UI 偏好；数据默认值改由云端 config 保证。
- 涉及页面：`index`、`tasks`、`statistics`、`history`、`recipe`、`logs`、`users` 逐页接异步。

## 7. 家庭入口 Gate（新增 `pages/family/family`）

- `app.onLaunch` → `getMyFamily`：
  - 有家庭：写入 globalData，正常进入首页。
  - 无家庭：跳 `pages/family/family`，提供「创建家庭」/「输入邀请码加入」。
- 创建成功展示邀请码，可复制分享给家人。

## 8. 本地数据迁移

- 升级后首次、且刚「创建家庭」：把本地 `app_users` / 各任务配置 / `app_daily_records` / `app_weekly_menus` 一次性推到云端（config + records + menus），成功后以云端为准，本地 storage 仅留 UI 偏好。
- 「加入家庭」不迁移本地数据（以被加入家庭的云端数据为准）。

## 9. 一致性

- 云端为唯一真相；各页 `onShow` 重新拉取，切设备/切账号看到同一份。
- 冲突：单条 record/config 采用「后写覆盖」（upsert），家庭内并发编辑同一条的概率低，可接受。

## 实施阶段（供 writing-plans 拆解）

1. 云函数 `db` + 数据库集合与权限、索引
2. `utils/cloud.ts` + `data.ts` 异步化（config 内存缓存 + record 异步）
3. 家庭 Gate 页 + `app.onLaunch` 流程
4. 逐页接异步 + role 改为成员身份、去掉手动切换
5. 本地数据迁移
6. 联调验证（真机 + 两个微信号共享）

## 非目标

- 不做实时协作/推送（靠 onShow 拉取即可）。
- 不做家庭内多角色精细权限（仅 admin/user 两级，沿用现有口径）。
- 不做离线编辑合并（弱网表现为拉取失败提示重试）。
