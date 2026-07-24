---
name: figma-design
description: "当用户提供 Figma 链接、设计稿截图或要求根据设计图生成小程序页面代码时使用此 skill。支持从设计稿中提取设计规范（颜色、字体、间距、圆角、阴影），识别组件类型并映射到小程序 WXML/WXSS 实现。在 AI 无法直接访问 Figma API 时，通过截图分析和设计规范描述完成设计到代码的转换。"
---

# Figma / Design — 设计稿转小程序代码

## Overview

本 skill 用于将 Figma 设计稿或设计截图转换为微信小程序页面代码（WXML + WXSS）。当 AI 无法直接调用 Figma API 时，通过用户提供的截图和规格描述，完成设计到代码的还原。

## 工作流程

```
设计输入 ──→ 规范提取 ──→ 组件映射 ──→ 代码生成 ──→ 校对优化
  │              │            │            │            │
  ▼              ▼            ▼            ▼            ▼
Figma链接    颜色/字体    识别组件    输出代码    与设计稿
 或截图      间距/圆角    WXML映射   WXML+WXSS   逐项对比
```

## Step 1: 接收设计输入

### 1.1 Figma 链接
当用户提供 Figma 链接时：
1. 确认是否提供 Figma 访问令牌（推荐但不强制）
2. 如果有令牌，尝试通过 Figma API 获取设计数据
3. 如果无令牌或 API 不可用，要求用户提供设计截图

### 1.2 设计截图
当用户提供截图时，按以下优先级分析：
1. **整体布局** — 页面结构、区块划分
2. **组件列表** — 卡片、列表、按钮、输入框等
3. **样式细节** — 从截图取色值、估算间距和字号

### 1.3 设计规范描述
如果用户以文字描述设计规范，提取并结构化存储：
- 颜色方案（主色、辅色、背景、文字）
- 字体系统（字号、字重、行高）
- 间距系统（padding、margin、gap）
- 圆角和阴影参数

## Step 2: 提取设计规范

参照 `references/design-spec-extraction.md`，按以下维度提取：

### 页面结构
- 导航栏 / 标题栏
- 内容区域（可滚动 / 固定）
- 底部操作栏（如有）
- 弹窗 / 浮层（如有）

### 样式 Token
- 色板：主色、辅助色、背景色、边框色、文字色
- 字号阶梯：标题 / 正文 / 辅助文字
- 间距系统：页面边距、卡片内边距、元素间距
- 圆角：大圆角卡片 / 小圆角按钮 / 圆形头像
- 阴影：卡片阴影层级

### 交互状态
对每个可交互元素，确认以下状态：
| 状态 | 视觉表现 |
|------|---------|
| 默认 | 正常样式 |
| 点击/激活 | 背景变暗、缩放、边框变色 |
| 禁用 | 灰色、半透明 |
| 加载 | loading 动画 |
| 空数据 | 空状态插图 |

## Step 3: 组件识别与映射

参照 `references/design-spec-extraction.md` 中的组件映射表，将设计组件识别后映射为小程序实现。

### 常见组件实现模板

**卡片 (Card)**
```xml
<view class="card">
  <view class="card-header">标题</view>
  <view class="card-body">内容</view>
</view>
```
```css
.card {
  background: #fff;
  border-radius: 16rpx;
  padding: 24rpx;
  margin: 0 32rpx 16rpx;
  box-shadow: 0 2rpx 8rpx rgba(0,0,0,0.08);
}
```

**列表项 (List Item)**
```xml
<view class="list-item" wx:for="{{list}}" wx:key="id">
  <view class="item-left">...</view>
  <view class="item-right">></view>
</view>
```
```css
.list-item {
  display: flex;
  align-items: center;
  padding: 28rpx 32rpx;
  border-bottom: 1rpx solid #f0f0f0;
}
```

## Step 4: 样式映射

将 Figma 中的视觉属性映射为 WXSS 属性，参照 `references/wxss-mapping.md`。

关键注意点：
- Figma 的 `px` 值需 ×2 转换为 `rpx`（基于 375px 设计稿）
- 小程序基础库版本影响 `box-shadow` 等 CSS 属性支持
- 渐变、复杂阴影可能需降级方案

## Step 5: 代码生成

### 生成顺序
1. **WXSS 变量定义** — 将设计 token 定义为 CSS 变量
2. **WXML 结构** — 先骨架后细节，保持语义化
3. **WXSS 样式** — 按区块组织，自上而下
4. **TS 数据与交互** — 定义 data 和事件处理

### 代码规范
- 类的命名使用 BEM 风格：`block__element--modifier`
- 颜色、字号等使用已定义的 CSS 变量
- 布局优先使用 flexbox
- 图片使用 mode="aspectFill" 等自适应模式

### 生成后校对
生成代码后与设计稿逐项对比：
- [ ] 颜色值与设计稿一致
- [ ] 字号、字重、行高匹配
- [ ] 间距（padding/margin/gap）匹配
- [ ] 圆角值匹配
- [ ] 阴影效果匹配
- [ ] 各状态样式完整
- [ ] 空状态/错误状态已处理

## 与 ui-design skill 的协作

本 skill 与 `ui-design` skill 配合使用：
- `ui-design` 负责从零设计视觉方案（配色、排版、布局策略）
- `figma-design` 负责将已有设计稿还原为代码（设计转实现）

当任务已有明确设计稿时，优先使用本 skill；当需要从零创意设计时，优先使用 `ui-design`。

## 常见问题处理

### Q: 设计稿包含动画？
A: 小程序使用 `wx.createAnimation()` 或 CSS `transition`。注意性能，复杂动画考虑 `CSS animation` + `will-change`。

### Q: 设计稿中的图标？
A: 使用 iconfont 或 SVG（image 标签）。推荐将常用图标以组件形式封装。

### Q: 设计稿有多个状态/页面？
A: 逐页还原，确保导航逻辑和状态切换正确。先完成静态页面，再补充交互逻辑。

### Q: Figma auto layout 如何映射？
A: Auto layout → Flexbox。方向（horizontal → flex-direction: row, vertical → column）、gap → margin / gap 属性、padding → padding。
