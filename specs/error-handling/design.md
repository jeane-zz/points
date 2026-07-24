# 系统错误处理方案 — 设计

## 架构与模块边界 (Architecture)

```
调用方(page) ──callDb/recognizeImage──▶ wx.cloud.callFunction
        │                                      │
        │ (reject AppError)                    │ (ok:false / fail)
        ▼                                      ▼
   utils/error.ts  ── toastError / reportError ──▶ 用户提示(toast / modal)
        ▲
        │ (normalize)
   wx.onUnhandledRejection / App.onError  ──▶ reportError (全局兜底)
```

- **错误分类在「前端」完成**：云函数 `db/index.js` 不改。其 `fail(error)` 返回的纯文本中文，由 `utils/error.ts` 的规则映射到 `ErrorCode`。
- **唯一错误出口**：页面/工具统一调用 `toastError(e)` 或 `reportError(e)`；不再出现 `console.error` 后无提示、或各页面手写不一致 toast 的情况。
- **全局兜底**：在 `app.ts` 注册 `wx.onUnhandledRejection`，把未处理 rejection 也收敛到 `reportError`，消除静默失败。

## 新模块：`miniprogram/utils/error.ts`

### 错误模型

```ts
export type ErrorCode = 'NETWORK' | 'AUTH' | 'NO_FAMILY' | 'BIZ' | 'UNKNOWN'

export interface AppError {
  code: ErrorCode
  message: string      // 用于展示的文案（BIZ 即服务端原文）
  cause?: unknown      // 原始错误，便于 DevTools 排查
}
```

### 分类规则 `classify(message: string): ErrorCode`

匹配顺序（命中即返回）：

1. `AUTH` — 包含 `无法获取用户身份`
2. `NO_FAMILY` — 包含 `尚未加入家庭` | `未指定家庭` | `无权访问该家庭` | `你并非该家庭围观者`
3. `UNKNOWN` — 空字符串，或包含 `未知 action` | `云函数执行失败`
4. `NETWORK` — 匹配 `/cloud\.callFunction|network|timeout|request:fail|invokeFunction/i`（覆盖 `wx.cloud.callFunction` 传输失败与 `ocr.ts` 未捕获的传输失败）
5. 其余（业务校验中文文案，如 `已加入该家庭` / `仅管理员可操作`）→ `BIZ`

> 说明：服务端业务文案均为友好中文，"其余默认 BIZ 并展示原文"即可；`UNKNOWN` 仅用于真正异常的服务端消息，开发期可由 `console.error` 看到原始值。

### 归一化与构造

```ts
export function isAppError(e: unknown): e is AppError
export function makeAppError(code: ErrorCode, message: string, cause?: unknown): AppError
export function toAppError(e: unknown): AppError
  // 已是 AppError → 原样返回
  // 否则取 (e as any).message||String(e)，按 classify 得到 code，原 message 保留
```

### 友好文案与提示

```ts
const FRIENDLY: Partial<Record<ErrorCode, string>> = {
  NETWORK: '网络不给力，请检查网络后重试',
  AUTH: '登录状态异常，请重新打开小程序',
  UNKNOWN: '出错了，请稍后重试',
}

export function friendlyMessage(e: unknown): string {
  const ae = toAppError(e)
  if (ae.code === 'BIZ' || ae.code === 'NO_FAMILY') return ae.message  // NO_FAMILY 由 modal 使用
  return FRIENDLY[ae.code] || ae.message
}

export function toastError(e: unknown): void {
  const ae = toAppError(e)
  if (ae.code === 'NO_FAMILY') {
    wx.showModal({
      title: '提示',
      content: '请先加入或创建一个家庭',
      confirmText: '去家庭页',
      success: (r) => { if (r.confirm) wx.reLaunch({ url: '/pages/family/family' }) },
    })
    return
  }
  wx.showToast({ title: friendlyMessage(ae), icon: 'none' })
}

// 记录 + 提示：页面 catch、全局兜底都用它
export function reportError(e: unknown): void {
  const ae = toAppError(e)
  console.error('[app-error]', ae.code, ae.message, ae.cause ?? '')
  toastError(ae)
}
```

## 改造 `miniprogram/utils/cloud.ts` 的 `callDb`

保持签名 `callDb<T>(action, payload): Promise<T>`，仅改变 reject 形态：

