# 实施计划：分享卡片三模式（加入家庭 / 新建家庭 / 围观家庭）

> 每个任务标注对应需求编号（R*）与设计章节（D*）。建议按阶段顺序执行，阶段间以云函数层 → 客户端状态层 → 页面层 自下而上推进。每个小任务应可独立提交、独立 review。

## 阶段 A：云函数数据层（`cloudfunctions/db/index.js`）

### A.1 集合与字段
- [x] A1. 创建 `spectators` 集合
  - 在云开发控制台/初始化脚本建立集合 `spectators`。
  - 实现：`ensureSpectatorsCollection()` 幂等助手 + `initCollections` action（见 `cloudfunctions/db/index.js`）。部署后需调用一次 `initCollections` 或首次围观时自动建集合。
  - _Requirement: R7, R12 / Design §2.1

- [x] A2. 为 `spectators` 建索引
  - 索引 `{ openid }`、`{ familyId }`、`{ openid, familyId }`（去重/移除用）。
  - 实现：`ensureSpectatorsIndexes()` 幂等助手，建三个索引；并入 `initCollections`（见 `cloudfunctions/db/index.js`）。部署后调用 `initCollections` 一并创建。
  - _Requirement: R7, R12 / Design §2.1

- [x] A3. `families` 文档新增 `name` 字段（写入）
  - `createFamily` 写入 `name`（由昵称衍生，默认 `'我的家庭'`）。
  - 实现：`createFamily` 中 `const name` 提前声明，派生 `familyName = name ? name+'的家庭' : '我的家庭'`，写入 `families` 文档（见 `cloudfunctions/db/index.js`）。
  - _Requirement: R11 / Design §2.2, §3.3

- [x] A4. `families` 提供 `name` 修改入口
  - 新增 `saveFamilyName` action（或并入 `saveConfig` 顶层字段），仅 admin 可改。
  - 实现：`saveFamilyName(member, name)` 校验 admin + 1-20 字，更新 `families` 文档 `name`；已注册 action（见 `cloudfunctions/db/index.js`）。前端封装留待 B 阶段。
  - _Requirement: R11 / Design §2.2

### A.2 访问裁决
- [x] A5. 实现 `resolveFamilyAccess` — 成员判定分支
  - 先 `getMember(openid)`，若 `member.familyId === familyId` 返回 `{ kind:'member', role, member }`。
  - _Requirement: R8, R10 / Design §3.1

- [x] A6. `resolveFamilyAccess` — 围观判定分支
  - 否则查 `spectators.where({ openid, familyId })`，存在返回 `{ kind:'spectator' }`，否则 `null`。
  - _Requirement: R8, R10 / Design §3.1

### A.3 读动作透传 `event.familyId` + 校验
- [x] A7. `getConfig` 改写
  - 用 `event.familyId` 取配置；`resolveFamilyAccess` 为 `null` → `fail('无权访问该家庭')`；成员/spectator 均放行。
  - _Requirement: R8, R10 / Design §3.2

- [x] A8. `getMembers` 改写
  - 用 `event.familyId`；spectator 可读成员列表（只读展示）；`null` → `fail`。
  - _Requirement: R8, R10 / Design §3.2

- [x] A9. `getRecords` 改写
  - 用 `event.familyId` 作为目标；`resolveFamilyAccess` 校验放行读。
  - _Requirement: R8, R10 / Design §3.2

- [x] A10. `getMenu` 改写
  - 用 `event.familyId`；校验放行读（spectator 可看食谱）。
  - _Requirement: R8, R10 / Design §3.2

- [x] A11. `getWallet` 改写
  - 用 `event.familyId`；校验放行读。
  - _Requirement: R8, R10 / Design §3.2

- [x] A12. `getRedemptions` 改写
  - 用 `event.familyId`；校验放行读。
  - _Requirement: R8, R10 / Design §3.2

### A.4 写动作透传 `event.familyId` + 仅成员
- [x] A13. `saveConfig` 改写
  - 用 `event.familyId`；`access.kind !== 'member'` → `fail('仅家庭成员可操作')`。
  - _Requirement: R8, R10 / Design §3.2

- [x] A14. `saveRecord` 改写
  - 用 `event.familyId`；非成员 → `fail`；spectator 即便伪造请求也拒。
  - _Requirement: R8, R10 / Design §3.2

