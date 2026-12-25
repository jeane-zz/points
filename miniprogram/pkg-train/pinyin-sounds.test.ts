import { PINYIN_BANK } from '../components/pinyin-flashcard/pinyin-bank'
import { setReminderModalOpen } from '../utils/eye-time'
import { speak, stopTts } from '../utils/tts'
import { toFlashcardItem } from '../utils/pinyin-content'

jest.mock('../utils/sfx', () => ({ pauseBgm: jest.fn() }))
jest.mock('../utils/tts', () => ({ speak: jest.fn(), stopTts: jest.fn() }))

const tap = (id: string) => ({ currentTarget: { dataset: { id } } })
let config: any
let page: any
const speaker = speak as jest.Mock

it('闪卡正面 ong 只播韵母，背面保留冬和词语，带调卡仍读例字', () => {
  const host = global as any
  let engine: any
  host.Component = (options: any) => { engine = options }
  try {
    require('../components/flashcard-engine/flashcard-engine')
  } finally {
    delete host.Component
  }
  function read(id: string, flipped: boolean) {
    const current = toFlashcardItem(PINYIN_BANK.find(card => card.id === id)!)
    engine.methods.onSpeak.call({ data: { current, flipped }, setData: jest.fn() })
    return speaker.mock.calls[speaker.mock.calls.length - 1][0]
  }
  const front = read('L2:ong', false)
  expect(front.src).toBe('/assets/pinyin/ong.mp3')
  expect(front.content).toBeUndefined()
  expect(read('L2:ong', true).content).toBe('冬，冬天，冬雪，过冬')
  expect(read('L2:ǎ', false).content).toBe('马')
})

beforeAll(() => {
  const host = global as any
  host.Page = (options: any) => { config = options }
  require('./pages/sounds/sounds')
  delete host.Page
})
beforeEach(() => {
  page = { ...config, data: { ...config.data }, setData(patch: any) { Object.assign(this.data, patch) } }
  page.onShow()
})
afterEach(() => {
  page.onUnload()
  setReminderModalOpen(false)
})

it('一页展示六组，依次点读 63 个声韵母和整体认读，不请求云端', () => {
  const { groups } = page.data
  expect(groups.map((group: any) => group.items.length)).toEqual([23, 6, 9, 5, 4, 16])
  const items = groups.flatMap((group: any) => group.items)
  const cards = PINYIN_BANK.filter(card => toFlashcardItem(card).frontAudio)
  expect(items.map((item: any) => item.id)).toEqual(cards.map(card => card.id))
  items.forEach((item: any, i: number) => {
    expect(item.example).toMatch(/^[一-龥]$/)
    page.listen(tap(item.id))
    expect(page.data.playing).toBe(item.id)
    const options = speaker.mock.calls[i][0]
    expect(options.src).toBe(toFlashcardItem(cards[i]).frontAudio)
    expect(options.content).toBeUndefined()
    options.onEnded()
    expect(page.data.playing).toBe('')
  })
  expect(speaker).toHaveBeenCalledTimes(63)
  expect(wx.cloud.callFunction).not.toHaveBeenCalled()
})

it('切音、重听时旧回调不清除当前高亮，播放失败可重试', () => {
  page.listen(tap('L1:z'))
  page.listen(tap('L2:ong'))
  page.listen(tap('L2:ong'))
  speaker.mock.calls[0][0].onEnded()
  speaker.mock.calls[1][0].onError()
  expect(page.data.playing).toBe('L2:ong')
  expect(wx.showToast).not.toHaveBeenCalled()
  speaker.mock.calls[2][0].onError()
  expect(page.data.playing).toBe('')
  expect(wx.showToast).toHaveBeenCalledTimes(1)
  page.listen(tap('L2:ong'))
  expect(speaker).toHaveBeenCalledTimes(4)
})

it('提醒、切后台时停音，未列入表内的音不会播放', () => {
  page.listen(tap('L4:ma'))
  page.listen(tap('k1'))
  expect(speaker).not.toHaveBeenCalled()
  page.listen(tap('L1:b'))
  setReminderModalOpen(true)
  expect(page.data.playing).toBe('')
  page.listen(tap('L1:k'))
  expect(speaker).toHaveBeenCalledTimes(1)
  setReminderModalOpen(false)
  page.listen(tap('L3:ying'))
  page.onHide()
  expect(page.data.playing).toBe('')
  expect(stopTts).toHaveBeenCalledTimes(2)
})
