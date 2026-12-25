import { speak, stopTts } from './tts'

it('切音或离开后，迟到的下载只更新缓存，不抢播，也不回调完成', async () => {
  const platform = wx as any
  const pending: Record<string, Function> = {}
  const plays: string[] = []
  let finish: () => void = () => {}
  platform.env = { USER_DATA_PATH: '/test' }
  platform.getFileSystemManager = () => ({ writeFile: ({ success }: any) => success() })
  platform.base64ToArrayBuffer = jest.fn()
  platform.cloud.callFunction.mockImplementation(({ data }: any) =>
    new Promise(resolve => { pending[data.content] = resolve }))
  platform.createInnerAudioContext = () => ({
    onPlay: jest.fn(), onError: jest.fn(), onEnded(fn: () => void) { finish = fn },
    play() { plays.push(this.src) }, stop: jest.fn(), src: '',
  })
  const resolve = async (text: string) => {
    pending[text]({ result: { ok: true, audioBase64: 'AA==' } })
    await new Promise(r => setImmediate(r))
  }
  const first = jest.fn(), last = jest.fn()
  speak({ content: '玻', lang: 'zh_CN', onEnded: first })
  speak({ content: '科', lang: 'zh_CN', onEnded: last })
  await resolve('科')
  await resolve('玻')
  expect(plays).toHaveLength(1)
  finish()
  expect(first).not.toHaveBeenCalled()
  expect(last).toHaveBeenCalledTimes(1)
  speak({ content: '乌', lang: 'zh_CN', onEnded: first })
  stopTts()
  await resolve('乌')
  expect(plays).toHaveLength(1)
  speak({ content: '科', lang: 'zh_CN', onEnded: first })
  expect(plays[1]).toBe(plays[0])
  finish()
  expect(first).toHaveBeenCalledTimes(1)
})
