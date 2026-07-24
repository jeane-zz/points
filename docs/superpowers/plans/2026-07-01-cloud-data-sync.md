# 云端数据共享 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把纯本地小程序改造成云端数据共享：多个微信号通过邀请码加入同一家庭，共享全部数据，跨设备一致。

**Architecture:** 方案 A —— 客户端不直连数据库，所有读写经单一云函数 `db`（admin 权限）按 openid 校验家庭成员身份后操作云数据库。配置类数据在 `app.globalData` 内存缓存供页面同步读取，记录类按需异步拉取。统计沿用既有纯函数在客户端计算。

**Tech Stack:** 微信小程序（TypeScript, glass-easel）、微信云开发（云函数 `wx-server-sdk` + 云数据库）、Node 内置 `node:test`（仅用于云函数纯 JS 逻辑单测）。

## Global Constraints

- 云环境 ID：`cloud1-d1gqdf46jde894b38`（已在 `miniprogram/app.ts` 的 `CLOUD_ENV` 常量）。
- 编译目标不支持可选链 `?.` / 空值合并 `??`（`project.config.json` es6:false）——TS 代码用显式判空。
- 邀请码格式：6 位，大写字母 A–Z + 数字 0–9（如 `K7P2QX`）。
- 角色绑定成员身份：创建者 `admin`，加入者 `user`；**删除设置页的手动切换角色**。
- 留本地不共享：`app_current_user`（当前选中小朋友）+ UI 临时态。
- 缩进 2 空格；中文文案沿用现有语气。

---

## File Structure

**新建**
- `cloudfunctions/db/index.js` — 云函数入口，按 `action` 分发
- `cloudfunctions/db/package.json` — 依赖 `wx-server-sdk`
- `cloudfunctions/db/lib/invite.js` — 邀请码生成（纯函数，可单测）
- `cloudfunctions/db/test/invite.test.js` — invite 单测（node:test）
- `miniprogram/utils/cloud.ts` — `wx.cloud.callFunction` 薄封装
- `miniprogram/pages/family/family.{ts,wxml,wxss,json}` — 家庭入口页

**修改**
- `miniprogram/utils/data.ts` — 异步化：config 内存缓存 + record/menu 走云函数
- `miniprogram/app.ts` — onLaunch 解析家庭并路由 gate
- `miniprogram/app.json` — 注册 family 页
- 各页面 `index / tasks / statistics / history / recipe / logs / users` — 接异步、role 改为成员身份

---

## Phase 1 — 云函数与数据库

### Task 1: 创建数据库集合、权限与索引

**Files:**
- 无代码文件；在微信开发者工具「云开发控制台」操作，结果记录到 `docs/superpowers/plans/db-setup-notes.md`

**Interfaces:**
- Produces: 集合 `families` / `members` / `familyConfig` / `records` / `menus`，权限均为「仅管理端可读写」

- [ ] **Step 1: 建集合**

在云开发控制台 → 数据库 → 新建以下 5 个集合：`families`、`members`、`familyConfig`、`records`、`menus`。

- [ ] **Step 2: 设权限**

每个集合 → 权限设置 → 选「仅管理端可读写（自定义安全规则 `{"read": false, "write": false}`）」。客户端不直连，全部经云函数 admin 权限。

- [ ] **Step 3: 建索引**

- `families`：字段 `inviteCode`，唯一索引。
- `members`：`_id` 即 openid（默认主键），无需额外索引。
- `records`：组合索引 `familyId`(升序) + `userId`(升序) + `date`(升序)。

- [ ] **Step 4: 记录**

新建 `docs/superpowers/plans/db-setup-notes.md`，写下集合名、权限规则、索引，便于他人复现。

- [ ] **Step 5: Commit**

```bash
git add docs/superpowers/plans/db-setup-notes.md
git commit -m "docs: record cloud DB collections and indexes setup"
```

---

### Task 2: 邀请码生成器（纯函数 + TDD）

**Files:**
- Create: `cloudfunctions/db/lib/invite.js`
- Test: `cloudfunctions/db/test/invite.test.js`

**Interfaces:**
- Produces: `generateCode(): string` 生成 6 位 A–Z0–9 码；`isValidCode(code: string): boolean` 校验格式

- [ ] **Step 1: 写失败测试**

创建 `cloudfunctions/db/test/invite.test.js`：

```js
const { test } = require('node:test')
const assert = require('node:assert')
const { generateCode, isValidCode } = require('../lib/invite')

test('generateCode returns 6 chars of A-Z0-9', () => {
  for (let i = 0; i < 200; i += 1) {
    const code = generateCode()
    assert.match(code, /^[A-Z0-9]{6}$/, `bad code: ${code}`)
  }
})

test('isValidCode accepts valid and rejects invalid', () => {
  assert.strictEqual(isValidCode('K7P2QX'), true)
  assert.strictEqual(isValidCode('k7p2qx'), false) // 小写
  assert.strictEqual(isValidCode('K7P2Q'), false)  // 5 位
  assert.strictEqual(isValidCode('K7P2QXA'), false) // 7 位
  assert.strictEqual(isValidCode(''), false)
  assert.strictEqual(isValidCode('K7-2QX'), false) // 非法字符
})
```

- [ ] **Step 2: 运行确认失败**

Run: `node --test cloudfunctions/db/test/invite.test.js`
Expected: FAIL — `Cannot find module '../lib/invite'`

- [ ] **Step 3: 实现**

创建 `cloudfunctions/db/lib/invite.js`：

```js
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'

function generateCode() {
  let code = ''
  for (let i = 0; i < 6; i += 1) {
    code += ALPHABET[Math.floor(Math.random() * ALPHABET.length)]
  }
  return code
}

function isValidCode(code) {
  return typeof code === 'string' && /^[A-Z0-9]{6}$/.test(code)
}

module.exports = { generateCode, isValidCode }
```

- [ ] **Step 4: 运行确认通过**

Run: `node --test cloudfunctions/db/test/invite.test.js`
Expected: PASS（2 tests）

- [ ] **Step 5: Commit**

