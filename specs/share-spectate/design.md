# 设计文档：分享卡片三模式（加入家庭 / 新建家庭 / 围观家庭）

## 1. 架构概览

本次改动横跨 **云函数数据层 + 客户端状态层 + 2 个新页面/组件 + 多个既有页面只读门控**。核心是把「单一家庭 + 成员身份」扩展为「一个本家庭（成员）+ 零到多个围观家庭」的多家庭模型，并让所有家庭数据读写都经过统一的访问裁决。

```
           好友打开分享卡片(inviteCode)
                     │
                     ▼
            pages/landing（新落地页）
        ┌───────────┼────────────┐
   加入家庭      新建家庭      围观家庭
   (复用现有       (复用          (新 spectateFamily)
    requestJoin    createFamily)
    审核流)                          │
        │                           ▼
        │                   spectators 集合 + 只读关系
        │                           │
        └──────────┬────────────────┘
                   ▼
        getMyFamily → { home, spectating[], activeFamilyId }
                   │
                   ▼
      客户端 familyState(active) + 切换器
                   │
        ┌──────────┼───────────────┐
   首页看板      统计/历史/食谱    成员页(管理员见围观者)
   (spectator→只读)  (spectator→只读)   (admin→可移除围观者)
```

### 关键设计原则
- **个人打卡完全独立**：`checkinProjects/checkinRecords/checkinCategories` 仍按 `OPENID` 存储，与家庭无关；围观/切换家庭不影响它（沿用 `personal-checkin` 规格 R17）。
- **读写裁决集中化**：新增 `resolveFamilyAccess(openid, familyId)`，所有家庭数据云函数统一调用；成员=读写，围观=只读，陌生人=拒绝。即便前端被绕过也安全。
- **视图目标显式化**：原本隐式用 `member.familyId` 作为目标家庭，改为由客户端传入 `event.familyId`（当前查看家庭），服务端按 `familyId` 裁决。
- **配置按家庭缓存**：`configCache` 由单份改为按 `familyId` 缓存 / 切换时重载，支持多家庭间切换。

## 2. 数据模型

### 2.1 新增集合 `spectators`（游客关系）
| 字段 | 类型 | 说明 |
|------|------|------|
| `_id` | string (auto) | 自动 id |
| `openid` | string | 围观者微信 openid |
| `familyId` | string | 被围观家庭 id |
| `since` | serverDate | 开始围观时间 |

- 索引：`{ openid }`（查我的围观列表）、`{ familyId }`（管理员查本家庭围观者）、`{ openid, familyId }`（去重/移除）。
- 去重：写入前先查 `{ openid, familyId }` 是否已存在，存在则直接返回（幂等）。
- 不存昵称：展示用微信侧 `OPENID` 兜底（见 §4.1 管理员列表）。

### 2.2 `families` 文档新增 `name` 字段
现有 `families` 文档仅 `{ inviteCode, ownerOpenid, createdAt }`，无名称，导致切换器/「围观中」横幅无文案。新增 `name`：
- `createFamily` 时写入：`name = (nickname || '我的家庭') + '的家庭'` 或直接使用昵称，建议 `name` 由创建者昵称衍生，默认 `'我的家庭'`。
- 管理员可在设置页修改（新增 `saveFamilyName` 或并入 `saveConfig` 顶层字段）。本期至少写入，编辑可后续迭代。

### 2.3 `getMyFamily` 响应改为多家庭结构
```ts
// 云函数返回
{
  home: { familyId, role: 'admin'|'user', inviteCode, name } | null,
  spectating: Array<{ familyId, familyName, inviteCode, since }>,
  // activeFamilyId 不强制服务端算，客户端按本地上次选择/默认规则决定
}
```
- `spectating[].inviteCode` 一并带出，便于围观者对本家庭发起「申请加入」（R14）。
- `familyName` 来自 `families` 文档的 `name`。