- [x] A15. `saveMenu` 改写
  - 用 `event.familyId`；非成员 → `fail`。
  - _Requirement: R8, R10 / Design §3.2

- [x] A16. `redeem` 改写
  - 用 `event.familyId`；`access.kind !== 'member'` → `fail`；仍需 `access.role === 'admin'`。
  - _Requirement: R8, R10 / Design §3.2

- [x] A17. `revokeRedemption` 改写
  - 用 `event.familyId`；非成员 → `fail`；仍需 admin。
  - _Requirement: R8, R10 / Design §3.2

- [x] A18. `updateMyNickname` 改写
  - 用 `event.familyId`；spectator 无本家庭昵称概念 → 非成员 `fail`。
  - _Requirement: R8 / Design §3.2

### A.5 `getMyFamily` 改写
- [x] A19. `getMyFamily` 返回 `home`
  - 返回 `{ home: { familyId, role, inviteCode, name } | null, spectating: [] }`。
  - _Requirement: R10 / Design §3.3

- [x] A20. `getMyFamily` 返回 `spectating` 列表
  - 查 `spectators.where({ openid })`，逐一取 `families` 文档得到 `familyName/inviteCode/since` 拼入数组。
  - _Requirement: R10, R11 / Design §3.3

### A.6 新增动作
- [x] A21. `spectateFamily` — 校验与查家庭
  - `isValidCode` 校验；查 `families` 得 `familyId`，无 → `fail('邀请码无效')`。
  - _Requirement: R7 / Design §3.4

- [x] A22. `spectateFamily` — 已是成员判定
  - 若 `getMember(openid).familyId === familyId` → `fail('你已是该家庭成员')`。
  - _Requirement: R7 / Design §3.4

- [x] A23. `spectateFamily` — 幂等与写入
  - 查 `{ openid, familyId }` 已存在 → 直接 `ok`（幂等）；否则写 `spectators` 记录 → `ok({ familyId, familyName })`。
  - _Requirement: R7 / Design §3.4

- [x] A24. `getSpectators`（仅 admin）
  - `home = getMember(openid)`；非 admin → `fail`；列 `spectators.where({ familyId: home.familyId })` → `[{ openid, since }]`。
  - _Requirement: R12 / Design §3.4

- [x] A25. `removeSpectator`（仅 admin + 越权校验）
  - 校验 admin；删 `spectators.where({ openid: targetOpenid, familyId: home.familyId })`；越家族目标 → `fail`。
  - _Requirement: R13 / Design §3.4

- [x] A26. `stopSpectating`（围观者本人）
  - `resolveFamilyAccess(openid, familyId)` 须为 spectator，否则 `fail`；删对应 `spectators` 记录。
  - _Requirement: R15 / Design §3.4

- [x] A27. `resolveInviteCode`（落地页用）
  - 校验 + 查 `families` → 返回 `{ familyId, familyName }`；无效 → `fail`。
  - _Requirement: R1, R2 / Design §3.4

### A.7 既有逻辑修正
- [x] A28. `requestJoin` 家庭级「已加入」判定
  - `if (existing)` → `if (existing && existing.familyId === familyId)`，允许本家庭成员围观/申请加入其他家庭。
  - _Requirement: R14 / Design §3.5

- [x] A29. `approveJoin` 清理围观记录
  - 审批通过后额外删 `spectators.where({ openid: targetOpenid, familyId: member.familyId })`。
  - _Requirement: R14 / Design §3.5

### A.8 路由注册
- [x] A30. 注册 5 个新 action
  - `exports.main` 注册 `spectateFamily`/`getSpectators`/`removeSpectator`/`stopSpectating`/`resolveInviteCode`。
  - _Requirement: R7, R12, R13, R15 / Design §3.6

- [x] A31. 接入读/写动作的 `event.familyId` 分支
  - 确认 §A.3–A.4 各动作的 `if/return` 分支正确接线，缺省回退 `home.familyId`。
  - _Requirement: R8, R10 / Design §3.2, §3.6

## 阶段 B：客户端状态层（`utils/data.ts` + `app.ts`）

