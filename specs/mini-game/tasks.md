# 任务清单：亲子互动·三分钟小游戏

## 实施计划

- [ ] 1. 新建 `games.ts`：定义 `MiniGame` 接口与 `PRESET_GAMES`（50 个，5 类各 10，安全筛选）
  - _Requirement: R3, R4, R12_
- [ ] 2. 新建 `mini-game.json`（`{ "component": true }`）
  - _Requirement: R1_
- [ ] 3. 实现 `mini-game.ts`：状态机、随机、倒计时、暂停/继续、退出、结束、存储、生命周期（attached/detached、pageLifetimes show/hide）
  - _Requirement: R2, R3, R4, R5, R6, R7, R8, R10, R11, R12_
- [ ] 4. 实现 `mini-game.wxml`：idle/show/playing/done 四态模板与按钮绑定
  - _Requirement: R2, R3, R5, R6, R7, R8_
- [ ] 5. 实现 `mini-game.wxss`：卡片复用 `.section`/`.section-title` 风格、弹出淡入、数字深呼吸动画、pill 按钮
  - _Requirement: R1, R9_
- [ ] 6. 接入首页：`index.json` 声明 `mini-game`，`index.wxml` 在减分项与互动话题间插入 `<mini-game />`
  - _Requirement: R1_
- [ ] 7. 验证：开发者工具预览，逐项核对 R1–R12（随机、倒计时、暂停/切后台、结束震动、存储持久化、边界）
  - _Requirement: 全部_

## 验收核对清单

| 编号 | 验收项 | 状态 |
|------|--------|------|
| R1 | 减分项与互动话题之间显示「三分钟小游戏」卡片 | [ ] |
| R2 |「一起玩游戏」按钮 + 有历史时展示「上次玩过」 | [ ] |
| R3 | 点击后随机展示游戏（图标/名称/说明/时长/人数） | [ ] |
| R4 |「换一个」可重复随机 | [ ] |
| R5 | 开始后从 03:00 每秒递减显示 mm:ss | [ ] |
| R6 |「暂停/继续」正确切换，计时同步 | [ ] |
| R7 |「退出」回 idle 态，计时器销毁 | [ ] |
| R8 | 归零显示「时间到」+ 震动 + 轻提示 | [ ] |
| R9 | 卡片弹出 scale 淡入 + 数字每秒缩放动画 | [ ] |
| R10 | 重开小程序显示上次记录 | [ ] |
| R11 | 切后台暂停、回前台继续 | [ ] |
| R12 | 连续换一个无去重/空历史不显示上次/不影响滚动 | [ ] |
