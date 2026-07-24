# 亲子积分打卡 · 微信小程序

基于 **云开发（CloudBase）** + **CloudBase AI ToolKit** 构建的亲子日常表现积分管理小程序，帮助家长与孩子共同记录每日打卡、累计积分、识别食谱，并通过互动话题与三分钟小游戏增进亲子互动。

[![Powered by CloudBase](https://7463-tcb-advanced-a656fc-1257967285.tcb.qcloud.la/mcp/powered-by-cloudbase-badge.svg)](https://github.com/TencentCloudBase/CloudBase-AI-ToolKit)

> 本项目基于 [**CloudBase AI ToolKit**](https://github.com/TencentCloudBase/CloudBase-AI-ToolKit) 开发，支持 AI 生成全栈代码、一键部署至腾讯云开发（免服务器）、智能日志修复。

---

## 一、项目简介

这是一款面向家庭场景的「小朋友日常表现积分表」小程序。家庭成员（家长与孩子）在统一家庭空间内完成每日打卡项目，系统自动累计积分，并提供统计、食谱识别、兑换奖励、互动话题与亲子小游戏等能力。

核心设计目标：

- **低门槛打卡**：积分项目默认 1 分，一键完成 / 取消，孩子也能独立操作。
- **家庭共享**：以「家庭」为单元共享积分项目与成员，支持多人协作。
- **智能识别**：利用 OCR 能力识别每周食谱，自动对应到当周每天的早 / 午 / 晚饭。
- **正向激励**：随机鼓励话术 + 积分兑换奖励，强化孩子行为习惯。

---

## 二、核心功能

### 1. 积分打卡（checkin）
- 内置默认打卡项目：按时起床、按时上学（自动跳过节假日）、早饭 / 午饭 / 晚饭（按食谱识别）、学习打卡、运动打卡、刷牙、按时睡觉等。
- 支持自定义项目，最多添加 6 个。
- 每个项目默认计 1 分，可配置分值与减分项。
- 打卡记录写入家庭空间，家长与孩子共享。

### 2. 微信用户个人打卡（users / tasks）
- 首页底部提供「个人打卡」入口，进入独立的个人打卡页。
- 常规项目：早起、早睡、洗漱、刷牙、洗澡、喝水（可多次）、望远（可多次）、读书、运动、每小时起身活动、放空、无电子时光、制定一日计划、复盘一日等。
- 自定义打卡项目（如整理、打扫、家务），支持自定义分类标签与颜色。
- 已完成事项以**时间轴 + 分类色点**呈现，点击查看详情；支持周视图 / 月视图 / 历史记录。

### 3. 积分统计（statistics / history）
- 每日、每周、每月积分统计。
- 历史记录回溯，支持日期选择（范围为当天及之前一年）。

### 4. 食谱识别（recipe + ocr 云函数）
- 每周识别一次，识别结果对应到当周每天。
- 通过 OCR 云函数识别食谱图片，自动解析早 / 午 / 晚饭。
- 识别失败与额度不足统一走错误提示，不再弹出原始 `errMsg`。

### 5. 积分提醒
- 每天晚上 8:30 提醒进行积分记录操作（订阅消息 / 本地提醒）。

### 6. 鼓励话术
- 打卡完成时随机展示简短鼓励话术（中文或英文，共 20 种）。

### 7. 家庭与角色（family / join / landing）
- 家庭为共享单元，支持创建家庭、加入家庭（邀请码）。
- 角色：
  - **管理员**：可设置打卡项目、管理成员与权限。
  - **普通用户**：仅可操作项目完成状态、增删自定义项目。

### 8. 积分钱包与奖励（wallet / rewards）
- 积分累计可视化（钱包页）。
- 积分兑换奖励，激励孩子持续打卡。

### 9. 互动话题 + 三分钟小游戏（index / mini-game 组件）
- **互动话题**：幸运大转盘随机抽取睡前话题，促进亲子交流。
- **三分钟小游戏**：50 个预设亲子游戏（动作指令 / 反应挑战 / 表达表演 / 想象力 / 计数观察五大类），点击即玩，内置 3 分钟倒计时与震动反馈，完全本地化运行。

### 10. 统一错误处理（error.ts）
- 新增 `miniprogram/utils/error.ts`，对错误进行分类（`NETWORK` / `AUTH` / `NO_FAMILY` / `BIZ` / `UNKNOWN`）。
- 提供 `reportError` / `toastError` / `friendlyMessage` 统一提示：
  - 网络错误 → 友好提示「网络不给力，请检查网络后重试」。
  - 无家庭态触发家庭读写 → 弹 modal 引导「去家庭页」。
  - 业务校验失败 → 直接展示服务端原文文案。
- 全局兜底：未捕获的 Promise rejection 经 `wx.onUnhandledRejection` 收敛到 `reportError`，杜绝静默失败。
- 配套 19 个 jest 单元用例（共 51 用例全绿）。

---

## 三、技术架构

```
miniprogram-points/
├── miniprogram/                # 小程序前端（TypeScript）
│   ├── app.ts                  # 全局逻辑 + 错误兜底（onUnhandledRejection）
│   ├── app.json               # 页面注册、自定义导航栏
│   ├── pages/                 # 各业务页面（14 个）
│   │   ├── index/            # 首页（打卡 + 互动话题 + 小游戏入口）
│   │   ├── checkin/          # 积分打卡
│   │   ├── users/            # 微信用户个人打卡（时间轴）
│   │   ├── tasks/            # 个人打卡周/月视图
│   │   ├── statistics/       # 积分统计
│   │   ├── history/          # 历史记录
│   │   ├── recipe/           # 食谱识别
│   │   ├── family/           # 家庭管理
│   │   ├── join/             # 加入家庭
│   │   ├── landing/          # 落地/引导
│   │   ├── wallet/           # 积分钱包
│   │   ├── logs/             # 操作日志
│   │   ├── guide/            # 使用引导
│   │   └── settings（checkin/settings）
│   ├── components/           # 自定义组件（navigation-bar / guide-fab / mini-game 等）
│   └── utils/               # cloud.ts（云调用）、data.ts（数据层）、error.ts（错误处理）
├── cloudfunctions/            # 云函数
│   ├── db/                   # 数据库读写代理
│   └── ocr/                  # 食谱图片 OCR 识别
├── specs/                     # 需求与实施计划（含 error-handling 方案）
├── docs/                      # 补充文档
├── cloudbaserc.json          # CloudBase 部署配置
├── project.config.json       # 微信开发者工具项目配置
├── jest.config.js            # 单元测试配置
└── tsconfig.json            # TypeScript 配置
```

### 技术栈
- **前端**：微信小程序原生 + TypeScript + glass-easel 组件框架
- **后端**：CloudBase 云开发（云函数 `db` / `ocr`、云数据库、云存储）
- **测试**：Jest（纯函数与错误处理单元用例）
- **部署**：CloudBase 云开发一键部署（静态托管 + 云函数）

---

## 四、本地开发与测试

```bash
# 安装依赖
npm install

# 运行单元测试
npx jest --no-coverage

# 类型检查
npx tsc --noEmit
```

在**微信开发者工具**中打开本项目根目录（`project.config.json` 所在目录）即可预览与调试。

---

## 五、部署

通过 CloudBase AI ToolKit 部署：

- 云函数（`db` / `ocr`）使用 `manageFunctions` 部署。
- 前端静态资源使用 CloudBase 静态托管 / CloudApp 部署。

部署后控制台入口：<https://tcb.cloud.tencent.com/dev>

---

## 六、相关文档

- `需求.md`：原始需求（积分表、统计、食谱识别、提醒、角色）
- `需求-微信用户.md`：个人打卡模块需求
- `需求-game.md`：三分钟小游戏模块需求
- `specs/error-handling/`：统一错误处理方案（设计 / 需求 / 任务）
- `docs/`：其他补充文档