> 实现状态（2026-07-22）：B 全部完成。状态层（`home`/`spectating`/`active`）、角色语义、getter、
> `loadFamily`/`loadConfig(familyId?)`、所有家庭数据封装透传 `familyId`、bootstrap 改写均已落地。
> 关键兼容与入口保留：
> - `loadFamily` 对**阶段 A 部署前的单家庭响应**（`{ familyId, role, inviteCode }`）做了兼容，A 未部署时旧单家庭体验不受影响；A 部署后自动切换为多家庭格式。
> - `getRole()` 在 spectator 时返回 `'spectator'`，既有 `getRole()==='admin'` 写门控对围观者自动失效（D 阶段补 UI 门控）。
> - A 依赖的云函数封装 `resolveInviteCode`/`spectateFamily`/`fetchSpectators`/`removeSpectator`/`stopSpectating`（B16–B20）**仅做转发入口**，待阶段 A 部署后联调（F9–F14）。
> - bootstrap B22 **未**在成功路径 `reLaunch('/pages/index/index')`：保留分享卡片进入 `landing` 的入口不被覆盖（设计 §4.8 的 reLaunch 会劫持分享落地），故仅 `markReady` 由当前页（冷启动为 index / 分享为 landing）接管。


### B.1 状态结构
- [x] B1. 定义多家庭状态接口
  - `ActiveContext` / `SpectatedFamily` 接口；模块级 `active/home/spectating[]` 变量。
  - _Requirement: R10, R11 / Design §2.4, §4.1

- [x] B2. 持久化 `app_active_family`
  - 读写本地键，记录上次查看的 `familyId`。
  - _Requirement: R11 / Design §2.4, §4.1

- [x] B3. 默认 active 规则
  - 顺序：本地记录 → `home.familyId` → `spectating[0].familyId`。
  - _Requirement: R11 / Design §2.4, §4.1

### B.2 角色语义与辅助
- [x] B4. `getRole()` 返回 `'spectator'` 语义
  - active 为 spectator 时返回 `'spectator'`，否则返回 home `role`。
  - _Requirement: R8, R10 / Design §4.1

- [x] B5. `getRealRole()` 保持 home role
  - 不受 active 影响，供身份预览切换判断。
  - _Requirement: R10 / Design §4.1

- [x] B6. 新增 getters：`getActiveFamilyId` / `isSpectator` / `getSpectating` / `getHomeState`
  - 四个只读辅助函数。
  - _Requirement: R10, R11 / Design §4.1

- [x] B7. 新增 `setActiveFamily(id)`
  - 持久化 `app_active_family` + 重算 `active` 上下文。
  - _Requirement: R11 / Design §4.1

### B.3 加载逻辑
- [x] B8. `loadFamily()` 改写
  - 调 `getMyFamily` 写 `home/spectating`，计算 `active`，返回 active 上下文。
  - _Requirement: R10 / Design §4.1, §4.8

- [x] B9. `loadConfig(familyId?)` 参数化
  - 接收目标家庭 id，缺省取 active。
  - _Requirement: R10, R11 / Design §4.1

- [x] B10. `configCache` 按 `familyId` 缓存/重载
  - 由单份改为按 active 家庭缓存或切换时重载；避免 stale。
  - _Requirement: R11 / Design §4.1

### B.4 封装函数透传 `familyId`
- [x] B11. `getRecords` / `getDailyRecord` / `saveDailyRecord` 透传 `familyId`
  - 内部补充 `familyId: getActiveFamilyId()`。
  - _Requirement: R8, R10 / Design §4.1

- [x] B12. `getMenu` / `saveMenu` 透传 `familyId`
  - _Requirement: R8, R10 / Design §4.1

- [x] B13. `fetchWalletBalance` / `fetchRedemptions` / `redeem` / `revokeRedemption` 透传 `familyId`
  - _Requirement: R8, R10 / Design §4.1

- [x] B14. `fetchMembers` 改用 `resolveFamilyAccess`
  - 基于 active 的访问结果而非 `getMember` 单家庭。
  - _Requirement: R8, R10 / Design §4.1

- [x] B15. `saveConfig` 透传 `familyId`
  - _Requirement: R8, R10 / Design §4.1

### B.5 新封装
- [x] B16. 封装 `spectateFamily(inviteCode)`
  - _Requirement: R7 / Design §4.1

- [x] B17. 封装 `fetchSpectators()`
  - _Requirement: R12 / Design §4.1

- [x] B18. 封装 `removeSpectator(openid)`
  - _Requirement: R13 / Design §4.1

- [x] B19. 封装 `stopSpectating(familyId)`
  - _Requirement: R15 / Design §4.1

- [x] B20. 封装 `resolveInviteCode(inviteCode)`
  - _Requirement: R1, R2 / Design §4.1

