# 实施计划：减分项视觉统一为绿色主题

- [ ] 1. 在 `app.wxss` 新增绿色 token
  - 新增 `--mint-deep: #1FB89A;` 与 `--mint-soft: #E6FBF6;`（复用已有 `--mint: #3FE0C0`）
  - _Requirement: 4, 6, 7, 8, 10

- [ ] 2. 首页 wxml：为任务卡片加 `penalty` 修饰类
  - 在 fixed / bonus / penalty 三块的 `task-card` 上追加 `{{item.type === 'penalty' ? 'penalty' : ''}}`
  - _Requirement: 1, 2, 3, 4

- [ ] 3. 首页 wxss：新增 `.task-card.penalty` 覆盖样式
  - `-1` 胶囊（`.point-pill.minus`）背景改 `--mint`
  - 勾选圈边框与已完成填充改 `--mint`
  - 未完成名称高亮（`.task-name.active`）改 `--mint-deep`
  - 图标圆底（`.task-icon-round`）改 `--mint-soft`
  - _Requirement: 1, 2, 3, 4

- [ ] 4. 统计报表 wxss：减分项三处改绿
  - `.bp-minus` 文字色改 `--mint-deep`
  - `.bd-row-minus .bd-progress` 渐变改薄荷绿
  - `.bd-count-minus` 文字色改 `--mint-deep`
  - _Requirement: 6, 7, 8

- [ ] 5. 历史记录 wxml：减分任务行加绿色「减分」标签
  - 在任务名后按 `item.type === 'penalty'` 条件渲染 `<text class="penalty-tag">减分</text>`
  - _Requirement: 10, 11

- [ ] 6. 历史记录 wxss：新增 `.penalty-tag` 样式
  - 绿底白字胶囊（`background: var(--mint)`），与减分主题一致
  - _Requirement: 10

- [ ] 7. 验证
  - 运行 `tsc --noEmit` 确认无类型错误
  - 开发者工具模拟器核对：首页 / 统计报表 / 历史记录三页减分元素均为绿
  - 回归确认加分项、固定项三页样式与改动前一致（需求 5, 9, 12）
  - _Requirement: 1-12