```bash
git add cloudfunctions/db/lib/invite.js cloudfunctions/db/test/invite.test.js
git commit -m "feat(db): add invite code generator with tests"
```

---

### Task 3: 云函数 `db` 骨架 + 家庭 action

**Files:**
- Create: `cloudfunctions/db/index.js`
- Create: `cloudfunctions/db/package.json`
- Modify: `cloudfunctions/db/lib/invite.js`（已存在，仅被引用）

**Interfaces:**
- Consumes: `generateCode`, `isValidCode`（Task 2）
- Produces: 云函数 `db`，支持 `action`: `createFamily` / `joinFamily` / `getMyFamily`
  - 统一返回 `{ ok: true, data }` 或 `{ ok: false, error }`
  - `createFamily` → `data: { familyId, inviteCode, role: 'admin' }`
  - `joinFamily({ inviteCode })` → `data: { familyId, role: 'user' }`
  - `getMyFamily` → `data: { familyId, role } | null`

- [ ] **Step 1: package.json**

创建 `cloudfunctions/db/package.json`：

```json
{
  "name": "db",
  "version": "1.0.0",
  "main": "index.js",
  "dependencies": {
    "wx-server-sdk": "~2.6.3"
  }
}
```

- [ ] **Step 2: 实现入口 + 家庭 action**

创建 `cloudfunctions/db/index.js`：

```js
const cloud = require('wx-server-sdk')
const { generateCode, isValidCode } = require('./lib/invite')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

const ok = (data) => ({ ok: true, data })
const fail = (error) => ({ ok: false, error })

// openid → 成员记录（含 familyId, role），无则 null
async function getMember(openid) {
  const res = await db.collection('members').doc(openid).get().catch(() => null)
  return res && res.data ? res.data : null
}

async function createFamily(openid) {
  // 生成不重复邀请码
  let inviteCode = ''
  for (let i = 0; i < 5; i += 1) {
    const candidate = generateCode()
    const dup = await db.collection('families').where({ inviteCode: candidate }).count()
    if (dup.total === 0) { inviteCode = candidate; break }
  }
  if (!inviteCode) return fail('邀请码生成失败，请重试')

  const familyRes = await db.collection('families').add({
    data: { inviteCode, ownerOpenid: openid, createdAt: db.serverDate() },
  })
  const familyId = familyRes._id

  await db.collection('members').doc(openid).set({
    data: { familyId, role: 'admin', joinedAt: db.serverDate() },
  })
  await db.collection('familyConfig').doc(familyId).set({
    data: {
      users: [{ id: 'admin', name: '管理员', role: 'admin' }],
      customTasks: {},
      bonusTasks: {},
      disabledFixedTasks: {},
      holidayRules: [],
      reminder: { enabled: true, time: '20:30' },
    },
  })
  return ok({ familyId, inviteCode, role: 'admin' })
}

async function joinFamily(openid, inviteCode) {
  if (!isValidCode(inviteCode)) return fail('邀请码格式不正确')
  const res = await db.collection('families').where({ inviteCode }).get()
  if (!res.data.length) return fail('邀请码无效')
  const familyId = res.data[0]._id
  await db.collection('members').doc(openid).set({
    data: { familyId, role: 'user', joinedAt: db.serverDate() },
  })
  return ok({ familyId, role: 'user' })
}

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext()
  if (!OPENID) return fail('无法获取用户身份')
  const { action } = event || {}

  try {
    if (action === 'createFamily') return await createFamily(OPENID)
    if (action === 'joinFamily') return await joinFamily(OPENID, event.inviteCode)
    if (action === 'getMyFamily') {
      const member = await getMember(OPENID)
      return ok(member ? { familyId: member.familyId, role: member.role } : null)
    }
    return fail(`未知 action: ${action}`)
  } catch (err) {
    return fail((err && (err.errMsg || err.message)) || '云函数执行失败')
  }
}
```

- [ ] **Step 3: 上传部署**

在开发者工具中右键 `cloudfunctions/db` → 「上传并部署：云端安装依赖」。等待部署完成。

- [ ] **Step 4: 手动验证**

云开发控制台 → 云函数 → `db` → 测试，入参 `{"action":"createFamily"}` → 返回 `{ ok:true, data:{ familyId, inviteCode, role:'admin' } }`。
用返回的 inviteCode 测 `{"action":"joinFamily","inviteCode":"<码>"}`（模拟同一 openid 会覆盖成员，属预期）。
测 `{"action":"getMyFamily"}` → 返回含 familyId。
检查数据库 `families`/`members`/`familyConfig` 各新增文档。

- [ ] **Step 5: Commit**

```bash
git add cloudfunctions/db/
git commit -m "feat(db): add cloud function with family create/join/lookup"
```

---

### Task 4: 云函数 config action

**Files:**
- Modify: `cloudfunctions/db/index.js`

**Interfaces:**
- Consumes: `getMember`（Task 3）
- Produces: `getConfig` → `data: <familyConfig 文档>`；`saveConfig({ patch })` → `data: { updated: true }`
  - `saveConfig` 仅合并 patch 中的字段；`admin` 可写任意字段，`user` 仅可写 `customTasks`

- [ ] **Step 1: 加 config action**

在 `index.js` 的 `joinFamily` 函数后新增：

```js
async function getConfig(familyId) {
  const res = await db.collection('familyConfig').doc(familyId).get().catch(() => null)
  return res && res.data ? res.data : null
}

const ADMIN_ONLY_FIELDS = ['users', 'bonusTasks', 'disabledFixedTasks', 'holidayRules', 'reminder']

async function saveConfig(member, patch) {
  if (!patch || typeof patch !== 'object') return fail('缺少 patch')
  const data = {}
  Object.keys(patch).forEach((key) => {
    if (member.role !== 'admin' && ADMIN_ONLY_FIELDS.indexOf(key) >= 0) return // 越权字段忽略
    data[key] = patch[key]
  })
  if (!Object.keys(data).length) return fail('无可写字段')
  await db.collection('familyConfig').doc(member.familyId).update({ data })
  return ok({ updated: true })
}
```

- [ ] **Step 2: 在 exports.main 分发中接入**

