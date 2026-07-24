# 实施计划：系统引导（使用帮助）

> 配套：requirements.md / design.md
> 验收标准编号（G-REQ-x）见 requirements.md。

## 阶段 1：帮助页

- [x] 1. 新增 `pages/guide/guide.json`
  - 注册页面；使用 `navigation-bar` 组件；`usingComponents` 引用 `navigation-bar`。
  - _Requirement: 1, 4

- [x] 2. 新增 `pages/guide/guide.wxml`
  - `navigation-bar title="使用帮助"`（默认 back）。
  - `scroll-view scroll-y` 包裹 `wx:for` 渲染 `cards` 数组（icon/title/desc/entry）。
  - _Requirement: 1, 2, 3, 4

- [x] 3. 新增 `pages/guide/guide.ts`
  - `data.cards`：12 张功能卡片（见 design §3 清单），字段 `{ icon, title, desc, entry }`。
  - 纯静态，无云函数调用。
  - _Requirement: 2, 11

- [x] 4. 新增 `pages/guide/guide.wxss`
  - 卡片圆角白卡 + 轻阴影，马卡龙配色，与现有 `.section` 风格一致。
  - _Requirement: 2

## 阶段 2：悬浮小球组件

- [x] 5. 新增 `components/guide-fab/guide-fab.json`
  - `component: true`；`usingComponents` 引用 `navigation-bar`（如需）。
  - _Requirement: 5

- [x] 6. 新增 `components/guide-fab/guide-fab.wxml`
  - 固定定位容器：`wx:if="{{visible}}"`；圆形小球 + 中央 💡 + 右上角 `×` 角标。
  - 小球 `bindtap="onOpen"`，`×` `catchtap="onClose"`。
  - _Requirement: 5, 6, 8

- [x] 7. 新增 `components/guide-fab/guide-fab.ts`
  - `data.visible`；`FAB_CLOSED_KEY='guide_fab_closed'`。
  - `lifetimes.attached` + `pageLifetimes.onShow` 调 `refresh()` 读标记置 `visible`。
  - `onOpen` → `wx.navigateTo('/pages/guide/guide')`；`onClose` → 写标记 + `visible=false`。
  - _Requirement: 5, 6, 8, 10

- [x] 8. 新增 `components/guide-fab/guide-fab.wxss`
  - 圆形、`top:100rpx; right:24rpx; z-index` 高、`box-shadow` 浮起、`:active` 缩放反馈；`×` 角标样式。
  - _Requirement: 5

- [x] 9. `app.json` 全局注册组件
  - `usingComponents` 增加 `"guide-fab": "/components/guide-fab/guide-fab"`。
  - `pages` 增加 `"pages/guide/guide"`。
  - _Requirement: 1, 5

## 阶段 3：挂载到全部页面

- [x] 10. 在以下 13 个页面 wxml 末尾加 `<guide-fab />`
  - index / family / landing / users / tasks / statistics / history / recipe / join / wallet / logs / checkin / checkin/settings
  - _Requirement: 5, 7

## 阶段 4：设置页入口与开关

- [x] 11. `pages/users/users.wxml`
  - 「使用帮助」列表行（`bindtap="onOpenGuide"`，右侧箭头），围观/非围观均可见。
  - 「显示使用帮助小球」开关行（`bindchange="onToggleFab"`），默认开。
  - _Requirement: 9

- [x] 12. `pages/users/users.ts`
  - `onOpenGuide()` → `wx.navigateTo('/pages/guide/guide')`。
  - `onToggleFab(e)` → 写/清 `guide_fab_closed`（绑 `e.detail.value`）。
  - `data.fabOn`（默认 `!wx.getStorageSync('guide_fab_closed')`）供开关初始态。
  - _Requirement: 9, 10

## 阶段 5：校验

- [x] 13. `npx tsc --noEmit -p tsconfig.json` 本特性新增/修改文件 0 报错
  - _Requirement: 12
  - 状态：本特性文件（guide/*、guide-fab/*、users.ts、users.wxml、app.json）0 报错；其余 3 条 `getWindowInfo`/`getDeviceInfo` 报错位于未改动的 `navigation-bar.ts`/`tasks.ts`（@types 对较新微信 API 的既有缺口），与本特性无关。

- [ ] 14. 手动点检（开发者工具）
  - 全部页面浮现金色小球；点主体进帮助页；点 × 消失且杀进程重进不显示；
  - 设置关闭「显示使用帮助小球」→ 小球隐藏；开启 → 返回主页面重现；
  - 围观视图小球仍显示；帮助页滚动/返回正常。
  - _Requirement: 5, 6, 7, 8, 9, 10, 11