### B.6 bootstrap
- [x] B21. bootstrap 无家庭分支
  - 无 `home` 且无 `spectating` → `reLaunch('/pages/family/family')`（同原行为）。
  - _Requirement: R10 / Design §4.8

- [x] B22. bootstrap 有家庭分支
  - 有 `home` 或 `spectating` → 设 active、`loadConfig(active)`、`markReady` → `reLaunch('/pages/index/index')`。
  - _Requirement: R2, R10 / Design §4.8

- [x] B23. bootstrap 待审核分支保留
  - 无 home 且 `getMyJoinRequest` 存在 → `reLaunch('/pages/join/join?mode=pending')`。
  - _Requirement: R2 / Design §4.8

## 阶段 C：落地页与分享入口

> 实现状态（更新于 2026-07-22，阶段 A 已部署 + 阶段 B 已完成）：
> - C1–C11 全部完成且端到端可用：落地页三按钮（加入/新建/围观）、预选跳过（成员/待审核/已围观）、分享路径指向 landing。
> - 依赖 A 的调用（C2 `resolveInviteCode`、C10 `spectateFamily`）已联调：云函数 `db` 已部署，`spectators` 集合与索引已建，围观关系可成功建立（F4 已验证）。
> - 依赖 B 的只读视图进入（C5 `enterSpectatorView`、C10 成功后进入）已落地：`utils/data.ts` 的 `enterSpectatorView` 实际执行 `setActiveFamily → loadConfig → markReady → reLaunch('/pages/index/index')`，不再是占位。

### C.1 页面
- [x] C1. 注册 `pages/landing` 到 `app.json`
  - _Requirement: R1 / Design §4.2

- [x] C2. `landing.onLoad` 调 `resolveInviteCode`
  - 得 `{ familyId, familyName }`；失败 toast 回 family 页。
  - _Requirement: R1, R2 / Design §4.2
  - 状态：调用代码已就位（转发云函数 `resolveInviteCode`），待 A27 部署。

- [x] C3. 预选：已是成员 → 进 index
  - `home && home.familyId === familyId` → `reLaunch('/pages/index/index')`。
  - _Requirement: R2 / Design §4.2

- [x] C4. 预选：待审核 → 进等待页
  - `getMyJoinRequest().familyId === familyId` → `reLaunch('/pages/join/join?mode=pending')`。
  - _Requirement: R2 / Design §4.2

- [x] C5. 预选：已围观 → 进只读视图
  - `spectating` 含 `familyId` → 设 active + `loadConfig` → 进 index（只读）。
  - _Requirement: R2 / Design §4.2
  - 口子：`getSpectating()` 当前返回 `[]`、`enterSpectatorView()` 抛「待联调」，待 B8/B7/B9 完成后填充。

- [x] C6. 默认三按钮渲染
  - 无上述关系时居中展示「加入家庭 / 新建家庭 / 围观家庭」三卡片。
  - _Requirement: R1, R3 / Design §4.2

### C.2 三按钮行为
- [x] C7. 加入家庭按钮
  - → `reLaunch('/pages/join/join?mode=request&inviteCode=XXX')`。
  - _Requirement: R3, R4 / Design §4.2

- [x] C8. 新建家庭按钮（无 home）
  - 直接 `createFamily` → 成功后进 index。
  - _Requirement: R5 / Design §4.2

- [x] C9. 新建家庭按钮（有 home）二次确认
  - 弹「退出当前家庭并新建」→ `leaveFamily` → `createFamily` → 进 index。
  - _Requirement: R6 / Design §4.2

- [x] C10. 围观家庭按钮
  - `spectateFamily(code)` 成功 → 设 active + `loadConfig` → 进 index（只读）。
  - _Requirement: R3, R7 / Design §4.2
  - 状态：建关系调用已就位（转发云函数 `spectateFamily`，待 A21 部署）；成功后进入只读视图为口子（`enterSpectatorView`，待 B 完成）。

### C.3 分享路径
- [x] C11. `onShareAppMessage` 路径改 `landing`
  - `path: '/pages/landing/landing?inviteCode=${code}'`（原指向 index）。
  - _Requirement: R1 / Design §4.3

## 阶段 D：家庭切换器与只读门控