```ts
import { makeAppError, toAppError } from './error'

export function callDb<T>(action: string, payload: Record<string, unknown> = {}): Promise<T> {
  return new Promise((resolve, reject) => {
    wx.cloud.callFunction({
      name: 'db',
      data: Object.assign({ action }, payload),
      success: (res) => {
        const result = res.result as { ok?: boolean; data?: T; error?: string } | undefined
        if (result && result.ok) {
          resolve(result.data as T)
        } else {
          reject(toAppError((result && result.error) || '请求失败'))
        }
      },
      fail: (err) => reject(makeAppError('NETWORK', (err && err.errMsg) || '网络错误', err)),
    })
  })
}
```

- `!ok` → `toAppError` 得到带 `code` 的 `AppError`（业务文案保留在 `message`）。
- 传输 `fail` → 显式 `NETWORK` 的 `AppError`。
- 因 `Promise` 的 reject 类型为 `any`，既有 `catch ((e) => ...)` 读取 `e.message` 仍可用（R8）。

## 全局兜底：`miniprogram/app.ts`

在 `onLaunch`/`bootstrap` 中注册一次：

```ts
wx.onUnhandledRejection((res: WechatMiniprogram.OnUnhandledRejectionCallbackResult) => {
  reportError(res.reason)
})
```

`App({ onError(msg) { console.error('[global-error]', msg) } })` 保留既有的全局 JS 错误记录（可选补充 `reportError` 不畅）。`reportError` 内部已做归一化，reason 为 `string`/`Error`/`AppError` 均安全。

## catch 站点收敛（消除静默失败）

约定：**任何 `callDb`/`recognizeImage` 的 `catch` 都必须调用 `reportError(e)` 或 `toastError(e)`**；不允许仅 `console.error` 不提示。

- `utils/data.ts` 的 `pushConfig`：
  原 `.catch((e) => { wx.showToast({ title: '同步失败' }); console.error(...) })`
  改为 `.catch(reportError)` —— 展示服务端真实原因（如 `仅家庭成员可操作`），不再千篇一律"同步失败"。
- 页面侧既有 `catch` 站点（按 grep 命中）：`index`、`checkin`、`checkin/settings`、`family`、`landing`、`users`、`recipe`、`join`、`wallet`、`history`、`tasks`、`statistics`。将其中的"仅 console.error"或"showToast(e.errMsg)"统一替换为 `reportError(e)` / `toastError(e)`。涉及写操作（打卡、保存食谱、兑换、加入申请、改名等）优先级最高；纯读取失败同理由 `reportError` 兜底。

> `ocr.ts` 本身不改（其抛出的已是友好中文，落入 `BIZ`）；仅其调用站点改走 `reportError`。

## 测试策略 (Testing)

- **类型检查**：`npx tsc --noEmit` 通过（既有 3 个 `getWindowInfo`/`getDeviceInfo` 预存错误除外，与本方案无关）。
- **单元（逻辑可测）**：`classify` / `toAppError` / `friendlyMessage` 用 `jest` 覆盖各 code 分支（AUTH / NO_FAMILY / NETWORK / BIZ / UNKNOWN）与"已是 AppError 原样返回"、"裸 string 归一化"等。
- **手动 DevTools 校验（无法 headless）**：
  1. 断网后触发任意云调用 → 提示"网络不给力…"。
  2. 在围观家庭触发写操作（或清掉家庭成员态后触发家庭读写）→ 弹 modal"请先加入或创建一个家庭"且"去家庭页"可跳转。
  3. 触发一个业务校验（如重复加入家庭）→ 弹出服务端原文 `已加入该家庭`。
  4. 在某页 catch 处故意 `throw new Promise(()=>{})` 不处理 → 全局兜底仍弹 toast，DevTools 控制台可见 `[app-error]` 记录。

## 风险与权衡 (Trade-offs)

- **前端做分类**依赖云函数 `fail` 文案稳定；若文案变更，部分错误可能被误标 `BIZ`。缓解：开发期 `console.error` 保留原始值，便于发现；后续如需健壮可升级为云侧 `fail(code, msg)`（本次不做）。
- **`NO_FAMILY` 用 modal 而非静默跳转**：避免用户困惑，且可由用户取消。若你更希望静默 `reLaunch`，可在实现时改 `toastError`。
- 不改云函数、不引入重试/loading，范围收敛、风险低、可独立发布。