在 `getMyFamily` 分支后、`return fail(未知 action)` 前插入：

```js
    const member = await getMember(OPENID)
    if (!member) return fail('尚未加入家庭')
    if (action === 'getConfig') return ok(await getConfig(member.familyId))
    if (action === 'saveConfig') return await saveConfig(member, event.patch)
```

- [ ] **Step 3: 部署并验证**

上传部署后，云函数测试 `{"action":"getConfig"}` → 返回 config；`{"action":"saveConfig","patch":{"customTasks":{"admin":[]}}}` → `{ ok:true }`，数据库对应文档已更新。

- [ ] **Step 4: Commit**

```bash
git add cloudfunctions/db/index.js
git commit -m "feat(db): add getConfig/saveConfig with role-based field guard"
```

---

### Task 5: 云函数 records / menus action

**Files:**
- Modify: `cloudfunctions/db/index.js`

**Interfaces:**
- Consumes: `getMember`
- Produces:
  - `getRecords({ userId, start, end })` → `data: DailyRecord[]`（该小朋友区间内记录）
  - `saveRecord({ record })` → `data: { updated: true }`（upsert，_id = `${familyId}_${userId}_${date}`）
  - `getMenu({ userId, weekStart })` → `data: WeeklyMenu | null`
  - `saveMenu({ menu })` → `data: { updated: true }`（_id = `${familyId}_${userId}_${weekStart}`）

- [ ] **Step 1: 加 records/menus 函数**

在 `saveConfig` 后新增：

```js
async function getRecords(familyId, userId, start, end) {
  const res = await db.collection('records')
    .where({ familyId, userId, date: _.gte(start).and(_.lte(end)) })
    .limit(400)
    .get()
  return res.data
}

async function saveRecord(familyId, record) {
  const id = `${familyId}_${record.userId}_${record.date}`
  await db.collection('records').doc(id).set({
    data: {
      familyId,
      userId: record.userId,
      date: record.date,
      completedTaskIds: record.completedTaskIds || [],
      mealStatus: record.mealStatus || {},
    },
  })
  return ok({ updated: true })
}

async function getMenu(familyId, userId, weekStart) {
  const id = `${familyId}_${userId}_${weekStart}`
  const res = await db.collection('menus').doc(id).get().catch(() => null)
  return res && res.data ? res.data : null
}

async function saveMenu(familyId, menu) {
  const id = `${familyId}_${menu.userId}_${menu.weekStart}`
  await db.collection('menus').doc(id).set({ data: Object.assign({ familyId }, menu) })
  return ok({ updated: true })
}
```

- [ ] **Step 2: 接入分发**

在 `saveConfig` 分支后插入：

```js
    if (action === 'getRecords') return ok(await getRecords(member.familyId, event.userId, event.start, event.end))
    if (action === 'saveRecord') return await saveRecord(member.familyId, event.record)
    if (action === 'getMenu') return ok(await getMenu(member.familyId, event.userId, event.weekStart))
    if (action === 'saveMenu') return await saveMenu(member.familyId, event.menu)
```

- [ ] **Step 3: 部署并验证**

`{"action":"saveRecord","record":{"userId":"admin","date":"2026-07-01","completedTaskIds":["wake","brush"],"mealStatus":{}}}` → `{ ok:true }`。
`{"action":"getRecords","userId":"admin","start":"2026-06-01","end":"2026-07-31"}` → 返回含该条。

- [ ] **Step 4: Commit**

```bash
git add cloudfunctions/db/index.js
git commit -m "feat(db): add records and menus read/write actions"
```

---

## Phase 2 — 客户端数据层异步化

### Task 6: `utils/cloud.ts` 调用封装

**Files:**
- Create: `miniprogram/utils/cloud.ts`

**Interfaces:**
- Produces: `callDb<T>(action: string, payload?: Record<string, unknown>): Promise<T>`
  - 成功返回 `data`；失败 `throw new Error(error)`

- [ ] **Step 1: 实现**

创建 `miniprogram/utils/cloud.ts`：

```ts
interface DbResult<T> {
  ok: boolean
  data?: T
  error?: string
}

// 统一调用云函数 db；失败抛错，调用方负责 catch 提示
export function callDb<T>(action: string, payload: Record<string, unknown> = {}): Promise<T> {
  return new Promise((resolve, reject) => {
    wx.cloud.callFunction({
      name: 'db',
      data: Object.assign({ action }, payload),
      success: (res) => {
        const result = res.result as DbResult<T>
        if (result && result.ok) {
          resolve(result.data as T)
        } else {
          reject(new Error((result && result.error) || '请求失败'))
        }
      },
      fail: (err) => reject(new Error(err.errMsg || '网络错误')),
    })
  })
}
```

- [ ] **Step 2: 编译检查**

Run: `npx tsc --noEmit 2>&1 | grep cloud.ts || echo "cloud.ts OK"`
Expected: `cloud.ts OK`（无该文件报错；WeChat typings 的既有报错忽略）

- [ ] **Step 3: Commit**

```bash
git add miniprogram/utils/cloud.ts
git commit -m "feat: add cloud callDb wrapper"
```

---

### Task 7: `data.ts` — 家庭状态 + config 内存缓存

**Files:**
- Modify: `miniprogram/utils/data.ts`

**Interfaces:**
- Consumes: `callDb`（Task 6）
- Produces:
  - `loadFamily(): Promise<{ familyId, role } | null>` — 查家庭并缓存到模块内存
  - `getFamilyId(): string`，`getRole(): Role` — 同步读内存
  - `loadConfig(): Promise<void>` — 拉 config 存内存
  - config 读取函数改为同步读内存：`getUsers` / `getCustomTasks` / `getBonusTasks` / `getDisabledFixedTaskIds` / `getHolidayRules` / `getReminderSetting` 等
  - config 写入函数改为「更新内存 + 异步 `saveConfig`」：`saveCustomTasks` / `saveBonusTasks` / `setFixedTaskEnabled` / `updateUser` / `addUser` / `deleteUser` / `setReminderSetting`

- [ ] **Step 1: 加家庭/config 内存层**

在 `data.ts` 顶部（接口定义后）新增：

