# 设计文档：首页移除食谱入口，食谱降级为设置页小模块

## 1. 架构概览

本次改动为**纯前端路由/入口调整**，不涉及任何云函数、数据库集合或数据模型变更。核心变化有两点：

1. **删除**首页底部固定导航中的「食谱」入口（首页 → 食谱页的直达路径移除）。
2. **新增**「用户/设置」页（`pages/users`）中的「食谱」小模块（入口卡片），作为食谱页的**唯一可见入口**（在不含三餐打卡的家庭下整体隐藏）。

食谱功能本身（`pages/recipe` 的录入、保存、解析预览、与首页三餐同步）完全复用，逻辑零改动。

```
                         改前
  首页 bottom-nav ──▶ 食谱页(pages/recipe)
  设置页            ✗ 无食谱入口

                         改后
  首页 bottom-nav ──✗ 移除食谱
  设置页「食谱」模块 ──▶ 食谱页(pages/recipe)  （仅 hasMealTasks 为 true 时显示）
```

## 2. 模块边界与改动点

### 2.1 首页 `pages/index`（移除入口）

- **`index.wxml`**：删除 `bottom-nav` 内 `wx:if="{{showRecipe}}"` 的食谱 `nav-cell`（含 `icon-recipe` 与「食谱」标签）。其余导航项（统计/钱包/项目设置/用户·设置）保持不变。
- **`index.ts`**：
  - 删除 `data` 中 `showRecipe: true` 字段（初始默认，已无意义）。
  - 在 `renderTasks()` 的 `setData` 中删除 `showRecipe: hasMealTasks(userId)` 绑定。
  - 保留 `renderTasks` 中其它逻辑（`showWallet`、`goalCount` 等）不受影响。
  - `hasMealTasks` 的 import 在 index.ts 中若无其它用途应一并移除（需确认首页其它位置是否引用；当前探查仅 `renderTasks` 使用）。

> 注：首页仍通过 `fetchWeeklyMenu` + `renderTasks` 把每餐内容同步到三餐打卡项，该链路**不动**，保证 AC6。

### 2.2 设置页 `pages/users`（新增模块）

- **`users.ts`**：
  - 从 `../../utils/data` 新增 import `hasMealTasks`。
  - 在 `data` 中新增 `showRecipe: false`。
  - 在页面加载/刷新（如 `onShow` 或现有 `loadXxx` 数据装配处）调用 `setData({ showRecipe: hasMealTasks(getCurrentUserId()) })`，使可见性随家庭配置实时生效（AC2/AC3）。
  - 新增跳转方法 `goRecipe()`，沿用现有 `goRewards` 写法：
    ```ts
    goRecipe() {
      wx.navigateTo({ url: '/pages/recipe/recipe' })
    }
    ```
- **`users.wxml`**：
  - 在现有分区中新增一个 `<view wx:if="{{showRecipe}}" class="section">` 作为「食谱」模块。
  - 分区内含 `section-title`（如「食谱」）与一个入口卡片/按钮（含 `icon-recipe` 与说明文案，例如「维护每周食谱，自动同步到三餐打卡」），点击 `bindtap="goRecipe"`。
  - 插入位置建议：置于「积分兑换」（管理员）分区之后、「家庭成员」之前，与「管理能力」归组；若当前用户非管理员且未开启积分兑换，仍可独立显示（食谱模块可见性仅由 `hasMealTasks` 决定，不依赖管理员身份）。
  - 推荐复用页面已有的 `user-row` / `link` / `icon` 样式，保持视觉一致，无需新增 wxss（除非入口卡片需要特殊样式）。

## 3. 技术选型与权衡

- **入口而非内嵌**：按需求确认，仅放入口卡片跳转现有食谱页。优点——改动面最小、复用成熟页面、无重复逻辑、易回退；代价——用户需多一次页面跳转。鉴于食谱为低频维护操作，该取舍合理。
- **可见性规则复用**：直接调用既有 `hasMealTasks(userId)`，与首页历史行为完全一致，避免引入新的配置开关，降低认知与维护成本。
- **清理死代码**：移除 `showRecipe` 后同步清理首页相关状态与绑定，避免遗留不可达分支（对应 AC5）。

## 4. 数据 / API / 安全

- 无新增数据字段、云函数或 API 调用。
- 食谱存储与读取仍走 `fetchWeeklyMenu` / `saveMenu`（既有云函数/集合），权限模型不变。
- 设置页新增入口不引入任何越权风险：跳转目标与首页原入口一致，且可见性与权限由既有逻辑保证。

## 5. 测试策略

- **手动验收（主要）**，按 EARS 标准逐项核对：
  - AC1：进入首页，确认底部导航无「食谱」入口，其余四项正常。
  - AC2：用配置了三餐打卡项目的家庭账号进入设置页，确认出现「食谱」模块且可点击。
  - AC3：用未配置三餐打卡项目的家庭账号（或临时移除三餐任务）进入设置页，确认「食谱」模块不显示。
  - AC4：点击设置页食谱入口，确认跳转到 `/pages/recipe/recipe` 且录入/保存/解析预览功能正常。
  - AC5：首页打卡、统计、转盘、其余导航项功能正常，无控制台报错；代码库中无残留的 `showRecipe` 引用。
  - AC6：在食谱页保存菜单后返回首页，确认三餐打卡项展示对应菜品（同步链路正常）。
- **静态检查**：`grep -rn "showRecipe"` 全仓应无残留引用；TypeScript 编译通过（`tsc`/IDE 无报错）。
- 无需新增单元测试（无新增纯函数逻辑）；如项目有 lint/构建流水线，需通过。

## 6. 风险与回退

- 风险低：纯 UI 入口调整，不影响数据存储与同步逻辑。
- 回退简单：git revert 即可恢复原首页入口与设置页状态。