### 2.4 客户端 `familyState` 重构（`utils/data.ts`）
原单对象 `{ familyId, role, inviteCode }` 改为：
```ts
interface SpectatedFamily { familyId: string; familyName: string; inviteCode: string; since: any }
interface ActiveContext {
  familyId: string
  role: 'admin' | 'user' | 'spectator'
  isSpectator: boolean
  inviteCode: string
  familyName: string
}
let active: ActiveContext | null = null          // 当前查看家庭
let home: { familyId: string; role: 'admin' | 'user'; inviteCode: string } | null = null
let spectating: SpectatedFamily[] = []
```
- 新增本地持久化键 `app_active_family`（上次查看的 familyId），bootstrap 用它决定默认 active。
- 默认 active 规则：本地记录 → `home.familyId` → `spectating[0].familyId`。

## 3. 云函数改动（`cloudfunctions/db/index.js`）

### 3.1 统一访问裁决 `resolveFamilyAccess(openid, familyId)`
```js
async function resolveFamilyAccess(openid, familyId) {
  const member = await getMember(openid)
  if (member && member.familyId === familyId) {
    return { kind: 'member', role: member.role, member }
  }
  const spec = await db.collection('spectators')
    .where({ openid, familyId }).limit(1).get()
  if (spec && spec.data && spec.data.length) {
    return { kind: 'spectator' }
  }
  return null
}
```
- **读动作**：要求 `access !== null`（member 或 spectator 均可读）。
- **写动作**（saveConfig/saveRecord/saveMenu/redeem/revokeRedemption/updateMyNickname 等家庭数据写）：要求 `access && access.kind === 'member'`。
- **家庭管理动作**（removeMember/transferAdmin/approveJoin/rejectJoin/getPendingMembers）：始终基于 `home = getMember(openid)`（本家庭），要求 `home && home.role === 'admin'`，目标家庭固定 `home.familyId`，**不**用视图 target。围观者对这些动作无入口。

### 3.2 视图目标 `event.familyId` 透传
原 `getConfig(member.familyId)`、`getRecords(member.familyId, ...)`、`getMenu`、`getWallet`、`getMembers` 等改为接收 `event.familyId` 作为目标：
- 读动作签名：`action(event)` → `const access = await resolveFamilyAccess(OPENID, event.familyId); if (!access) return fail('无权访问该家庭')`��
- `getMembers`：spectator 也可读成员列表（只读展示），故放行 spectator。
- `getConfig`：spectator 可读（含 rewards 配置，UI 只读展示），放行 spectator。
- `getRecords/getMenu/getWallet/getRedemptions`：放行 spectator（只读）。
- 写动作：`saveConfig/saveRecord/saveMenu/redeem/revokeRedemption` → `if (access.kind !== 'member') return fail('仅家庭成员可操作')`，且 redeem 仍需 `access.role === 'admin'`。

> 向后兼容：若 `event.familyId` 缺省，回退到 `home.familyId`（避免旧调用点断裂）。

### 3.3 `getMyFamily` 改写
```js
if (action === 'getMyFamily') {
  const member = await getMember(OPENID)
  const home = member
    ? { familyId: member.familyId, role: member.role, inviteCode: (await familyDoc(member.familyId)).inviteCode, name: (await familyDoc(member.familyId)).name }
    : null
  const specs = await db.collection('spectators').where({ openid: OPENID }).get()
  const spectating = []
  for (const s of specs.data) {
    const fam = await db.collection('families').doc(s.familyId).get().catch(()=>null)
    if (fam && fam.data) spectating.push({ familyId: s.familyId, familyName: fam.data.name || '家庭', inviteCode: fam.data.inviteCode || '', since: s.since })
  }
  return ok({ home, spectating })
}
```

### 3.4 新增动作

**`spectateFamily(inviteCode)`**
- `isValidCode` 校验；查 `families` 得 `familyId`，无 → `fail('邀请码无效')`。
- 若 `getMember(OPENID).familyId === familyId` → `fail('你已是该家庭成员')`（无需围观）。
- 查 `{ openid, familyId }` 已存在 → 直接 `ok({ familyId, familyName })`（幂等）。
- 否则 `spectators.add({ openid, familyId, since: serverDate })` → `ok({ familyId, familyName })`。

**`getSpectators(member)`（仅 admin，基于本家庭）**
- `if (!member || member.role !== 'admin') return fail(...)`。
- `spectators.where({ familyId: member.familyId })` → 映射 `[{ openid, since }]`。

**`removeSpectator(member, targetOpenid)`（仅 admin）**
- 校验 admin；`spectators.where({ openid: targetOpenid, familyId: member.familyId }).remove()` → `ok`。