```ts
import { callDb } from './cloud'

interface FamilyState { familyId: string; role: Role }
interface ConfigShape {
  users: User[]
  customTasks: Record<string, Task[]>
  bonusTasks: Record<string, Task[]>
  disabledFixedTasks: Record<string, string[]>
  holidayRules: HolidayRule[]
  reminder: ReminderSetting
}

let familyState: FamilyState | null = null
let configCache: ConfigShape | null = null

export async function loadFamily(): Promise<FamilyState | null> {
  familyState = await callDb<FamilyState | null>('getMyFamily')
  return familyState
}

export function setFamilyState(state: FamilyState) {
  familyState = state
}

export function getFamilyId(): string {
  return familyState ? familyState.familyId : ''
}

export function getRole(): Role {
  return familyState ? familyState.role : 'user'
}

export async function loadConfig(): Promise<void> {
  configCache = await callDb<ConfigShape>('getConfig')
}

function cfg(): ConfigShape {
  if (!configCache) {
    configCache = {
      users: [], customTasks: {}, bonusTasks: {},
      disabledFixedTasks: {}, holidayRules: [], reminder: DEFAULT_REMINDER,
    }
  }
  return configCache
}

// 内存改动后异步落云端；调用方无需 await（失败仅告警）
function pushConfig(patch: Partial<ConfigShape>) {
  callDb('saveConfig', { patch }).catch((e) => {
    wx.showToast({ title: '同步失败', icon: 'none' })
    console.error('saveConfig failed', e)
  })
}
```

- [ ] **Step 2: 改写 config 读函数为读内存**

替换以下函数体（示例，全部改为读 `cfg()`）：

```ts
export function getUsers() { return cfg().users }
export function getCustomTasks(userId: string) { return cfg().customTasks[userId] || [] }
export function getBonusTasks(userId: string): Task[] {
  const map = cfg().bonusTasks
  if (!(userId in map)) {
    map[userId] = DEFAULT_BONUS_TASKS.map((t) => ({ ...t }))
    pushConfig({ bonusTasks: map })
  }
  return map[userId]
}
export function getDisabledFixedTaskIds(userId: string): string[] {
  return cfg().disabledFixedTasks[userId] || []
}
export function getHolidayRules() { return cfg().holidayRules }
export function getReminderSetting(): ReminderSetting { return cfg().reminder }
export function getCurrentRole(): Role { return getRole() } // 兼容旧调用，改读成员身份
```

- [ ] **Step 3: 改写 config 写函数为「改内存 + pushConfig」**

```ts
export function saveCustomTasks(userId: string, tasks: Task[]) {
  cfg().customTasks[userId] = tasks
  pushConfig({ customTasks: cfg().customTasks })
}
export function saveBonusTasks(userId: string, tasks: Task[]) {
  cfg().bonusTasks[userId] = tasks
  pushConfig({ bonusTasks: cfg().bonusTasks })
}
export function setFixedTaskEnabled(userId: string, taskId: string, enabled: boolean) {
  const map = cfg().disabledFixedTasks
  const current = new Set(map[userId] || [])
  if (enabled) current.delete(taskId); else current.add(taskId)
  map[userId] = Array.from(current)
  pushConfig({ disabledFixedTasks: map })
}
export function setReminderSetting(setting: ReminderSetting) {
  cfg().reminder = setting
  pushConfig({ reminder: setting })
}
export function addUser(name: string, avatar?: string) {
  const id = `user_${Date.now()}`
  cfg().users.push({ id, name, role: 'user', avatar })
  pushConfig({ users: cfg().users })
  return id
}
export function updateUser(userId: string, patch: { name?: string; avatar?: string }) {
  const user = cfg().users.find((u) => u.id === userId)
  if (!user) return
  if (patch.name !== undefined && patch.name.trim()) user.name = patch.name.trim()
  if (patch.avatar !== undefined) user.avatar = patch.avatar
  pushConfig({ users: cfg().users })
}
export function deleteUser(userId: string) {
  cfg().users = cfg().users.filter((u) => u.id !== userId)
  pushConfig({ users: cfg().users })
  if (getCurrentUserId() === userId && cfg().users.length > 0) setCurrentUserId(cfg().users[0].id)
}
```

- [ ] **Step 4: 删除 config 相关的 STORAGE_KEYS 与 initStorage 分支**

`STORAGE_KEYS` 仅保留 `currentUserId`。`initStorage` 仅初始化 `currentUserId`（无则不设）。删除 `getStorage`/`setStorage` 对 config keys 的使用（`setCurrentUserId`/`getCurrentUserId` 保留读写本地 storage）。`getCurrentRole`/`setCurrentRole` 中 `setCurrentRole` 删除（角色不再手动设）。

- [ ] **Step 5: 编译检查**

Run: `npx tsc --noEmit 2>&1 | grep "utils/data.ts" || echo "data.ts config part OK"`
Expected: 仅可能因 record 函数尚未改（Task 8）报错；config 相关无报错。若有 record 相关报错，Task 8 处理。

- [ ] **Step 6: Commit**

```bash
git add miniprogram/utils/data.ts
git commit -m "refactor(data): move config to in-memory cache backed by cloud"
```

---

### Task 8: `data.ts` — records / menus 异步化

**Files:**
- Modify: `miniprogram/utils/data.ts`

**Interfaces:**
- Consumes: `callDb`, `getFamilyId`
- Produces:
  - `fetchRecords(userId, start, end): Promise<DailyRecord[]>`
  - `fetchDailyRecord(userId, date): Promise<DailyRecord>`（无则返回空记录，不写库）
  - `saveDailyRecord(record): Promise<void>`（异步 upsert）
  - `toggleTaskCompletion(userId, date, taskId): Promise<DailyRecord>`（读→改→存）
  - `fetchWeeklyMenu / saveWeeklyMenu`（异步）
  - 统计函数 `getStats` / `getDailyScores` / `getTaskBreakdown` 改为**接收 records 数组**参数（纯计算，不再读 storage）

- [ ] **Step 1: 改统计函数签名为接收 records**

把三个统计函数改为接受 `records: DailyRecord[]`：