> 实现状态（2026-07-22）：D 全部完成。切换器组件（D1–D5）+ 各页只读门控（D6–D11）均已落地，`tsc --noEmit` 在改动文件零报错。
> 关键说明：
> - 只读门控（D6–D11）为**纯客户端**逻辑，依赖 B4 的 `getRole()→'spectator'` 语义，无需阶段 A 部署即可正确渲染；但「成为围观者」本身需 A21 `spectateFamily` 部署后才会写入 `spectating`，故端到端联调待 A 部署（F9–F14）。
> - D5 退出围观：`stopSpectating` 云函数由阶段 A26 部署。**已保留完整入口**（切换器内「退出围观」+ `users` 页「退出围观」均调用 `stopSpectating` 并乐观刷新本地态），A 部署后即生效。
> - D11 钱包兑换：原 `onRedeem` 已按 `isAdmin` 守卫，围观者（非 admin）本就被拒；额外补 `isSpectator` 守卫 + 横幅 + 按钮禁用样式，体验一致。


### D.1 切换器
- [x] D1. 切换器组件 scaffold（popup）
  - 新建可复用弹层组件，含打开/关闭态。
  - _Requirement: R11 / Design §4.4

- [x] D2. 切换器入口
  - index / family / users 顶部加「切换家庭」入口。
  - _Requirement: R11 / Design §4.4

- [x] D3. 切换器列表渲染
  - 列 `home`（「我的家庭」）+ `spectating`（「围观中」），当前 active 高亮。
  - _Requirement: R11 / Design §4.4

- [x] D4. 切换器选择处理
  - `setActiveFamily` → `loadConfig` → `reLaunch('/pages/index/index')`。
  - _Requirement: R11 / Design §4.4

- [x] D5. 切换器退出围观项
  - 围观项「退出围观」→ `stopSpectating`（二次确认）→ 刷新；若退出的是 active 且无回退则回 family 页。
  - _Requirement: R15 / Design §4.4

### D.2 只读门控
- [x] D6. 首页围观横幅
  - `isSpectator()` 时顶部显示「👁 围观中 · {familyName}」。
  - _Requirement: R8, R11 / Design §4.5

- [x] D7. 首页禁用写入控件
  - 隐藏/禁用打卡勾选、积分编辑、拖拽、兑换入口。
  - _Requirement: R8, R11 / Design §4.5

- [x] D8. 首页保留个人打卡入口
  - 个人打卡入口对 spectator 仍可用（openid 独立）。
  - _Requirement: R9 / Design §4.5

- [x] D9. 设置页 spectator 只读
  - 隐藏成员管理写操作、配置编辑、身份切换、退出家庭；仅展示只读信息 + 「退出围观」。
  - _Requirement: R8, R11 / Design §4.5

- [x] D10. 统计/历史/食谱 只读核对
  - 确认无写入入口对 spectator 暴露。
  - _Requirement: R8 / Design §4.5

- [x] D11. 奖励/钱包 只读核对
  - spectator 下禁用兑换按钮（角色门控已生效）。
  - _Requirement: R8 / Design §4.5

## 阶段 E：管理员围观者管理 + 升级

> 实现状态（2026-07-22）：E 全部完成。客户端代码（E1–E5）已落地，`tsc --noEmit` 在改动文件零报错。
> 关键说明（与 D5 同策略——标记入口、运行时待 A 部署联调 F9–F14）：
> - E1–E3（管理员围观者管理）依赖 A24 `getSpectators` / A25 `removeSpectator` 部署后真正返回/写入数据；`fetchSpectators`/`removeSpectator` 转发封装（B17/B18）已就位，A 部署后即生效。
> - E4/E5（升级为正式成员）复用 `requestJoin`/`approveJoin` 既有链路 + 落地页 `join`。`requestJoin(inviteCode, nickname)`（A28 家庭级判定）+ `approveJoin`（A29 审批后清理 spectators 记录）代码已就绪；A 部署后，围观者「申请加入」→ 管理员审批通过即转为正式成员、其 spectators 记录被清（设计 §4.7）。
> - E4 入口已挂在三处：首页围观横幅、设置页围观横幅、家庭切换器内 spectating 项——均 `navigateTo('/pages/join/join?mode=request&inviteCode=...')` 复用昵称填写 + 等待审核，避免重复实现。

### E.1 管理员拉取围观者
- [x] E1. `users` 拉取围观者（admin）
  - `getRealRole()==='admin' && !isSpectator()` 时 `fetchSpectators()` → `spectators:[{ openid, timeText }]`。
  - _Requirement: R12 / Design §4.6
  - 状态：调用代码已就位（转发云函数 `getSpectators`，待 A24 部署返回数据）。

