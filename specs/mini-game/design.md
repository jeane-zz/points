# 设计文档：亲子互动·三分钟小游戏

## 1. 文件结构

```text
miniprogram/
├── components/mini-game/         # 新增组件
│   ├── mini-game.ts              # 状态机 + 随机 + 倒计时 + 存储 + 生命周期
│   ├── mini-game.wxml            # idle / show / playing / done 四态模板
│   ├── mini-game.wxss            # 组件样式（复用全局令牌）
│   ├── mini-game.json            # { "component": true }
│   └── games.ts                  # MiniGame 接口 + PRESET_GAMES(50)
└── pages/index/
    ├── index.wxml                # 在减分项与互动话题间插入 <mini-game />
    └── index.json                # 新增 "mini-game" 组件声明
```

## 2. 状态机设计

```mermaid
stateDiagram-v2
    [*] --> idle
    idle --> show: onPlay(一起玩游戏)
    show --> show: onReroll(换一个)
    show --> playing: onStart(开始游戏)
    show --> idle: onExit(收起)
    playing --> playing: tick 每秒
    playing --> playing: onPause / onResume
    playing --> done: secondsLeft == 0
    playing --> idle: onExit(退出)
    done --> playing: onAgain(再来一次)
    done --> playing: onNext(换一个游戏)
    done --> idle: 收起
```

## 3. 组件数据流

```typescript
data: {
  state: 'idle' | 'show' | 'playing' | 'done'
  currentGame: MiniGame | null
  lastGame: { id, title, emoji } | null  // 从 MINI_GAME_LAST 读取
  secondsLeft: 180
  timerDisplay: '03:00'
  isPaused: boolean
  timerAnim: WechatMiniprogram.AnimationExportResult
}

// 实例私有字段（不参与渲染）
timer: number          // setInterval id
bgPaused: boolean      // 切后台暂停标记
```

## 4. 关键技术决策

### 4.1 倒计时
- `setInterval` 每秒调用 `tick()`，递减 `secondsLeft`，更新 `timerDisplay`（`mm:ss` 格式）
- `onExit` 与 `lifetimes.detached` 都执行 `clearInterval` 防止内存泄漏
- 计时结束：震动 `wx.vibrateShort({ type: 'medium' })` + 轻提示，**暂不播放音效**

### 4.2 切后台处理
- `pageLifetimes.hide` → 若 playing 且未手动暂停，暂停计时
- `pageLifetimes.show` → 若此前因切后台暂停，恢复计时
- 手动暂停时切后台，回前台后保持暂停状态

### 4.3 深呼吸动画
- 每次 `tick()` 创建新的 WXSS animation 对象，执行 scale(1.18) → scale(1)，duration 350ms
- 通过 `animation` 属性绑定到倒计时数字元素

### 4.4 卡片弹出动画
- WXSS `@keyframes cardPop`：`opacity: 0, scale(0.8)` → `opacity: 1, scale(1)`，`0.28s ease`

### 4.5 存储逻辑
- `MINI_GAME_LAST`：每次完成游戏后写入 `{ id, title, emoji }`，`attached` 时读取展示
- `MINI_GAME_HISTORY`：完成时 `unshift` 去重，`slice(0, 20)` 截断

### 4.6 按钮样式
复用全局按钮类：`.primary-button`、`.ghost-button`、`.danger-button`，组件内仅补充布局相关样式。

## 5. 接入首页方式

- `index.json` → 增加 `"mini-game": "/components/mini-game/mini-game"`
- `index.wxml` → 在减分项 `</view>` 后、互动话题注释前插入 `<mini-game></mini-game>`

组件不依赖任何父级 props，完全自闭环。
