# 设计文档：家庭成员加入需管理员审核通过

## 1. 架构概览

本次改动横跨**云函数数据层 + 前端路由 + 两个页面**，核心是把「即时入会」拆成「提交申请 → 待审核 → 管理员审批 → 入会/拒绝」四步状态机。

```
申请方                                  云端(db 云函数)                          管理员
──────                                 ──────────────                         ──────
提交昵称+邀请码
  requestJoin ───────────────────────▶ 写入 joinRequests(pending)
                                         (不写 members)
  ◀── ok ────────────────────────────
显示「等待审核」页(onShow 轮询状态)
                                         getPendingMembers(admin)
  approveJoin/rejectJoin ◀──────────── 列出待审核 ── 管理员点通过/拒绝
  管理员通过 → 写 members + 删 pending
  管理员拒绝 → 仅删 pending
申请方 onShow 检测到已是 member → 进首页
```

## 2. 数据模型

新增集合 **`joinRequests`**（与 `members` 分离，避免污染正式成员查询）：

| 字段 | 类型 | 说明 |
|------|------|------|
| `_id` | string (openid) | 申请方 openid，作文档 id，保证一人一家庭仅一条待审核 |
| `familyId` | string | 目标家庭 |
| `nickname` | string | 申请方填写的昵称（供管理员辨识） |
| `requestedAt` | serverDate | 申请时间 |
| `status` | 'pending' | 当前状态（预留扩展，如 'rejected' 不需落库） |

> 不存 `rejected` 记录：拒绝即删除文档，申请方回到可重新申请状态（满足 AC5/AC6）。

## 3. 云函数改动（`cloudfunctions/db/index.js`）

### 3.1 `joinFamily` → 拆分为 `requestJoin`（原手动加入路径的语义变更）
- 入参：`(openid, inviteCode, nickname)`。
- 流程：
  1. `isValidCode(inviteCode)` 校验，无效 → `fail('邀请码格式不正确')`（AC9）。
  2. 查 `families` 得 `familyId`；无 → `fail('邀请码无效')`。
  3. `getMember(openid)` 已为成员 → `fail('已加入该家庭')`。
  4. 查 `joinRequests.doc(openid)` 已存在 pending → `fail('已有待审核申请')`（AC8）。
  5. `joinRequests.doc(openid).set({ familyId, nickname, requestedAt, status:'pending' })`。
  6. 返回 `ok({ pending: true })`。

### 3.2 新增 `getMyJoinRequest(openid)`
- 读 `joinRequests.doc(openid)`；存在返回 `{ familyId, nickname, requestedAt, status }`，否则 `null`。
- 供前端（申请方）判断自身状态（AC2/AC6/AC7）。

### 3.3 新增 `getPendingMembers(member)`（仅 admin）
- `member.role !== 'admin'` → `fail('仅管理员可操作')`。
- 查 `joinRequests.where({ familyId: member.familyId, status: 'pending' })` → 映射 `[{ openid, nickname, requestedAt }]`。

### 3.4 新增 `approveJoin(member, targetOpenid)`（仅 admin）
- 校验 admin；查 `joinRequests.doc(targetOpenid)`：
  - 不存在或 `familyId !== member.familyId` → `fail('申请不存在')`。
- 顺序写（沿用现有无事务容错）：
  1. `members.doc(targetOpenid).set({ familyId, role:'user', nickname, joinedAt: serverDate })`。
  2. `joinRequests.doc(targetOpenid).remove()`。
- 返回 `ok({ approved: true })`（AC4）。

### 3.5 新增 `rejectJoin(member, targetOpenid)`（仅 admin）
- 校验 admin；查 pending 同家庭；`joinRequests.doc(targetOpenid).remove()`。
- 返回 `ok({ rejected: true })`（AC5）。

### 3.6 路由注册
在 `index.js` 的 `switch`/if 分发中新增四个 action：`requestJoin`、`getMyJoinRequest`、`getPendingMembers`、`approveJoin`、`rejectJoin`。

## 4. 前端改动

### 4.1 `app.ts` 启动路由（`bootstrap`）
原：`loadFamily()` 为空且带 `_pendingInviteCode` → 直接 `joinFamily` 入会。
新（getMember 无成员时）：
1. `getMyJoinRequest` 有 pending → `wx.reLaunch('/pages/join/join?mode=pending')`。
2. 否则若 `_pendingInviteCode` 存在 → `reLaunch('/pages/join/join?mode=request&inviteCode=XXX')`。
3. 否则 → `reLaunch('/pages/family/family')`（保持原行为）。
> 成为 member 的分支不变（AC7）。`markReady` 仅在成为正式成员后调用；待审核/申请页自行处理就绪。

