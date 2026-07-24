# 实施计划 (Implementation Plan)

- [x] 1. 新增 `miniprogram/utils/error.ts`：错误模型与分类
  - 定义 `ErrorCode`、`AppError` 接口
  - 实现 `classify(message)`：AUTH / NO_FAMILY / UNKNOWN / NETWORK / BIZ 匹配规则
  - 实现 `makeAppError`、`toAppError`、`isAppError`
  - _Requirement: 1, 2, 3

- [x] 2. 实现统一提示 helper
  - `FRIENDLY` 文案映射 NETWORK / AUTH / UNKNOWN
  - `friendlyMessage(e)`：BIZ/NO_FAMILY 用原文，其余用 FRIENDLY
  - `toastError(e)`：NO_FAMILY 弹 modal 并"去家庭页" reLaunch；其余 `wx.showToast`（`icon:'none'`）
  - `reportError(e)`：`console.error('[app-error]', ...)` + `toastError`
  - _Requirement: 4, 6

- [x] 3. 改造 `miniprogram/utils/cloud.ts` 的 `callDb`
  - `!ok` 时 `reject(toAppError(result.error || '请求失败'))`
  - 传输 `fail` 时 `reject(makeAppError('NETWORK', err.errMsg || '网络错误', err))`
  - 保持 `Promise<T>` 签名与 `e.message` 兼容
  - _Requirement: 2, 3, 8

- [x] 4. 全局兜底接入 `miniprogram/app.ts`
  - `onLaunch`/`bootstrap` 注册 `wx.onUnhandledRejection((res) => reportError(res.reason))`
  - 保留/补充 `App.onError` 记录
  - _Requirement: 5

- [x] 5. 收敛 `utils/data.ts` 的 `pushConfig`
  - `.catch` 由"固定'同步失败' + console.error"改为 `.catch(reportError)`，展示服务端真实原因
  - _Requirement: 7

- [x] 6. 页面 catch 站点统一改用 `reportError` / `toastError`
  - 涉及文件：`index`、`checkin`、`checkin/settings`、`family`、`landing`、`users`、`recipe`、`join`、`wallet`、`history`、`tasks`、`statistics`
  - 写操作（打卡/存食谱/兑换/加入/改名等）优先；读取失败同样兜底
  - 替换"仅 console.error"与"showToast(e.errMsg)"为统一 helper
  - `ocr.ts` 调用站点一并改走 `reportError`（ocr.ts 本身不动）
  - _Requirement: 4, 5, 7

- [x] 7. 单元与类型检查
  - 为 `classify` / `toAppError` / `friendlyMessage` 补 jest 用例（覆盖 5 类 code + 归一化边界）
  - 运行 `npx tsc --noEmit`，确认本方案文件 0 错误（既有 3 个 `getWindowInfo`/`getDeviceInfo` 预存错误除外）
  - _Requirement: 1, 2, 3, 8

- [ ] 8. 手动 DevTools 验收清单（无法 headless，列项供你验证）
  - 断网 → "网络不给力…"
  - 无家庭态触发家庭读写 → modal 引导回家庭页
  - 业务校验（如重复加入）→ 原服务端文案
  - 未处理 rejection → 全局兜底弹 toast + 控制台 `[app-error]`
  - _Requirement: 4, 5, 6
