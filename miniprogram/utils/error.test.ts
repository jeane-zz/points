import {
  classify,
  toAppError,
  friendlyMessage,
  isAppError,
  makeAppError,
  reportError,
  toastError,
  type ErrorCode,
  type AppError,
} from './error'

// wx 在 jest.setup.js 中已是 jest.fn，但类型仍是官方 Wx 命名空间，
// 这里取带 mock 能力的别名，便于 .mockClear() / .mock.calls 断言。
const mockShowToast = wx.showToast as jest.Mock
const mockShowModal = wx.showModal as jest.Mock

// 避免 NO_FAMILY 分支的 showModal success 回调里访问到未桩的 wx.reLaunch
beforeAll(() => {
  ;(wx as unknown as { reLaunch: jest.Mock }).reLaunch = jest.fn()
})

describe('classify', () => {
  it('身份相关文案 → AUTH', () => {
    expect(classify('无法获取用户身份')).toBe('AUTH')
  })

  it('家庭相关文案 → NO_FAMILY', () => {
    expect(classify('尚未加入家庭')).toBe('NO_FAMILY')
    expect(classify('未指定家庭')).toBe('NO_FAMILY')
    expect(classify('无权访问该家庭')).toBe('NO_FAMILY')
    expect(classify('你并非该家庭围观者')).toBe('NO_FAMILY')
  })

  it('未知道具词 → UNKNOWN', () => {
    expect(classify('未知 action')).toBe('UNKNOWN')
    expect(classify('云函数执行失败')).toBe('UNKNOWN')
    expect(classify('')).toBe('UNKNOWN')
  })

  it('传输层文案 → NETWORK', () => {
    expect(classify('cloud.callFunction:fail')).toBe('NETWORK')
    expect(classify('request:fail network timeout')).toBe('NETWORK')
    expect(classify('invokeFunction error')).toBe('NETWORK')
  })

  it('其余业务友好中文 → BIZ', () => {
    expect(classify('已加入该家庭')).toBe('BIZ')
    expect(classify('仅管理员可操作')).toBe('BIZ')
  })
})

describe('toAppError', () => {
  it('已是 AppError 则原样返回', () => {
    const ae = makeAppError('BIZ', '已加入该家庭')
    expect(toAppError(ae)).toBe(ae)
  })

  it('字符串 → 文案即 message，code 经 classify', () => {
    const ae = toAppError('无法获取用户身份')
    expect(ae.code).toBe('AUTH')
    expect(ae.message).toBe('无法获取用户身份')
    expect(ae.cause).toBe('无法获取用户身份')
  })

  it('Error 对象 → message 取 e.message，未匹配文案按 BIZ', () => {
    const ae = toAppError(new Error('boom'))
    expect(ae.message).toBe('boom')
    expect(ae.code).toBe('BIZ')
  })

  it('带 message 的对象 → 取 message', () => {
    const ae = toAppError({ message: '出错了' })
    expect(ae.message).toBe('出错了')
  })

  it('null / undefined → 归一为 String', () => {
    expect(toAppError(null).message).toBe('null')
    expect(toAppError(undefined).message).toBe('undefined')
  })
})

describe('isAppError', () => {
  it('合法 AppError 返回 true', () => {
    expect(isAppError(makeAppError('BIZ', 'x'))).toBe(true)
  })

  it('非对象 / 缺字段返回 false', () => {
    expect(isAppError(null)).toBe(false)
    expect(isAppError('x')).toBe(false)
    expect(isAppError({ code: 'BIZ' })).toBe(false)
  })
})

describe('friendlyMessage', () => {
  it('BIZ / NO_FAMILY 直接返回服务端原文', () => {
    expect(friendlyMessage(makeAppError('BIZ', '已加入该家庭'))).toBe('已加入该家庭')
    expect(friendlyMessage(makeAppError('NO_FAMILY', '尚未加入家庭'))).toBe('尚未加入家庭')
  })

  it('NETWORK / AUTH / UNKNOWN 使用统一友好文案', () => {
    expect(friendlyMessage(makeAppError('NETWORK', 'x'))).toBe('网络不给力，请检查网络后重试')
    expect(friendlyMessage(makeAppError('AUTH', 'x'))).toBe('登录状态异常，请重新打开小程序')
    expect(friendlyMessage(makeAppError('UNKNOWN', 'x'))).toBe('出错了，请稍后重试')
  })
})

describe('toastError', () => {
  it('NO_FAMILY → 弹 modal 引导回家庭页', () => {
    mockShowModal.mockClear()
    mockShowToast.mockClear()
    toastError(makeAppError('NO_FAMILY', '尚未加入家庭'))
    expect(mockShowModal).toHaveBeenCalledTimes(1)
    expect(mockShowToast).not.toHaveBeenCalled()
  })

  it('NETWORK → icon:none 的 toast', () => {
    mockShowModal.mockClear()
    mockShowToast.mockClear()
    toastError(makeAppError('NETWORK', 'x'))
    expect(mockShowToast).toHaveBeenCalledTimes(1)
    expect(mockShowModal).not.toHaveBeenCalled()
    expect(mockShowToast.mock.calls[0][0]).toMatchObject({ icon: 'none' })
  })
})

describe('reportError', () => {
  it('NETWORK：控制台记录且弹 toast', () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {})
    mockShowToast.mockClear()
    reportError(makeAppError('NETWORK', 'x'))
    expect(spy).toHaveBeenCalledWith('[app-error]', 'NETWORK', 'x', '')
    expect(mockShowToast).toHaveBeenCalledTimes(1)
    spy.mockRestore()
  })

  it('NO_FAMILY：弹 modal', () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {})
    mockShowModal.mockClear()
    reportError(makeAppError('NO_FAMILY', '尚未加入家庭'))
    expect(mockShowModal).toHaveBeenCalledTimes(1)
    spy.mockRestore()
  })

  it('原始异常可直接传入并归一化', () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {})
    mockShowToast.mockClear()
    reportError(new Error('network timeout'))
    const logged = spy.mock.calls[0]
    expect((logged[1] as ErrorCode)).toBe('NETWORK')
    expect(mockShowToast).toHaveBeenCalledTimes(1)
    spy.mockRestore()
  })
})
