/** 微信基础库 2.20.1+ 窗口信息 */
interface WindowInfo {
  pixelRatio: number
  screenWidth: number
  screenHeight: number
  windowWidth: number
  windowHeight: number
  statusBarHeight: number
  safeArea: { left: number; right: number; top: number; bottom: number; width: number }
  screenTop: number
}

/** 微信基础库 2.20.1+ 设备信息 */
interface DeviceInfo {
  benchmarkLevel: number
  brand: string
  cpuType: string
  deviceAbi: string
  memorySize: string
  model: string
  platform: string
  system: string
}

declare namespace WechatMiniprogram {
  interface Wx {
    /** [wx.getWindowInfo()](https://developers.weixin.qq.com/miniprogram/dev/api/base/system/system-info/wx.getWindowInfo.html) — 基础库 2.20.1+ */
    getWindowInfo(): WindowInfo
    /** [wx.getDeviceInfo()](https://developers.weixin.qq.com/miniprogram/dev/api/base/system/system-info/wx.getDeviceInfo.html) — 基础库 2.20.1+ */
    getDeviceInfo(): DeviceInfo
  }
}
