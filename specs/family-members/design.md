# 设计：查看与管理家庭成员

## 1. 架构与模块边界

```
小程序端                                 云函数 db/index.js
─────────────                          ───────────────────
family 页 (双态)                        getMembers       → 查 members(where familyId)
users 页 (入口)        callDb(action) → updateMyNickname → 改自己 members.nickname
utils/data.ts (封装)                    removeMember     → 删目标 members 文档(仅管理员)
                                        transferAdmin    → 顺序写 members/families(仅管理员)
```

职责划分：
- **云函数**：唯一权威的身份与权限校验点（OPENID 来自 `cloud.getWXContext()`，前端无法伪造）。
- **utils/data.ts**：仅做请求封装与本地态同步，不含权限逻辑。
- **family 页**：展示 + 触发动作，按 `familyState` 决定双态。
- **users 页**：提供进入成员名单的入口。

## 2. 数据模型

### 2.1 `members` 集合（已有，需加字段）
```ts
{
  _id: string        // 微信 openid（已有）
  familyId: string   // 已有
  role: 'admin' | 'user'  // 已有
  joinedAt: Date     // 已有
  nickname?: string  // 新增：1–20 字，缺失时名单兜底展示
}
```
- 部署注意：为 `members.familyId` 建**单字段索引**，支撑 `getMembers` 的 `where({familyId})` 查询。

### 2.2 `families` 集合（已有，复用 `ownerOpenid`）
- 转让管理员时更新 `ownerOpenid` 为目标成员 openid（保持「家庭归属」语义一致）。

### 2.3 客户端类型（utils/data.ts 新增）
```ts
export interface FamilyMember {
  openid: string
  nickname: string
  role: Role
  joinedAt?: any
  isMe: boolean      // 服务端按 OPENID 标记，前端据此高亮自己、并作为 remove/transfer 的排除项
}
```

## 3. 云函数接口设计（db/index.js）

公共前置：`exports.main` 中按 `OPENID` 取 `member = getMember(OPENID)`；以下动作均先做「未加入家庭」拦截。

### getMembers
- 查询 `members.where({ familyId: member.familyId })`。
- 返回：`list.map(m => ({ openid: m._id, nickname: m.nickname || '', role: m.role, joinedAt: m.joinedAt, isMe: m._id === OPENID }))`。
- 含 `isMe`，前端无需自行持有 openid 即可定位「我」与构造操作目标。

### updateMyNickname({ nickname })
- `nickname = (nickname||'').trim()`；空或 `>20` 字 → `fail('昵称需 1-20 字')`。
- `members.doc(OPENID).update({ data: { nickname } })` → `ok({ nickname })`。

### removeMember({ openid })（仅管理员）
- 非 admin → `fail('仅管理员可操作')`。
- 目标 === 自己 → `fail('不能移除自己，请先转让管理员或退出家庭')`（满足 R5）。
- 取目标 `members.doc(openid)`：不存在或 `familyId` 不一致 → `fail('成员不存在')`。
- `members.doc(openid).remove()` → `ok({ removed: true })`。
- 不碰 `familyConfig` / `records` / `menus` / `redemptions`（数据按家庭维度共享，与成员解耦）。

### transferAdmin({ openid })（仅管理员）
- 非 admin → `fail('仅管理员可操作')`；目标 === 自己 → `fail('不能转让给自己')`。
- 取目标并校验同家庭、且非 admin（已是 admin → `fail('对方已是管理员')`）。
- **顺序写（CloudBase 无跨文档事务）**，采用「最坏情况仍可用」的顺序：
  1. `members.doc(target).update({ role: 'admin' })`
  2. `families.doc(familyId).update({ ownerOpenid: target })`
  3. `members.doc(OPENID).update({ role: 'user' })`
- 若第 3 步失败，最坏出现「两名管理员」，家庭仍可正常运作；前端刷新后即见新管理员。
- 返回 `ok({ transferred: true })`。

## 4. 前端设计

