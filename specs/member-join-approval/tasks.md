# 实现计划：家庭成员加入需管理员审核通过

- [ ] 1. 云函数：新增 joinRequests 相关动作
  - 在 `cloudfunctions/db/index.js` 新增集合读写辅助（复用 `db`）。
  - 改造 `joinFamily` → `requestJoin(openid, inviteCode, nickname)`：校验码/成员/重复，写入 `joinRequests`（`_id=openid`, `status:'pending'`），返回 `ok({pending:true})`；覆盖 AC1/AC8/AC9。
  - 新增 `getMyJoinRequest(openid)`：返回当前 openid 的待审核申请或 null。
  - 新增 `getPendingMembers(member)`：仅 admin，按 `familyId` 查 pending 列表。
  - 新增 `approveJoin(member, targetOpenid)`：admin 校验 + 顺序写 members + 删 pending（AC4）。
  - 新增 `rejectJoin(member, targetOpenid)`：admin 校验 + 删 pending（AC5）。
  - 在 action 分发中注册上述五个 action。
  - _Requirement: 1, 4, 5, 8, 9

- [ ] 2. 前端数据层封装（utils/data.ts）
  - 新增 `requestJoin(inviteCode, nickname)`、`getMyJoinRequest()`、`getPendingMembers()`、`approveJoin(openid)`、`rejectJoin(openid)` 五个 `callDb` 包装，签名对齐云函数。
  - _Requirement: 1, 3, 4, 5

- [ ] 3. 启动路由改造（app.ts bootstrap）
  - `getMember` 无成员时：`getMyJoinRequest` 有 pending → `reLaunch('/pages/join/join?mode=pending')`；否则带 `_pendingInviteCode` → `reLaunch('/pages/join/join?mode=request&inviteCode=XXX')`；否则维持 `reLaunch('/pages/family/family')`。
  - `markReady` 仅在成为正式成员后调用（待审核/申请页自行处理）。
  - _Requirement: 2, 6, 7

- [ ] 4. 新增申请/等待页（pages/join）
  - 在 `app.json` 的 `pages` 注册 `pages/join/join`。
  - `onShow` 以云为真相源：`getMyJoinRequest` 判 pending / 已入会(reLaunch 首页) / 无申请(按 inviteCode 渲染申请表单或提示获取邀请码)。
  - 申请表单：昵称输入 + 提交 → `requestJoin` → 切 pending 态（AC1/AC2）。
  - pending 态：展示「等待管理员审核」+ 手动刷新；被拒态：展示「未通过，可重新申请」（AC2/AC6）。
  - _Requirement: 2, 6, 7

- [ ] 5. 手动加入路径改造（pages/family.onJoin）
  - 改调 `requestJoin`（原 `joinFamily`），成功 `pending` 后 `reLaunch('/pages/join/join?mode=pending')`，失败按文案 toast。
  - _Requirement: 1

- [ ] 6. 设置页管理员审核 UI（pages/users）
  - `data` 加 `pendingMembers: []`；`loadUsers`/`refreshMembers` 中 `isAdmin` 时拉取 `getPendingMembers`。
  - WXML 在「家庭成员」区（仅 `wx:if="{{isAdmin}}"`）新增「待审核」分组：列表项含昵称+申请时间+「通过」「拒绝」按钮，空态提示。
  - `approveJoin`/`rejectJoin` 成功后刷新 `pendingMembers` 与成员列表（AC3/AC4/AC5/AC10）。
  - _Requirement: 3, 4, 5, 10

- [ ] 7. 静态检查与验收
  - `tsc --noEmit` 通过；`grep -rn "joinFamily"` 确认旧即时入会调用点已无残留（仅历史注释/变量名可保留）。
  - 按 AC1–AC10 逐项真机/工具手动验收（含分享卡片路径、手动邀请码路径、管理员通过/拒绝、重复申请、无效码、再次打开）。
  - _Requirement: 1–10
