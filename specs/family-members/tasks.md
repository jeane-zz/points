# 实施计划：查看与管理家庭成员

- [ ] 1. 云函数新增 `getMembers` 接口
  - 在 `db/index.js` 的 `exports.main` 中按 `OPENID` 取 `member`，校验已加入家庭
  - 查询 `members.where({ familyId: member.familyId })`，返回 `{ openid, nickname, role, joinedAt, isMe }`
  - 在 `getMyFamily` 附近注册 `action === 'getMembers'` 分支
  - _Requirement: 1, 2

- [ ] 2. 云函数新增 `updateMyNickname` 接口
  - 校验已加入家庭；`nickname` trim 后非空且 ≤20 字，否则 fail
  - `members.doc(OPENID).update({ data: { nickname } })` 返回 `ok({ nickname })`
  - _Requirement: 3

- [ ] 3. 云函数新增 `removeMember` 接口（仅管理员）
  - 非 admin / 目标为自己 / 目标不在同家庭 分别 fail
  - `members.doc(openid).remove()`，不触碰 familyConfig 等共享数据
  - _Requirement: 4, 5, 7

- [ ] 4. 云函数新增 `transferAdmin` 接口（仅管理员）
  - 非 admin / 目标为自己 / 目标已是 admin / 目标不在同家庭 分别 fail
  - 顺序写：目标 role→admin → families.ownerOpenid→target → 自己 role→user
  - _Requirement: 6, 7

- [ ] 5. 为 `members.familyId` 建单字段索引
  - 在云开发控制台 / 部署配置中为 `members` 集合 `familyId` 建索引，保障 `getMembers` 查询
  - _Requirement: 1

- [ ] 6. utils/data.ts 封装四个新调用
  - 新增 `FamilyMember` 类型与 `fetchMembers` / `updateMyNickname` / `removeMember` / `transferAdmin`
  - _Requirement: 1, 3, 4, 6

- [ ] 7. family 页改造为双态（family.ts）
  - `data` 增 `inFamily / members / inviteCode / editing / nicknameDraft`；`onLoad` 调 `loadFamily()` 决定态
  - `refresh()` 拉取成员并映射 `displayName`（昵称兜底为「成员」+openid 后 4 位）
  - 实现 `onEditNickname / onSaveNickname / onRemove / onTransfer`；转让成功后本地 `role` 降级并刷新
  - _Requirement: 1, 2, 3, 4, 5, 6, 9

- [ ] 8. family.wxml 双态渲染
  - `wx:if="{{!inFamily}}"` 保留现有创建/加入区块
  - `wx:else` 渲染成员区块：hero + 成员列表（昵称 + 角色徽章 + 「我」标签）+ 管理员操作按钮 + 邀请码
  - 创建/加入区各加一个可选「昵称」输入框，随 `onCreate/onJoin` 传入
  - _Requirement: 1, 2, 9

- [ ] 9. users 页新增「家庭成员」入口
  - `users.ts` 增 `goFamily()` → `navigateTo('/pages/family/family')`
  - `users.wxml` 增加「家庭成员」行并绑定跳转
  - _Requirement: 8

- [ ] 10. 联调与边界验证
  - 覆盖：非管理员越权被拒、未加入被拒、移除自己被拒、转让给自己被拒、目标跨家庭被拒
  - 验证移除成员后 familyConfig/记录不受影响；转让后本地身份即时降级
  - _Requirement: 4, 5, 6, 7