### 4.1 utils/data.ts 新增封装
```ts
export async function fetchMembers(): Promise<FamilyMember[]> {
  return callDb<FamilyMember[]>('getMembers')
}
export function updateMyNickname(nickname: string) {
  return callDb<{ nickname: string }>('updateMyNickname', { nickname })
}
export function removeMember(openid: string) {
  return callDb('removeMember', { openid }).then(() => undefined)
}
export function transferAdmin(openid: string) {
  return callDb('transferAdmin', { openid }).then(() => undefined)
}
```

### 4.2 family 页双态（family.ts / family.wxml）
- `data` 新增：`inFamily`、`members: FamilyMember[]`、`inviteCode`、`editing: boolean`、`nicknameDraft: string`。
- `onLoad`：`const fam = await loadFamily(); if (fam) { setData({ inFamily: true, inviteCode: getInviteCode() }); await this.refresh() }`（未加入则维持现有创建/加入 UI，满足 R9）。
- `refresh()`：`fetchMembers()` → 映射 `displayName`（nickname 去空则用昵称，否则 `'成员' + openid.slice(-4)`）→ `setData({ members })`（满足 R1/R2 兜底）。
- `isAdmin` 由 `getRole() === 'admin'` 派生到 data，控制管理按钮显隐（满足普通成员只查看，R7 前端侧）。
- 操作：
  - `onEditNickname`：切 `editing=true` + 预填 `nicknameDraft` → 行内 input + 保存/取消。
  - `onSaveNickname`：`updateMyNickname` → 成功刷新、退出编辑。
  - `onRemove(e)`：`showModal` 二次确认（带目标名）→ `removeMember(openid)` → 刷新。
  - `onTransfer(e)`：`showModal` 确认 → `transferAdmin(openid)` → 成功后 `setFamilyState({ ...getFamilyState(), role: 'user' })`、`setRoleOverride(null)`、刷新（满足 R6，本地身份即时降级）。
- WXML 用 `wx:if="{{!inFamily}}"` 包住现有创建/加入区块；`wx:else` 渲染成员区块（hero + 成员列表 + 邀请码）。成员行：`displayName` + 角色徽章 + 「我」标签；管理员且非自己：转让/移除按钮；自己：改昵称按钮。

### 4.3 创建/加入时的昵称（可选，改善首屏）
- family.wxml 创建区与加入区各加一个「你的昵称」输入框（placeholder「如：爸爸」），`onCreate/onJoin` 时一并传 `nickname`；为空则存 `''`，后续在成员页补齐（R3）。

### 4.4 users 页入口（users.ts / users.wxml）
- `goFamily()` → `wx.navigateTo({ url: '/pages/family/family' })`。
- users.wxml 在合适分区新增「家庭成员」行（设置页仅在加入家庭后可进，故始终显示），点击跳转（满足 R8）。

### 4.5 导航栈说明
- 现状 family 页经 `reLaunch` 进入（无返回）。新增「已加入」态由 users 页 `navigateTo` 进入，自带返回；`loadFamily()` 在 `onLoad` 重新拉取，确保 `familyState` 就绪。

## 5. 安全与测试策略

- **服务端权威校验**：所有写动作先校验 `member` 存在与 `role`，杜绝前端越权（R6/R7）。
- **越权用例**：非管理员调用 remove/transfer → 返回 fail；未加入调用成员接口 → fail。
- **边界用例**：移除自己被拒；转让给自己被拒；目标不在同家庭被拒。
- **数据完整性**：移除成员后，`familyConfig`、记录、菜单、兑换流水不受影响（可单独校验家庭成员数变化但其他集合不变）。
- **手动验证路径**：创建家庭→填昵称→分享邀请码→另一微信加入（填昵称）→两人在成员页互见→管理员移除/转让→退出再邀请码重加。

## 6. 风险与权衡

- **无跨文档事务**：transferAdmin 用顺序写，已按「最坏可运行」排序；如需更强一致性可后续引入云数据库事务（当前 TCB 单文档原子，跨文档不强一致）。
- **openid 可见性**：成员列表返回同家庭内各成员 openid，仅在家庭内共享，属可接受范围（用于构造操作目标）。
- **索引**：务必为 `members.familyId` 建索引，否则 `where` 查询在数据量增大后会受限/变慢。