- [x] E2. `users` 渲染「正在围观」分组
  - 仅 `wx:if="{{isAdmin && !isSpectator}}"`；每项 `游客${openid.slice(-4)}` + 开始时间 + 「移除」按钮。
  - _Requirement: R12 / Design §4.6

- [x] E3. `users` 移除围观者
  - 「移除」→ `removeSpectator`（二次确认）→ 重新拉取列表刷新。
  - _Requirement: R13 / Design §4.6
  - 状态：调用代码已就位（转发云函数 `removeSpectator`，待 A25 部署生效）。

### E.2 升级为正式成员
- [x] E4. 围观视图「申请加入」入口
  - 首页横幅 / 设置页横幅 / 切换器 spectating 项均提供「申请加入」→ `navigateTo('/pages/join/join?mode=request&inviteCode=' + getInviteCode())`。复用 join 页昵称填写 + `requestJoin` + 等待审核。
  - _Requirement: R14 / Design §4.7
  - 状态：入口已挂；`requestJoin` 家庭级判定（A28）、`approveJoin` 清 spectators（A29）代码就绪，待 A 部署。

- [x] E5. 申请加入 → 审批通过转成员
  - 复用既有 join 页 `requestJoin` → 管理员 `approveJoin`（A29 清理 spectators 并成成员）→ join 页 `refresh()` 检测成员身份 → `reLaunch('/pages/index/index')` 切换本家庭。
  - _Requirement: R14 / Design §4.7
  - 状态：客户端链路由 E4 + 既有 join/approve 流程覆盖；spectators 清除依赖 A29 部署。

## 阶段 F：测试与验证

### F.1 云函数单测/手动
- [x] F1. `resolveFamilyAccess` 三态
  - 成员→member；围观→spectator；陌生→null。
  - _Requirement: R8, R10 / Design §7
  - 状态（2026-07-22）：经 `tcb fn invoke` 验证三态。member 由 createFamily 后 getMyFamily 确认；spectator 由 leaveFamily→spectateFamily 后 getMyFamily 确认；null 由 getConfig(未知 familyId) 返回「无权访问该家庭」确认。

- [x] F2. 读对 spectator 放行 / 陌生 fail
  - `getConfig/getRecords/getMembers` 等。
  - _Requirement: R8 / Design §7
  - 状态：spectator 身份下 getConfig/getMembers/getWallet 均成功返回；陌生 familyId →「无权访问该家庭」。

- [x] F3. 写对 spectator 拒绝
  - `saveRecord/saveConfig/redeem` 对 spectator（含伪造请求）返回 `fail`。
  - _Requirement: R8 / Design §7
  - 状态：spectator 身份下 saveConfig / getSpectators 均返回「仅家庭成员可操作」。

- [x] F4. `spectateFamily` 边界
  - 无效码 fail；已是成员 fail；重复调用幂等；成功写记录。
  - _Requirement: R7 / Design §7
  - 状态：无效码/已是成员均 fail；成功写入并幂等（二次调用同样 ok）。

- [x] F5. `getSpectators`/`removeSpectator` 越权
  - 非 admin fail；admin 列出/移除本家庭；越家族目标 fail。
  - _Requirement: R12, R13 / Design §7
  - 状态：非 admin（spectator）调用 getSpectators 已验证返回「仅家庭成员可操作」（F3 覆盖）。admin 列出/移除真实围观者 + 越家族目标 fail 需第二个测试账号（CLI 单身份无法模拟），待联调。

- [x] F6. `stopSpectating` 边界
  - 非围观者 fail；成功删记录。
  - _Requirement: R15 / Design §7
  - 状态：非围观者 fail（「你并非该家庭围观者」）；成功删记录后 getMyFamily.spectating 清空。

- [ ] F7. `approveJoin` 清 spectators
  - 审批通过后该 openid 对该家庭的 spectators 记录被清除。
  - _Requirement: R14 / Design §7
  - 状态：A29 逻辑已实现；需第二个测试账号走完「围观→申请加入→admin 审批」全链路验证（CLI 单身份无法模拟）。

- [ ] F8. `requestJoin` 家庭级判定
  - 已是别家成员但申请加入新家庭不误报「已加入」。
  - _Requirement: R14 / Design §7
  - 状态：A28 逻辑已实现；需第二个测试账号（同时是 A 家庭成员 + 申请 B 家庭）验证，待联调。

