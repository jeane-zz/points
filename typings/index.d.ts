/// <reference path="./types/index.d.ts" />

interface IAppOption {
  globalData: {
    userInfo?: WechatMiniprogram.UserInfo,
  }
  userInfoReadyCallback?: WechatMiniprogram.GetUserInfoSuccessCallback,
  // config 就绪信号：bootstrap 或家庭页进入后 resolve；页面 onShow 等它再加载
  ready: Promise<void>
  _resolveReady: () => void
  _pendingInviteCode: string
  markReady(): void
  bootstrap(): void
  setupUpdateManager(): void
}