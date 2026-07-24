# 实现计划：首页移除食谱入口，食谱降级为设置页小模块

- [ ] 1. 首页删除食谱入口单元格（WXML）
  - 打开 `pages/index/index.wxml`，删除 `bottom-nav` 内 `wx:if="{{showRecipe}}"` 的食谱 `nav-cell`（含 `icon-recipe` 图标与「食谱」标签）。
  - 确认其余导航项（统计/钱包/项目设置/用户·设置）结构与样式不受影响。
  - _Requirement: 1, 5 (AC1, AC5)

- [ ] 2. 首页清理食谱相关状态与绑定（TS）
  - 在 `pages/index/index.ts` 中删除 `data` 里的 `showRecipe: true` 字段。
  - 在 `renderTasks()` 的 `setData` 中移除 `showRecipe: hasMealTasks(userId)` 绑定。
  - 确认 `hasMealTasks` 的 import 在首页是否仍有其它用途；若仅用于 `showRecipe`，则移除该 import。
  - 确认 `fetchWeeklyMenu` 与三餐同步链路（`renderTasks` 中 `todayMenu`/`meal` 处理）保持不变。
  - _Requirement: 1, 5 (AC5, AC6)

- [ ] 3. 设置页引入可见性判定与跳转方法（TS）
  - 在 `pages/users/users.ts` 的 data import 中新增 `hasMealTasks`（来自 `../../utils/data`）。
  - 在 `data` 中新增 `showRecipe: false`。
  - 在页面加载/刷新逻辑处调用 `setData({ showRecipe: hasMealTasks(getCurrentUserId()) })`，使模块随家庭配置实时显隐。
  - 新增 `goRecipe()` 方法：`wx.navigateTo({ url: '/pages/recipe/recipe' })`，沿用 `goRewards` 写法风格。
  - _Requirement: 2, 3, 4 (AC2, AC3, AC4)

- [ ] 4. 设置页新增「食谱」模块（WXML）
  - 在 `pages/users/users.wxml` 新增分区：`<view wx:if="{{showRecipe}}" class="section">`，含 `section-title`（「食谱」）与一个入口卡片/按钮（`icon-recipe` + 说明文案，如「维护每周食谱，自动同步到三餐打卡」），`bindtap="goRecipe"`。
  - 插入位置建议：置于「积分兑换」分区之后、「家庭成员」之前。
  - 优先复用既有 `user-row` / `link` / `icon` 样式，保持视觉一致；仅在确有需要时补充少量 wxss。
  - _Requirement: 2, 4 (AC2, AC4)

- [ ] 5. 静态检查与验收（测试）
  - 运行 `grep -rn "showRecipe"` 全仓，确认无残留引用（或仅存在于本 spec 文档）。
  - TypeScript 编译/IDE 检查通过，无报错。
  - 按 EARS 验收标准逐项手动核对：AC1–AC6（首页无食谱入口；设置页按三餐配置显隐；点击跳转且食谱页功能正常；首页其余功能与三餐同步不受影响）。
  - _Requirement: 5, 6 (AC1–AC6)