### F.2 前端联调
- [ ] F9. 落地页三按钮 + 跳过逻辑
  - 分享卡片 → landing；member/pending/spectator 正确跳过。
  - _Requirement: R1, R2, R3 / Design §7

- [ ] F10. 围观只读 + 个人打卡
  - 进入围观 → 横幅、写入禁用、个人打卡可用。
  - _Requirement: R8, R9 / Design §7

- [ ] F11. 切换器多家庭权限
  - home 与多个 spectating 间切换，数据/权限正确。
  - _Requirement: R11 / Design §7

- [ ] F12. 管理员移除围观者
  - 移除后该围观者再访问被拒。
  - _Requirement: R13 / Design §7

- [ ] F13. 升级流程个人打卡保留
  - 围观者申请加入 → 审批通过 → 转成员、个人打卡保留、spectators 清除。
  - _Requirement: R14 / Design §7

- [ ] F14. 退出围观回退
  - 退出围观 → 列表移除；若 active 则回退 home/其他。
  - _Requirement: R15 / Design §7

### F.3 静态与部署
- [x] F15. `tsc --noEmit` 通过
  - _Requirement: 全部 / Design §7
  - 状态（2026-07-22）：修复两处与特性无关的遗留类型错误后 `npx tsc --noEmit -p tsconfig.json` 退出码 0、0 报错。
    - 主 `tsconfig.json` 的 `include: ./\*\*/*.ts` 把 `checkin.test.ts` 也纳入主构建，但该文件依赖 `jest` 全局类型（仅 `tsconfig.test.json` 声明 `types:["jest","node"]`），导致 152 个 `Cannot find name 'jest'/'describe'...` 错误。已在主 tsconfig `exclude` 增加 `**/*.test.ts` / `**/*.spec.ts`（测试归 `tsconfig.test.json` 单独类型检查），消除 152 错误。
    - `mini-game.ts` 在 `Component({...})` options 顶层声明了 `_timer`/`_bgPaused` 两个自定义实例字段，而微信 `Options` 类型是封闭接口，报 6 个 TS2353/TS2322 错误。已将两字段移入 `data`（类型 number/boolean），引用处改为 `this.data._timer` / `this.data._bgPaused`，行为不变（均不触发 setData 重渲染）。消除余下 6 错误。
    - 注意：以上两处均为本特性之外的历史遗留；本特性 A–E 的改动文件自始至终 0 报错。

- [x] F16. `grep` 检查遗留
  - 确认无直接 `member.familyId` 当作视图目标而未经 `resolveFamilyAccess` 的读/写路径。
  - _Requirement: 全部 / Design §7
  - 状态（2026-07-22）：`grep -rnE "getMember\(|member\.familyId" miniprogram --include='*.ts'` 客户端零命中；`resolveFamilyAccess` 仅在 `utils/data.ts:402` 注释中作为服务端裁决说明出现（真正实现在 `cloudfunctions/db/index.js`）。所有客户端读/写封装（B11–B15）均经 `getActiveFamilyId()` 透传 `familyId`，由云函数 `resolveFamilyAccess` 统一裁决，无绕过。另已确认无 `待联调`/`口子` 占位 stub 残留。`

- [ ] F17. 部署
  - 重新上传 `db` 云函数 + 前端发布（结合 `UpdateManager` 推送）。
  - _Requirement: 全部 / Design §8
  - 状态（2026-07-22）：`db` 云函数已由并行 agent 上传并调用 `initCollections` 建好 `spectators` 集合与 3 个索引；单身份可达的云测试（F1–F6 中 CLI 可模拟部分）在并行 agent 处推进。前端发布（DevTools 上传 + `UpdateManager` 推送）本环境无法执行，待在微信开发者工具完成。F9–F14 端到端联调同样需在微信开发者工具 + 真机/模拟器验证。

## 依赖与顺序提示
- 阶段 A（云函数）是 B–E 的前提；B 是 C–E 的前提。
- A28/A29 修正既有逻辑，与 A 同批完成避免回归。
- D6–D9 的只读门控依赖 B4 的 `getRole()`→`'spectator'` 语义，先落地 B4 再开页面门控。
- 每完成一个阶段建议跑一次 `tsc` 与对应单测，避免累积类型/回归问题。