### 4.2 新增页面 `pages/join`（申请加入 + 等待审核）
- 注册到 `app.json` 的 `pages`。
- `onShow` 以云为唯一真相源：
  - 调 `getMyJoinRequest`：
    - pending → 渲染「等待管理员审核」态（昵称、申请时间、提示文案、可手动「刷新」）。
    - null 且已是 member（极少见，如审批刚完成）→ `reLaunch('/pages/index/index')`（AC7）。
    - null 且非 member：
      - 有 `inviteCode` query（或全局）→ 渲染「申请加入」表单（昵称输入 + 提交）。
      - 无 inviteCode → 提示「请先获取邀请码」并提供去 `pages/family` 的入口。
- 提交：`requestJoin(inviteCode, nickname)` → 成功后切到 pending 态（AC1/AC2）。
- 被拒检测：`getMyJoinRequest` 为 null 且非 member 且曾 pending → 显示「申请未通过，可重新申请」。

### 4.3 `pages/family.onJoin()`（手动加入路径）
- 改调 `requestJoin`（原 `joinFamily`）；成功 `ok.pending` 后不再 `enter()`，改为 `reLaunch('/pages/join/join?mode=pending')`。
- 失败（含「已有待审核」「已加入」）按 `fail` 文案 toast 提示。

### 4.4 `pages/users`（设置页，管理员审核）
- `data` 新增 `pendingMembers: []`。
- `loadUsers` / `refreshMembers` 中，若 `isAdmin` 则 `getPendingMembers` 写入 `pendingMembers`。
- WXML 在「家庭成员」区新增（仅 `wx:if="{{isAdmin}}"`）「待审核」分组：
  - 列表每项：昵称 + 申请时间 + 「通过」「拒绝」按钮（catchtap 调用 `approveJoin`/`rejectJoin`，传 `openid`）。
  - 空态：「暂无待审核申请」。
- 操作后刷新 `pendingMembers` 与 `members`（AC10）。

### 4.5 `utils/data.ts` 封装
新增五个 `callDb` 包装：`requestJoin`、`getMyJoinRequest`、`getPendingMembers`、`approveJoin`、`rejectJoin`，签名与云函数入参对齐。

## 5. 技术选型与权衡

- **独立 `joinRequests` 集合**（而非在 `members` 加状态位）：保持 `members`/`getMembers` 现有查询语义不变，避免误把待审核当正式成员统计；且 `_id=openid` 天然去重。
- **拉取式状态同步**：申请方 `onShow` 轮询 + 管理员打开设置页拉取，零额外授权，契合用户选择；不引入订阅消息。
- **顺序写容错**：审批沿用现有「无跨文档事务」模式（先写 members 再删 pending），最坏情况出现「已入会但待审核残留」，不影响家庭运作；可在后续清理。
- **前端以云为真相源**：`pages/join` 不依赖本地缓存判断状态，避免 stale。

## 6. 安全

- 所有审批动作服务端校验 `role === 'admin'` 且目标属于本家庭；越权返回 `fail`。
- 申请写入仅含 openid/familyId/nickname，无敏感数据泄露。
- `joinRequests` 集合不对外开放端权限（仍走云函数 admin SDK）。

## 7. 测试策略

- **云函数单测/手动**：
  - 无效邀请码 → requestJoin 失败（AC9）。
  - 正常申请 → joinRequests 出现 pending，`members` 不含该人（AC1）。
  - 重复申请 → 失败（AC8）。
  - admin `getPendingMembers` 见申请；非 admin 调用审批 → fail。
  - approve → members 出现、pending 消失（AC4）；reject → 仅 pending 消失（AC5）。
- **前端手动（真机/工具）**：
  - 分享卡片打开 → 填昵称提交 → 见「等待审核」页，首页不可达（AC2）。
  - 再次打开 → 仍「等待审核」（AC6）。
  - 管理员设置页见待审核，通过 → 申请方 onShow 进首页（AC7）；列表刷新（AC10）。
  - 管理员拒绝 → 申请方见「未通过，可重新申请」。
- **静态**：`tsc --noEmit` 通过；`grep` 确认旧的即时入会调用点（`joinFamily` 作为入会动作）已无残留误用。

## 8. 风险与回退

- 风险低：新增集合与云函数分支，不改 `members` 既有读写。
- 回退：移除新增云 action 与前端入口即可；已落库的 `joinRequests` 文档无害。
- 注意：部署需重新上传 `db` 云函数；前端需重新发布，结合已加的 `getUpdateManager` 推送给用户。