```ts
export function computeStats(records: DailyRecord[], userId: string, date: string) {
  const target = new Date(date)
  const todayKey = formatDateKey(target)
  const weekStart = getWeekStart(target)
  const monthStart = `${target.getFullYear()}-${(target.getMonth() + 1).toString().padStart(2, '0')}-01`
  const byDate: Record<string, DailyRecord> = {}
  records.forEach((r) => { if (r.userId === userId) byDate[r.date] = r })
  const dayRec = byDate[todayKey]
  const daily = { date: todayKey, score: dayRec ? computeScore(dayRec) : 0 }
  let weekly = 0, monthly = 0
  Object.values(byDate).forEach((r) => {
    if (r.date >= weekStart && r.date <= todayKey) weekly += computeScore(r)
    if (r.date >= monthStart && r.date <= todayKey) monthly += computeScore(r)
  })
  return { daily, weekly, monthly }
}

export function computeDailyScores(records: DailyRecord[], userId: string, startDate: string, endDate: string): DailyScorePoint[] {
  const byDate: Record<string, DailyRecord> = {}
  records.forEach((r) => { if (r.userId === userId) byDate[r.date] = r })
  const points: DailyScorePoint[] = []
  eachDay(startDate, endDate, (dateKey) => {
    const rec = byDate[dateKey]
    const d = new Date(dateKey)
    points.push({ date: dateKey, label: `${d.getMonth() + 1}/${d.getDate()}`, score: rec ? computeScore(rec) : 0 })
  })
  return points
}

export function computeTaskBreakdown(records: DailyRecord[], userId: string, startDate: string, endDate: string): TaskBreakdownItem[] {
  const byDate: Record<string, DailyRecord> = {}
  records.forEach((r) => { if (r.userId === userId) byDate[r.date] = r })
  const stat: Record<string, { completed: number; possible: number }> = {}
  const meta: Record<string, { name: string; icon?: string }> = {}
  eachDay(startDate, endDate, (dateKey) => {
    const activeTasks = getActiveTasks(userId, dateKey)
    const rec = byDate[dateKey]
    const completedIds = new Set(rec ? rec.completedTaskIds : [])
    activeTasks.forEach((task) => {
      if (!stat[task.id]) stat[task.id] = { completed: 0, possible: 0 }
      if (!meta[task.id]) meta[task.id] = { name: task.name, icon: task.icon }
      stat[task.id].possible += 1
      if (completedIds.has(task.id)) stat[task.id].completed += 1
    })
  })
  return Object.keys(stat).map((id) => {
    const { completed, possible } = stat[id]
    return { id, name: meta[id].name, icon: meta[id].icon, completed, possible, rate: possible > 0 ? completed / possible : 0 }
  }).sort((a, b) => b.rate - a.rate)
}
```

删除旧的 `getStats` / `getDailyScores` / `getTaskBreakdown`（读 storage 版本）。

- [ ] **Step 2: 加异步记录读写**

```ts
export function fetchRecords(userId: string, start: string, end: string): Promise<DailyRecord[]> {
  return callDb<DailyRecord[]>('getRecords', { userId, start, end })
}

export async function fetchDailyRecord(userId: string, date: string): Promise<DailyRecord> {
  const list = await fetchRecords(userId, date, date)
  if (list.length) return list[0]
  return { userId, date, completedTaskIds: [], mealStatus: {} }
}

export function saveDailyRecord(record: DailyRecord): Promise<void> {
  return callDb<{ updated: boolean }>('saveRecord', { record }).then(() => undefined)
}

export async function toggleTaskCompletion(userId: string, date: string, taskId: string): Promise<DailyRecord> {
  const record = await fetchDailyRecord(userId, date)
  const index = record.completedTaskIds.indexOf(taskId)
  if (index >= 0) record.completedTaskIds.splice(index, 1)
  else record.completedTaskIds.push(taskId)
  await saveDailyRecord(record)
  return record
}

export function fetchWeeklyMenu(userId: string, weekStart: string): Promise<WeeklyMenu | null> {
  return callDb<WeeklyMenu | null>('getMenu', { userId, weekStart })
}

export function saveWeeklyMenu(menu: WeeklyMenu): Promise<void> {
  return callDb<{ updated: boolean }>('saveMenu', { menu }).then(() => undefined)
}
```

删除旧的同步 `getDailyRecord` / `getWeeklyMenu` / `saveWeeklyMenu` / 旧 `saveDailyRecord` / 旧 `toggleTaskCompletion`。保留 `computeScore`。

- [ ] **Step 3: 编译检查**

Run: `npx tsc --noEmit 2>&1 | grep "utils/data.ts" || echo "data.ts OK"`
Expected: `data.ts OK`（页面引用旧函数的报错在 Phase 4 逐页修复；此步只保证 data.ts 自身干净）

- [ ] **Step 4: Commit**

```bash
git add miniprogram/utils/data.ts
git commit -m "refactor(data): make records/menus async, stats pure over records[]"
```

---

## Phase 3 — 家庭入口

### Task 9: 家庭 Gate 页 + app.onLaunch 路由

**Files:**
- Create: `miniprogram/pages/family/family.ts`
- Create: `miniprogram/pages/family/family.wxml`
- Create: `miniprogram/pages/family/family.wxss`
- Create: `miniprogram/pages/family/family.json`
- Modify: `miniprogram/app.json`
- Modify: `miniprogram/app.ts`

**Interfaces:**
- Consumes: `callDb`, `loadFamily`, `loadConfig`, `setFamilyState`
- Produces: 未加入家庭时展示创建/加入 UI；成功后 `loadConfig` 并 `wx.reLaunch` 到首页

- [ ] **Step 1: 注册页面**

在 `miniprogram/app.json` 的 `pages` 数组**首位**加入 `"pages/family/family"`（作为可能的启动页）。

- [ ] **Step 2: family.json**

```json
{ "usingComponents": { "navigation-bar": "/components/navigation-bar/navigation-bar" } }
```

- [ ] **Step 3: family.wxml**

