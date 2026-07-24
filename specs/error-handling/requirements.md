# 系统错误处理方案 — 需求

## 问题背景 (Problem)

当前小程序的错误处理存在以下问题：

1. **云函数契约**：`cloudfunctions/db/index.js` 已有干净的 `ok(data)` / `fail(error)` 结构，顶层 `try/catch` 也会把意外异常转成 `fail(...)`。但 `fail` 只返回纯文本 `error`，**没有错误码**，前端无法按错误类型分流（如"未加入家庭"应引导回家庭页）。
2. **前端调用层**：`miniprogram/utils/cloud.ts` 的 `callDb` 在 `!ok` 时 reject `Error(result.error)`、传输失败时 reject `Error(err.errMsg||'网络错误')`。消息能传到调用方，但**没有统一分类、没有全局兜底、没有统一的用户提示**。
3. **提示不一致 / 静默失败**：部分页面的 `.catch` 直接 `console.error` 不弹 toast（用户无感知，数据可能没保存成功）；部分页面弹 toast 但文案不一致；`pushConfig` 虽弹了"同步失败"但所有写失败都显示同一句，丢失了服务端的具体原因。

**目标**：在前端建立一套"结构化错误 → 分类 → 统一友好提示 → 必要时导航"的处理方案，并加全局兜底，杜绝静默失败。云函数保持现状（错误分类在**前端**依据已知的 `error` 文本映射完成，详见设计）。

## 范围 (Scope)

- **纳入**：
  - 前端错误模型（含错误码分类）。
  - `callDb` 改造为 reject 结构化 `AppError`（带 `code`）。
  - 统一用户提示 helper（`toastError` / `reportError`）。
  - 全局未捕获兜底（`wx.onUnhandledRejection` / `App.onError`）。
  - 特定错误的分流：如 `NO_FAMILY` 引导回家庭页。
  - 既有 catch 站点收敛到统一 helper（消除静默失败）。
- **不纳入（本次）**：
  - 云函数改动（不加云侧错误码、不加服务端 `console.error`）—— 分类在前端做。
  - 请求重试、网络离线检测、按钮 loading/禁用防重复提交（用户未选此痛点）。
  - 崩溃/白屏专项（全局兜底顺带覆盖，非重点）。

## 用户故事 (User Stories)

- 作为用户，操作失败时（保存/打卡/兑换等）应能**看到明确、友好的提示**，而不是无任何反应或看到技术报错。
- 作为用户，当因为"尚未加入家庭/无权访问"导致失败时，应被**引导去家庭页**而非卡住。
- 作为用户，遇到网络问题时，提示应为"网络不给力，请稍后重试"而非原始 `errMsg`。
- 作为开发者，未捕获的 Promise 异常应有**全局兜底**记录并提示，避免静默失败。

## 错误码分类 (Error Taxonomy)

前端定义如下 `ErrorCode`（枚举），依据云函数返回的 `error` 文本映射：

| code | 含义 | 前端处理 |
|------|------|----------|
| `NETWORK` | 云函数调用传输失败（`wx.cloud.callFunction` 的 fail） | 友好文案："网络不给力，请检查网络后重试" |
| `AUTH` | 无法获取用户身份（`fail('无法获取用户身份')`） | 友好文案 + 建议重启小程序 |
| `NO_FAMILY` | 尚未加入/未指定/无权访问家庭（`尚未加入家庭`/`未指定家庭`/`无权访问该家庭`/`你并非该家庭围观者`） | 弹 modal："请先加入或创建一个家庭" + 去家庭页按钮 |
| `BIZ` | 业务校验失败（如 `已加入该家庭`/`仅管理员可操作`/`最多添加 20 个`） | 直接展示服务端返回的友好中文文案 |
| `UNKNOWN` | 其它 / 响应结构异常 / 未知 action | 友好文案："出错了，请稍后重试" + 记录 |

> 说明：云函数 `fail` 文案是稳定的中文，前端用**子串/正则匹配**将其映射到上述 code。若日后希望更健壮，可改为云侧 `fail(code, msg)`，但本次不改云函数。

## 验收标准 (Acceptance Criteria — EARS)

- **R1 错误模型**：当系统构造一个错误时，错误对象应携带 `code`（上述枚举之一）、`message`（用于展示的文案）、可选 `cause`。
- **R2 调用层分类**：当 `callDb` 收到云函数 `ok:false` 的响应时，系统应将 reject 值构造为 `AppError`，其 `code` 由响应中的 `error` 文本按分类规则映射得到，`message` 取该 `error` 文本。
- **R3 传输失败分类**：当 `wx.cloud.callFunction` 触发 `fail` 时，系统应 reject 一个 `code` 为 `NETWORK` 的 `AppError`。
- **R4 统一提示 helper**：当用户层需要提示错误时，调用 `toastError(e)` 应弹出 `icon:'none'` 的 toast，文案为 `friendlyMessage(e)` 的结果（`NETWORK`/`AUTH`/`UNKNOWN` 用统一友好文案；`BIZ` 用服务端原文；`NO_FAMILY` 由 R6 处理）。
- **R5 全局兜底**：当发生未捕获的 Promise rejection 或全局 JS 错误时，系统应通过 `reportError` 记录并在非 `NO_FAMILY` 情况下给出 toast，避免静默失败。
- **R6 无家庭分流**：当错误 `code` 为 `NO_FAMILY` 时，系统应通过 `wx.showModal` 提示"请先加入或创建一个家庭"，并提供"去家庭页"按钮执行 `wx.reLaunch('/pages/family/family')`；取消则仅关闭 modal。
- **R7 消除静默失败**：当页面中存在 `.catch` 处理云调用错误时，系统不应再出现"仅 `console.error` 而不提示用户"的站点；既有 `data.ts` 的 `pushConfig` 应改为携带服务端具体原因（`message`）而非固定"同步失败"。
- **R8 兼容性**：当既有调用方读取 `e.message` 时，因 `AppError` 仍暴露 `message` 字段，既有读取方式应继续可用，不破坏现有页面逻辑。

## 非目标 / 约束 (Non-goals & Constraints)

- 不修改云函数 `db/index.js`（错误码分类在前端完成）。
- 不做重试、离线检测、按钮 loading/禁用（非本次痛点）。
- 不引入第三方错误监控 SDK；仅用 `console.error` 记录，便于 DevTools 调试。
- 改动须通过 `tsc --noEmit` 类型检查（既有 3 个 `getWindowInfo`/`getDeviceInfo` 预存错误除外，与本方案无关）。