**`stopSpectating(openid, familyId)`（围观者本人）**
- `access = resolveFamilyAccess(openid, familyId)`；`if (access.kind !== 'spectator') return fail('你并非该家庭围观者')`。
- `spectators.where({ openid, familyId }).remove()` → `ok`。

**`resolveInviteCode(inviteCode)`**（落地页用）
- 校验+查 `families` → 返回 `{ familyId, familyName }`；无效 → `fail`。

### 3.5 既有动作修正
- **`requestJoin`**：将 `if (existing) return fail('已加入该家庭')` 改为 `if (existing && existing.familyId === familyId) return fail('已加入该家庭')`。允许「本家庭成员 A 围观 B 后申请加入 B」这类场景（R14）。
- **`approveJoin`**：通过后除写 `members`、删 `joinRequests` 外，额外 `spectators.where({ openid: targetOpenid, familyId: member.familyId }).remove()`，清理其对该家庭的围观记录（R14）。注意：若申请人原本 `home` 是另一家庭，`.set` 会切换其本家庭到新家庭（成员一对一），符合「加入即切换本家庭」语义，需在 UI 文案告知。
- **`createFamily`**：行为基本不变（`.set` 覆盖成员文档=切换本家庭）。前端在「已有本家庭时新建」走 `leaveFamily` → `createFamily` 显式切换（R6），避免静默覆盖。

### 3.6 路由注册
在 `exports.main` 的 `if/return` 链中新增：`spectateFamily`、`getSpectators`、`removeSpectator`、`stopSpectating`、`resolveInviteCode`；并将读/写动作的 `member.familyId` 改为 `event.familyId` + `resolveFamilyAccess`。个人打卡分支保持独立不变。

## 4. 前端改动

### 4.1 `utils/data.ts` 状态与封装
- 新增：`setActiveFamily(familyId)`（持久化 `app_active_family` + 重算 `active`）、`getActiveFamilyId()`、`isSpectator()`、`getSpectating()`、`getHomeState()`。
- `getRole()` 语义扩展：active 为 spectator 时返回 `'spectator'`，否则返回 home 的 `role`（`admin`/`user`）。`getRealRole()` 保持返回 home role（供身份预览切换判断）。**所有既有 `getRole()==='admin'` 门控对 spectator 自动失效**（写操作被禁用），无需逐页改判断条件。
- `loadFamily()`：调用 `getMyFamily` → 写 `home`/`spectating` → 计算 `active`（本地上次/默认）→ 返回 active 上下文供 bootstrap。
- `loadConfig(familyId?)`：参数化目标家庭；`configCache` 改为 `Record<familyId, ConfigShape>`（或直接重载当前 active 的缓存）。切换家庭时重新 `loadConfig(activeFamilyId)`。
- 所有家庭数据封装函数补充透传 `familyId: getActiveFamilyId()`：`getRecords/getDailyRecord/saveDailyRecord/getMenu/saveMenu/fetchWalletBalance/fetchRedemptions/redeem/revokeRedemption/fetchMembers/saveConfig/saveConfig 等`；`fetchMembers` 等读函数内部改用 `resolveFamilyAccess` 结果而非 `getMember`。
- 新增封装：`spectateFamily(inviteCode)`、`fetchSpectators()`、`removeSpectator(openid)`、`stopSpectating(familyId)`、`resolveInviteCode(inviteCode)`。

### 4.2 新落地页 `pages/landing`
- 注册到 `app.json` 的 `pages`。
- `onLoad(options)`：`inviteCode = options.inviteCode`。调 `resolveInviteCode` 得 `{ familyId, familyName }`；若失败 toast 并回 family 页。
- 智能预选（R2）：用 `getMyFamily` 结果判断关系：
  - `home && home.familyId === familyId` → `reLaunch('/pages/index/index')`（直接进本家庭）。
  - `getMyJoinRequest().familyId === familyId` → `reLaunch('/pages/join/join?mode=pending')`。
  - `spectating` 含 `familyId` → 设 active=该家庭、`loadConfig` 后 `reLaunch('/pages/index/index')`（进围观视图）。
  - 否则展示三按钮。