```html
<navigation-bar title="家庭" color="black" background="#FFF"></navigation-bar>
<view class="page-body">
  <view class="section">
    <view class="section-title">创建家庭</view>
    <view class="hint">创建后获得邀请码，家人输入即可共享同一份积分数据。</view>
    <button class="btn primary" bindtap="onCreate" loading="{{creating}}">创建新家庭</button>
    <block wx:if="{{inviteCode}}">
      <view class="code-box">邀请码：<text class="code">{{inviteCode}}</text></view>
      <button class="btn" bindtap="onCopy">复制邀请码</button>
      <button class="btn primary" bindtap="onEnter">进入</button>
    </block>
  </view>
  <view class="section">
    <view class="section-title">加入家庭</view>
    <input class="code-input" placeholder="输入 6 位邀请码" maxlength="6" value="{{codeInput}}" bindinput="onInput" />
    <button class="btn primary" bindtap="onJoin" loading="{{joining}}">加入</button>
  </view>
</view>
```

- [ ] **Step 4: family.wxss**

```css
.page-body { background: linear-gradient(180deg,#fff3e0,#ffe9f0 40%,#f5f5f7); min-height: 100vh; padding: 16px; box-sizing: border-box; }
.section { background:#fff; border-radius:20px; padding:20px; margin-bottom:18px; box-shadow:0 4px 14px rgba(0,0,0,.05); }
.section-title { font-size:17px; font-weight:800; color:#444; margin-bottom:10px; }
.hint { color:#999; font-size:13px; margin-bottom:14px; }
.btn { margin-top:12px; border-radius:999px; }
.btn.primary { background:#ff6a88; color:#fff; }
.code-box { margin-top:14px; font-size:15px; color:#333; }
.code { font-weight:800; color:#ff3d6e; letter-spacing:2px; }
.code-input { margin-top:8px; border:1px solid #eee; border-radius:12px; padding:10px 14px; text-transform:uppercase; }
```

- [ ] **Step 5: family.ts**

```ts
import { callDb } from '../../utils/cloud'
import { setFamilyState, loadConfig } from '../../utils/data'

Page({
  data: { creating: false, joining: false, inviteCode: '', codeInput: '' },

  async onCreate() {
    if (this.data.creating) return
    this.setData({ creating: true })
    try {
      const res = await callDb<{ familyId: string; inviteCode: string; role: 'admin' }>('createFamily')
      setFamilyState({ familyId: res.familyId, role: res.role })
      this.setData({ inviteCode: res.inviteCode })
    } catch (e) {
      wx.showToast({ title: (e as Error).message, icon: 'none' })
    } finally {
      this.setData({ creating: false })
    }
  },

  onInput(e: WechatMiniprogram.Input) { this.setData({ codeInput: e.detail.value.toUpperCase() }) },

  onCopy() {
    wx.setClipboardData({ data: this.data.inviteCode })
  },

  async onJoin() {
    if (this.data.joining) return
    this.setData({ joining: true })
    try {
      const res = await callDb<{ familyId: string; role: 'user' }>('joinFamily', { inviteCode: this.data.codeInput })
      setFamilyState({ familyId: res.familyId, role: res.role })
      await this.enter()
    } catch (e) {
      wx.showToast({ title: (e as Error).message, icon: 'none' })
    } finally {
      this.setData({ joining: false })
    }
  },

  async onEnter() { await this.enter() },

  async enter() {
    await loadConfig()
    wx.reLaunch({ url: '/pages/index/index' })
  },
})
```

- [ ] **Step 6: app.ts onLaunch 路由**

把 `app.ts` 的 `onLaunch` 改为：先 `wx.cloud.init`，再异步解析家庭：

```ts
import { loadFamily, loadConfig, setFamilyState, initStorage } from './utils/data'

App<IAppOption>({
  globalData: {},
  onLaunch() {
    initStorage()
    if (wx.cloud) wx.cloud.init({ env: CLOUD_ENV, traceUser: true })
    this.bootstrap()
  },
  async bootstrap() {
    try {
      const family = await loadFamily()
      if (!family) { wx.reLaunch({ url: '/pages/family/family' }); return }
      setFamilyState(family)
      await loadConfig()
    } catch (e) {
      wx.reLaunch({ url: '/pages/family/family' })
    }
  },
})
```

> 注意：首页可能在 config 加载完成前先渲染。首页 `onShow` 需容忍空数据并在 config ready 后重渲染（Task 10 处理，用全局事件或轮询 `getFamilyId()`）。

- [ ] **Step 7: 手动验证**

清除小程序缓存 → 重新编译。首次进入应跳到家庭页 → 点「创建新家庭」显示邀请码 → 「进入」到首页。杀掉重进应直达首页（已有家庭）。

- [ ] **Step 8: Commit**

```bash
git add miniprogram/pages/family/ miniprogram/app.json miniprogram/app.ts
git commit -m "feat: add family gate page and onLaunch routing"
```

---

## Phase 4 — 页面接入异步 + 角色

> 每个页面任务的通用改法：涉及 `getDailyRecord/getStats/getWeeklyMenu/toggleTaskCompletion` 的调用改为 `await fetch*/compute*`，`onShow` 改 `async` 并加载态。下面给出各页的具体调用点。

### Task 10: index + tasks 页接入异步

**Files:**
- Modify: `miniprogram/pages/index/index.ts`
- Modify: `miniprogram/pages/tasks/tasks.ts`

**Interfaces:**
- Consumes: `getActiveTasks`, `fetchDailyRecord`, `toggleTaskCompletion`, `getFamilyId`

- [ ] **Step 1: 读现状**

Run: `sed -n '1,200p' miniprogram/pages/index/index.ts miniprogram/pages/tasks/tasks.ts`（用 Read 工具读取，识别所有 data 调用点）

- [ ] **Step 2: index.ts 改异步**

将 `onShow` 改为 `async`；把同步 `getDailyRecord(userId,date)` 换成 `await fetchDailyRecord(userId,date)`；勾选处 `toggleTaskCompletion(...)` 改 `await`。若 `getFamilyId()` 为空（config 未就绪）先 `return`，由 app bootstrap 完成后页面 `onShow` 再次触发。加 `wx.showLoading/hideLoading` 包裹拉取。

