// Jest 全局桩：单元测试不依赖真实微信运行环境。
// 仅 stub 被测试纯函数触及的 wx API（本地存储读取、云函数调用）。
const noop = () => {}

global.wx = {
  getStorageSync: jest.fn(() => undefined),
  setStorageSync: jest.fn(noop),
  removeStorageSync: jest.fn(noop),
  getStorageInfoSync: jest.fn(() => ({ keys: [] })),
  showToast: jest.fn(noop),
  showModal: jest.fn(noop),
  cloud: {
    callFunction: jest.fn(noop),
    init: jest.fn(noop),
  },
}