- 三按钮：
  - 加入家庭 → `reLaunch('/pages/join/join?mode=request&inviteCode=XXX')`（复用）。
  - 新建家庭 → 若 `home` 存在，弹确认「将退出当前家庭并以管理员身份新建」→ `leaveFamily` → `createFamily`；否则直接 `createFamily`（复用 family 页逻辑 / 直接调云端）。成功后 `reLaunch('/pages/index/index')`。
  - 围观家庭 → `spectateFamily(inviteCode)` 成功 → 设 active、loadConfig → `reLaunch('/pages/index/index')`（只读视图）。

### 4.3 分享卡片 path 调整（`users.onShareAppMessage`）
- 路径改为 `/pages/landing?inviteCode=${code}`（原指向 index）。好友打开即进落地页。

### 4.4 家庭切换器（新组件/弹层）
- 入口：首页 `index`、家庭页 `family`、设置页 `users` 顶部提供「切换家庭」入口（如标题旁下拉）。
- 内容：列出 `home`（若有，标「我的家庭」）与 `spectating`（标「围观中」），当前 active 高亮。
- 选择：`setActiveFamily(id)` → `loadConfig(id)` → `reLaunch('/pages/index/index')`（首页统一渲染 active 家庭；若选到 spectating 则只读）。
- 围观项额外操作：点击「退出围观」→ `stopSpectating(id)`（二次确认）→ 刷新列表；若退出的是 active 且无可回退则回 family 页。

### 4.5 只读门控（各家庭数据页）
当 `isSpectator()` 为真时，统一表现：
- 顶部显示「👁 围观中 · {familyName}」横幅。
- 首页 `index`：隐藏/禁用所有打卡勾选、积分编辑、拖拽、奖励兑换入口；个人打卡入口**保留可用**（openid 独立）。
- `users` 设置页：隐藏成员管理写操作、配置编辑、身份切换、退出家庭；仅展示只读信息与「正在围观」分组（见 4.6）；提供「退出围观」。
- `statistics`/`history`/`recipe`：纯展示，无写入故基本无需改动，仅确保不出现编辑入口。
- `rewards`/`wallet`：展示余额与货架但禁用兑换按钮（角色门控已生效）。

### 4.6 管理员「正在围观」分组（`users` 页）
- `loadUsers` 中若 `getRealRole()==='admin'`（本家庭管理员），调 `fetchSpectators()` 写入 `spectators: [{ openid, timeText }]`。
- WXML 在成员区下方新增「正在围观」分组（`wx:if="{{isAdmin}}"`）：每项显示 openid 兜底标识（如 `游客${openid.slice(-4)}`）+ 开始时间 + 「移除」按钮（`removeSpectator`，二次确认）。非 admin 不展示。
- 被移除者下次 `getMyFamily`/`resolveFamilyAccess` 不再含该家庭，若其正查看该家庭则下次进入回退到 home/其他 spectating（R13）。

### 4.7 升级为正式成员（R14）
- 围观视图（spectator）下，首页或切换器对其提供「申请加入」入口：调 `requestJoin(activeInviteCode, nickname)`（昵称复用本家庭昵称或弹填）→ 成功后 `reLaunch('/pages/join/join?mode=pending')`（复用等待审核页）。审批通过后 `approveJoin` 清理 spectators 记录并使其成为成员（本家庭切换到该家庭）。

### 4.8 `app.ts` bootstrap 调整
- `loadFamily()` 返回多家庭上下文后：
  - 无 `home` 且无 `spectating` → `reLaunch('/pages/family/family')`（同原行为）。
  - 有 `home` 或 `spectating` → 设 active、`loadConfig(activeFamilyId)`、`markReady()` → `reLaunch('/pages/index/index')`（index 据 active 渲染，spectator 自动只读）。
  - 待审核分支保留：无 home 且 `getMyJoinRequest` 存在 → `reLaunch('/pages/join/join?mode=pending')`。

## 5. 技术选型与权衡

