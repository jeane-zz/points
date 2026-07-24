# 设计文档：系统引导（使用帮助）

> 配套需求：`specs/system-guide/requirements.md`
> 本设计新增一个帮助页 + 一个悬浮圆形小球组件（FAB），不改动任何业务模块逻辑。小球可关闭并持久化，设置页可恢复。

## 1. 架构与模块边界

```
pages/guide/guide.(ts|wxml|wxss|json)        新增：纯静态内容页（全功能概览）
components/guide-fab/guide-fab.(ts|wxml|wxss|json)  新增：悬浮圆形小球组件
app.json                                     修改：usingComponents 全局注册 guide-fab；pages 注册 guide
pages/index/index.wxml 等 7 个页面            修改：末尾加 <guide-fab />
pages/users/users.wxml + users.ts            修改：设置区加「使用帮助」行 + 「显示使用帮助小球」开关
```

- 帮助页为**纯展示页**，不调用任何云函数，不读写家庭/配置状态（满足 G-REQ-11）。
- 小球组件**全局注册**（`app.json` 的 `usingComponents`），目标页面直接写 `<guide-fab />` 即可，无需逐页声明。
- 关闭状态持久化于本地标记 `guide_fab_closed`，不依赖云函数。
- 无 `app.ts` 改动（满足「不首启自动展示」）。

## 2. 悬浮小球组件（`components/guide-fab`）

### 2.1 视觉与定位
- 形状：圆形小球（直径约 96rpx），马卡龙色底（如 `#FFD6DE` 粉 / `#C8F0D6` 绿），中央 💡 图标。
- 定位：`position: fixed; top: 100rpx; right: 24rpx;`（右上角，避开状态栏与导航栏右侧区域）；`z-index` 高于页面内容。
- 不随页面滚动（fixed 天然满足，满足 G-REQ-5）。

### 2.2 交互
- **点击小球主体** → `wx.navigateTo({ url: '/pages/guide/guide' })`（满足 G-REQ-6）。
- **关闭（×）**：小球右上角一个小的 `×` 角标，`bindtap="onClose"` → 写 `guide_fab_closed='1'` + `this.setData({ visible:false })`（满足 G-REQ-8）。
- **可见性刷新**：`attached` 与 `pageLifetimes.onShow` 时读 `guide_fab_closed`，`visible = !closed`（满足 G-REQ-10，设置开关后返回即时反映）。
- 围观视图同样显示（组件不判断角色，满足 G-REQ-7）。

### 2.3 关键代码骨架
```ts
const FAB_CLOSED_KEY = 'guide_fab_closed'
Component({
  data: { visible: true },
  lifetimes: {
    attached() { this.refresh() },
  },
  pageLifetimes: {
    onShow() { this.refresh() },   // 设置开关后返回主页面时重新读取
  },
  methods: {
    refresh() {
      this.setData({ visible: !wx.getStorageSync(FAB_CLOSED_KEY) })
    },
    onOpen() {
      wx.navigateTo({ url: '/pages/guide/guide' })
    },
    onClose() {
      wx.setStorageSync(FAB_CLOSED_KEY, '1')
      this.setData({ visible: false })
    },
  },
})
```

## 3. 帮助页内容结构（`pages/guide/guide`）

页面组成：
- 顶部：`navigation-bar title="使用帮助"`（默认 `back`，点击返回，满足 G-REQ-4）。
- 主体：`scroll-view scroll-y`，按顺序展示功能卡片。每张卡片：`icon(emoji)` + `标题` + `一句话说明` + `入口提示`。