- [ ] **Step 3: tasks.ts 同样处理**

同上，针对 tasks 页的记录读写调用点。

- [ ] **Step 4: 编译检查**

Run: `npx tsc --noEmit 2>&1 | grep -E "index.ts|tasks.ts" || echo "OK"`
Expected: `OK`

- [ ] **Step 5: 手动验证**

真机/工具：首页与打卡页能加载当天记录、勾选后再进有保留（已落云端）。

- [ ] **Step 6: Commit**

```bash
git add miniprogram/pages/index/index.ts miniprogram/pages/tasks/tasks.ts
git commit -m "feat: async records in index and tasks pages"
```

---

### Task 11: statistics + history 页接入异步

**Files:**
- Modify: `miniprogram/pages/statistics/statistics.ts`
- Modify: `miniprogram/pages/history/history.ts`

**Interfaces:**
- Consumes: `fetchRecords`, `computeStats`, `computeDailyScores`, `computeTaskBreakdown`, `fetchDailyRecord`, `toggleTaskCompletion`

- [ ] **Step 1: statistics.ts 改异步**

`loadAll` 改 `async`：先 `await fetchRecords(userId, month30.start, todayKey)` 取一份覆盖近 30 天的 records，再用 `computeStats` / `computeDailyScores` / `computeTaskBreakdown` 基于这份数组计算（明细切换 7/30 天时对同一数组切片计算，无需再请求）。`loadBreakdown` 改为纯计算，不再调用云。加载态用 `wx.showLoading`。

```ts
async loadAll() {
  const userId = getCurrentUserId()
  if (!getFamilyId()) return
  const today = new Date()
  const todayKey = formatDate(today)
  const month30 = rangeOf(today, 30)
  wx.showLoading({ title: '加载中' })
  try {
    const records = await fetchRecords(userId, month30.start, todayKey)
    this.records = records
    const week7 = rangeOf(today, 7)
    const weekPoints = computeDailyScores(records, userId, week7.start, week7.end)
    const monthPoints = computeDailyScores(records, userId, month30.start, month30.end)
    this.setData({
      stats: computeStats(records, userId, todayKey),
      week: toBars(weekPoints), weekHasData: weekPoints.some((p) => p.score > 0),
      month: toBars(monthPoints), monthHasData: monthPoints.some((p) => p.score > 0),
    })
    this.loadBreakdown()
  } finally { wx.hideLoading() }
}
loadBreakdown() {
  const userId = getCurrentUserId()
  const { start, end } = rangeOf(new Date(), this.data.period)
  this.setData({ breakdown: toRows(computeTaskBreakdown(this.records, userId, start, end)) })
}
```

（`this.records` 声明为页面实例字段；`onPeriodChange` 里只调用 `loadBreakdown`。）

- [ ] **Step 2: history.ts 改异步**

`onDateChange`/`prevDay`/`nextDay` 载入某天记录改 `await fetchDailyRecord`；`toggleTask` 改 `await toggleTaskCompletion` 后重渲染。

- [ ] **Step 3: 编译检查**

Run: `npx tsc --noEmit 2>&1 | grep -E "statistics.ts|history.ts" || echo "OK"`
Expected: `OK`

- [ ] **Step 4: 手动验证**

统计页趋势/明细正确；历史页翻日期能读云端记录，改动能保存。

- [ ] **Step 5: Commit**

```bash
git add miniprogram/pages/statistics/statistics.ts miniprogram/pages/history/history.ts
git commit -m "feat: async records in statistics and history pages"
```

---

### Task 12: recipe + logs 页接入异步

**Files:**
- Modify: `miniprogram/pages/recipe/recipe.ts`
- Modify: `miniprogram/pages/logs/logs.ts`

**Interfaces:**
- Consumes: `fetchWeeklyMenu`, `saveWeeklyMenu`, `fetchRecords`（logs 若展示记录）

- [ ] **Step 1: recipe.ts 改异步**

食谱读写：`getWeeklyMenu` → `await fetchWeeklyMenu`；保存 `saveWeeklyMenu(menu)` → `await saveWeeklyMenu(menu)`。OCR 流程不变（已是云函数）。加载态包裹。

- [ ] **Step 2: logs.ts 改异步**

若 logs 页展示打卡历史，改用 `await fetchRecords`；纯本地日志（`wx.getStorageSync('logs')`）保持不变。

- [ ] **Step 3: 编译检查**

Run: `npx tsc --noEmit 2>&1 | grep -E "recipe.ts|logs.ts" || echo "OK"`
Expected: `OK`

- [ ] **Step 4: 手动验证**

食谱录入/识别后保存，重进能读回；logs 展示正常。

- [ ] **Step 5: Commit**

```bash
git add miniprogram/pages/recipe/recipe.ts miniprogram/pages/logs/logs.ts
git commit -m "feat: async menu/records in recipe and logs pages"
```

---

### Task 13: users 页 — 角色改为成员身份，去掉手动切换

**Files:**
- Modify: `miniprogram/pages/users/users.ts`
- Modify: `miniprogram/pages/users/users.wxml`
- Modify: `miniprogram/pages/users/users.wxss`

**Interfaces:**
- Consumes: `getRole`, `getFamilyId`, `getUsers`, `addUser`, `updateUser`, `deleteUser`

- [ ] **Step 1: 移除角色切换 UI**

删 `users.wxml` 中身份切换的 `radio-group`（原修改点 2 加的）及其说明文案。改为只读展示当前身份：`<view class="role-badge">{{roleLabel}}</view>`（admin→「管理员」，user→「普通用户」）。删除 `users.wxss` 中对应 radio 样式（可保留 badge 样式）。

- [ ] **Step 2: users.ts 改造**

删除 `setCurrentRole` 调用与切换 handler。`onShow` 里 `this.setData({ role: getRole(), roleLabel: getRole()==='admin'?'管理员':'普通用户', users: getUsers() })`。新增家庭邀请码展示入口可选（若要展示，调用 `getFamilyId` 仅显示 familyId 或跳家庭页）。admin 判断处统一用 `getRole()`。