- **`members` 保持一对一（一个本家庭）**：简化权限与数据归属；「加入新家庭」即切换本家庭，符合多数用户心智。围观用独立 `spectators` 集合，天然支持一对多。
- **视图目标用 `event.familyId` 显式传**：比隐式 `member.familyId` 更清晰，且天然支持 spectator 读取非本家庭数据；旧调用点用缺省回退保兼容。
- **`resolveFamilyAccess` 集中裁决**：避免在每个动作里散落 `getMember` + `if`，降低遗漏导致越权的概率。
- **配置按家庭重载而非长期多份缓存**：配置体积可控，切换时一次 `getConfig` 成本可接受；实现比长期多份缓存更简单、不易 stale。
- **`getRole()` 返回 `'spectator'`**：让既有 `getRole()==='admin'` 写门控对围观者自动失效，改动面最小、最不易漏。

## 6. 安全

- 所有家庭数据读：经 `resolveFamilyAccess` 校验 openid 与目标 familyId 的成员/围观关系；非关系者返回 `fail`。
- 所有家庭数据写：要求 `access.kind === 'member'`，spectator 即便伪造请求也被拒；redeem/管理类额外校验 `role`。
- `spectators` 集合不开放端权限，仅经云函数 admin SDK 操作。
- `getSpectators`/`removeSpectator` 仅 admin（本家庭）可调，目标限定 `member.familyId`，杜绝越权移除他人家庭围观者。
- 分享码（`inviteCode`）即「围观准入凭证」：仅持有效分享码者可建立围观关系，避免任意家庭被陌生人围观。
- 不向围观者暴露成员微信实名，仅昵称（与成员彼此可见范围一致）。

## 7. 测试策略

### 云函数
- `resolveFamilyAccess`：成员→member；围观者→spectator；陌生人→null。
- 读：`getConfig/getRecords/getMembers` 对 spectator 返回数据；对陌生人 `fail`。
- 写：`saveRecord/saveConfig/redeem` 对 spectator 返回 `fail`（伪造请求也拒）。
- `spectateFamily`：无效码 fail；已是成员 fail；重复调用幂等；成功写 `spectators`。
- `getSpectators/removeSpectator`：非 admin fail；admin 列出/移除本家庭围观者；越家族目标 fail。
- `stopSpectating`：非围观者 fail；成功删记录。
- `approveJoin`：通过后 `spectators` 中该 openid 对该家庭的记录被清除。
- `requestJoin`：已是别家成员但申请加入新家庭不误报「已加入」。

### 前端（真机/工具）
- 分享卡片打开 → 落地页三按钮；已是成员/待审核/已围观时正确跳过。
- 围观进入 → 首页只读横幅、写入入口禁用、个人打卡可用。
- 切换器：在 home 与多个 spectating 间切换，数据随之变化、权限正确。
- 管理员设置页见「正在围观」列表，移除后该围观者再访问被拒。
- 围观者「申请加入」→ 审批通过 → 自动转为成员、个人打卡保留、spectators 清除。
- 退出围观 → 列表移除、若 active 则回退。

### 静态
- `tsc --noEmit` 通过。
- `grep` 确认无遗留直接 `member.familyId` 当作视图目标而未经 `resolveFamilyAccess` 的读/写路径。

## 8. 风险与回退

- **改动面广**：读/写云函数与 `data.ts` 大量函数需透传 `familyId`；建议先抽 `resolveFamilyAccess` + 默认回退，分批替换并靠单测守住。
- **配置多家庭缓存**：切换时若 `loadConfig` 失败，页面应有「加载失败」兜底（沿用现有 `loadConfig` retry 逻辑）。
- **成员一对一 vs 围观升级**：围观者加入新家庭会切换本家庭（离开原 home），需在 UI 明确告知，避免误解数据丢失（家庭共享数据不丢，仅其成员身份转移）。
- **回退**：新增云 action 与 `spectators` 集合可独立下线；前端入口（landing/切换器）移除即回退到单家庭；已落库 `spectators` 记录无害。
- **部署**：需重新上传 `db` 云函数；前端重新发布并结合 `UpdateManager` 推送。

## 9. 开放点处理（本期结论）
- 围观者可见奖励/兑换配置（只读），与看板一致 → 无需特殊逻辑，`getConfig` 已返回。
- 被移除的围观者静默失效（不推送），下次进入自动回退 → 实现简单。
- 家庭「禁止被围观」开关本期不做，默认允许 → 后续迭代可加 `families.allowSpectate` 并在 `spectateFamily` 校验。