全功能概览卡片清单（满足 G-REQ-2）：
1. 🏠 **家庭积分表是什么**：记录孩子每日打卡、用积分激励成长的家庭小工具。
2. ✅ **首页打卡赚积分**：首页勾选当日打卡任务即得积分；可切换日期补卡/改历史。入口：首页任务区。
3. 📊 **积分统计**：今日/本周/本月累计与趋势。入口：首页底部「统计」。
4. 📅 **历史记录**：回看任意一天打卡，可修改。入口：统计页/历史页。
5. ⚙️ **项目设置**：自定义打卡任务（固定/自定义/奖惩项）。入口：首页底部「项目设置」。
6. 👶 **小朋友管理**：一个家庭可加多个小朋友，切换「当前小朋友」。入口：设置页「小朋友」。
7. 🔄 **家庭与切换**：创建/加入/切换/退出家庭；分享邀请码邀人。入口：设置页「切换家庭」+ 首页「切换家庭 ▾」。
8. 🎁 **钱包与奖励**：积分兑换奖励，由管理员配置。入口：首页底部「钱包」（需开启奖励）。
9. 🍱 **每周食谱**：设置每周食谱，同步到三餐打卡项。入口：设置页「食谱」（含三餐任务时显示）。
10. 👤 **个人打卡**：独立于家庭积分的私人打卡。入口：首页底部「个人打卡」（需开启）。
11. 👁 **围观模式（只读）**：用邀请码「围观」别家，只能看不能改；落地页可申请转正。入口：分享落地页「围观这个家庭」。
12. 🔗 **分享邀请**：把家庭邀请码分享给家人。入口：切换家庭弹层。

- 卡片为静态文案，写死在 `guide.ts` 的 `data` 数组并 `wx:for` 渲染，无需后端。
- 说明保持 1–2 句，符合「简单说明」。

## 4. 目标页面挂载（满足 G-REQ-5/7）

在**全部页面**的 `wxml` 末尾（与 `<family-switcher />` 同级）加一行 `<guide-fab />`：
- `pages/index/index.wxml`
- `pages/family/family.wxml`
- `pages/landing/landing.wxml`
- `pages/users/users.wxml`
- `pages/tasks/tasks.wxml`
- `pages/statistics/statistics.wxml`
- `pages/history/history.wxml`
- `pages/recipe/recipe.wxml`
- `pages/join/join.wxml`
- `pages/wallet/wallet.wxml`
- `pages/logs/logs.wxml`
- `pages/checkin/checkin.wxml`
- `pages/checkin/settings.wxml`

（即 `app.json` 中注册的所有页面均挂小球，含临时/鉴权页。）

## 5. 设置页（`users`）

- 在「当前身份」或「小朋友」section 之后新增一行「使用帮助」（右侧箭头），`bindtap="onOpenGuide"` → 打开帮助页（满足 G-REQ-9 的手动查看）。
- 新增一个开关行「显示使用帮助小球」（默认开）：
  - `bindtap`/`bindchange` 切换 `guide_fab_closed`（`''` ↔ `'1'`）；
  - 关闭即隐藏小球，开启即恢复（满足 G-REQ-9/10 的恢复路径）。
- 两者在围观视图下均可见。

## 6. 样式约定

- 小球：圆形、`box-shadow` 轻微浮起、点击有 `:active` 缩放反馈。
- 帮助页卡片：圆角白卡 + 轻阴影，与现有卡片风格一致（参考 `index.wxss`/`.section`）。
- 复用马卡龙配色。

## 7. 数据安全与测试

- 纯前端、无数据写入、无越权风险（满足 G-REQ-11）。
- 验证：
  - 7 个页面均浮现金色小球，点击进帮助页；
  - 点 × 后小球消失，杀进程重进仍不显示；
  - 设置页关闭「显示使用帮助小球」→ 小球隐藏；开启 → 返回主页面小球重现；
  - 围观视图下小球仍显示；
  - 帮助页滚动/返回正常；
  - `npx tsc --noEmit -p tsconfig.json` 本特性文件 0 报错（满足 G-REQ-12）。

## 8. 依赖与顺序

1. 新增 `pages/guide/guide` 四件套 + `app.json` 注册。
2. 新增 `components/guide-fab` 四件套 + `app.json` 全局注册。
3. 7 个目标页 wxml 加 `<guide-fab />`。
4. `users.wxml`/`users.ts` 加「使用帮助」行 + 「显示使用帮助小球」开关。
5. `tsc` 校验 + 手动点检。