- [ ] **Step 3: 编译检查**

Run: `npx tsc --noEmit 2>&1 | grep "users.ts" || echo "OK"`
Expected: `OK`

- [ ] **Step 4: 手动验证**

创建者账号显示「管理员」且可管理项目；加入者账号显示「普通用户」且项目管理入口受限（沿用现有 role 判断）。无手动切换入口。

- [ ] **Step 5: Commit**

```bash
git add miniprogram/pages/users/
git commit -m "feat: bind role to membership, remove manual role switch"
```

---

## Phase 5 — 本地数据迁移

### Task 14: 创建家庭时迁移本地历史数据

**Files:**
- Modify: `miniprogram/pages/family/family.ts`
- Modify: `miniprogram/utils/data.ts`

**Interfaces:**
- Consumes: `callDb`, 本地 `wx.getStorageSync`
- Produces: `migrateLocalToCloud(): Promise<void>` — 读旧本地 keys 推云端（config + records + menus）

- [ ] **Step 1: 在 data.ts 加迁移函数**

```ts
// 升级用户首次创建家庭时，把旧本地数据一次性推到云端
export async function migrateLocalToCloud(): Promise<void> {
  const users = wx.getStorageSync('app_users')
  const customTasks = wx.getStorageSync('app_custom_tasks') || {}
  const bonusTasks = wx.getStorageSync('app_bonus_tasks') || {}
  const disabledFixedTasks = wx.getStorageSync('app_disabled_fixed_tasks') || {}
  const holidayRules = wx.getStorageSync('app_holiday_rules') || []
  const reminder = wx.getStorageSync('app_reminder') || DEFAULT_REMINDER
  if (users && users.length) {
    await callDb('saveConfig', { patch: { users, customTasks, bonusTasks, disabledFixedTasks, holidayRules, reminder } })
  }
  const records: Record<string, DailyRecord> = wx.getStorageSync('app_daily_records') || {}
  for (const key of Object.keys(records)) {
    await callDb('saveRecord', { record: records[key] })
  }
  const menus: Record<string, WeeklyMenu> = wx.getStorageSync('app_weekly_menus') || {}
  for (const key of Object.keys(menus)) {
    await callDb('saveMenu', { menu: menus[key] })
  }
  // 迁移完成后刷新内存 config
  await loadConfig()
}
```

- [ ] **Step 2: family.ts 创建成功后调用迁移**

在 `onCreate` 成功、拿到 familyId 之后、显示邀请码之前：

```ts
      setFamilyState({ familyId: res.familyId, role: res.role })
      wx.showLoading({ title: '迁移数据中' })
      try { await migrateLocalToCloud() } catch (e) { console.error('migrate failed', e) }
      wx.hideLoading()
      this.setData({ inviteCode: res.inviteCode })
```

（import 补充 `migrateLocalToCloud`。）

- [ ] **Step 3: 手动验证**

用一个有本地历史数据的环境：清掉家庭状态（删 members 里该 openid，或用新数据库）→ 重进 → 创建家庭 → 迁移后进首页，历史记录/项目配置应出现在云端并展示。

- [ ] **Step 4: Commit**

```bash
git add miniprogram/pages/family/family.ts miniprogram/utils/data.ts
git commit -m "feat: migrate local data to cloud on family creation"
```

---

## Phase 6 — 联调验证

### Task 15: 双微信号共享 + 跨设备一致性验证

**Files:**
- 无代码；验证结果记入 `docs/superpowers/plans/verification-notes.md`

- [ ] **Step 1: 账号 A 创建家庭**

微信号 A 登录 → 创建家庭 → 记录邀请码 → 录入几个小朋友、打卡若干天、录一周食谱。

- [ ] **Step 2: 账号 B 加入**

微信号 B（另一台设备或另一微信）→ 家庭页输入邀请码加入 → 应看到 A 录入的全部小朋友、打卡、食谱、统计。

- [ ] **Step 3: 双向编辑一致性**

B 勾选/新增打卡 → A 重新进入对应页（触发 onShow 拉取）应看到 B 的改动；反之亦然。

- [ ] **Step 4: 角色校验**

A（admin）可管理项目；B（user）项目管理入口受限，仅能勾选完成/增删自定义项目。B 调 `saveConfig` 写 admin-only 字段应被云函数忽略（可在控制台查数据未变）。

- [ ] **Step 5: 跨设备一致**

A 在设备 1 打卡 → 设备 2 用 A 登录进入 → 看到同一份数据。

- [ ] **Step 6: 记录并提交**

新建 `docs/superpowers/plans/verification-notes.md` 记录以上结果与发现的问题。

```bash
git add docs/superpowers/plans/verification-notes.md
git commit -m "docs: record cloud sharing verification results"
```

---

## Self-Review

**Spec coverage:**
- §2 数据模型 → Task 1（集合/权限/索引）+ Task 3–5（读写实现）✅
- §3 邀请码 → Task 2（生成/校验）+ Task 3（查重）✅
- §4 角色/权限 → Task 4（saveConfig 字段守卫）+ Task 13（UI 绑定成员身份、去手动切换）✅
- §5 云函数 db → Task 3–5 ✅
- §6 客户端异步化 → Task 6–8 + Task 10–12 ✅
- §7 家庭 Gate → Task 9 ✅
- §8 本地迁移 → Task 14 ✅
- §9 一致性 → Task 15 验证 ✅

**Placeholder scan:** 页面迁移任务（10–12）依赖读现状后按点替换，未逐行贴出各页完整代码——因各页当前实现需先 Read 才能给精确 diff；已给出明确的调用点清单与 statistics 的完整示例作为范式。其余步骤均含具体代码/命令。

**Type consistency:** `callDb<T>` 返回 `data`；`loadFamily`→`FamilyState`；统计函数统一 `compute*` 命名并接收 `DailyRecord[]`；`fetchRecords/fetchDailyRecord/saveDailyRecord/toggleTaskCompletion` 签名在 Task 8 定义、Task 10–12 消费，一致。

**已知取舍：** records `getRecords` limit 400（约覆盖一年），足够本场景；超出需分页，非目标。
