# 设计稿属性到 WXSS 映射表

## 颜色

```css
/* 从 Figma 取色 → WXSS */
/* Figma Hex: #FF6B6B, Opacity: 100% → */
color: #FF6B6B;
background-color: #FF6B6B;

/* Figma 渐变 Linear Gradient → */
background: linear-gradient(135deg, #FF6B6B 0%, #FF9A9E 100%);

/* Figma Opacity → rgba */
color: rgba(255, 107, 107, 0.6);
```

## 圆角 (Border Radius)

```css
/* Figma Corner Radius */
/* 4px → */ border-radius: 4rpx;
/* 8px → */ border-radius: 8rpx;
/* 50% / 圆形 → */ border-radius: 50%;
/* 左上8 右上0 右下8 左下0 → */ border-radius: 8rpx 0 8rpx 0;
```

## 阴影 (Drop Shadow / Inner Shadow)

```css
/* Figma Shadow: x=0, y=2, blur=8, color=#000 10% → */
box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.1);

/* Figma Shadow: x=0, y=4, blur=12, color=#000 15% → */
box-shadow: 0 4rpx 12rpx rgba(0, 0, 0, 0.15);
```

**注意**：小程序基础库 3.0+ 才支持 `box-shadow`，低版本需用伪元素 + border 模拟阴影效果。

## 字体与排版

```css
/* Figma Text Style */
/* font-size: 16px, line-height: 24px, font-weight: 600 → */
font-size: 32rpx;
line-height: 48rpx;
font-weight: 600;

/* 常用字号映射 (Figma px → rpx，2x 缩放) */
/* 12px → 24rpx  (辅助文字) */
/* 14px → 28rpx  (正文) */
/* 16px → 32rpx  (标题) */
/* 18px → 36rpx  (大标题) */
/* 20px → 40rpx  (页面标题) */
```

## 间距 (Spacing)

```css
/* Figma Auto Layout gap/padding → WXSS */
/* Horizontal padding: 16px → */
padding: 0 32rpx;

/* Vertical padding: 12px → */
padding: 24rpx 0;

/* Gap between items: 8px → */
margin-bottom: 16rpx; /* 单个方向 */
/* 或 flex gap: 16rpx; (基础库 2.7.0+) */
```

## 边框

```css
/* Figma Stroke */
/* Solid, 1px, #E5E5E5 → */
border: 2rpx solid #E5E5E5;

/* Bottom border only → */
border-bottom: 2rpx solid #E5E5E5;
```

## 变换

```css
/* Figma Rotation: 45deg → */
transform: rotate(45deg);

/* Figma Scale: 0.8 → */
transform: scale(0.8);
```

## 常用设计 Token 变量命名

建议将提取的设计 token 定义为 CSS 变量或 Less/Sass 变量：

```css
/* 颜色 */
--color-primary: #FF6B6B;
--color-bg: #F5F5F5;
--color-text-primary: #333333;
--color-text-secondary: #999999;
--color-border: #E5E5E5;

/* 字号 */
--font-size-sm: 24rpx;
--font-size-md: 28rpx;
--font-size-lg: 32rpx;
--font-size-xl: 36rpx;

/* 间距 */
--spacing-xs: 8rpx;
--spacing-sm: 16rpx;
--spacing-md: 24rpx;
--spacing-lg: 32rpx;
--spacing-xl: 48rpx;

/* 圆角 */
--radius-sm: 8rpx;
--radius-md: 12rpx;
--radius-lg: 16rpx;
--radius-round: 50%;
```
