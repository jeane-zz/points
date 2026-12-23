import {
  loadHanziCards,
  getCachedHanziCards,
  makeFallbackCard,
  clearHanziContentCache,
  prefetchHanziCards,
} from './hanzi-content'
import { getLearningDay } from '../components/hanzi-flashcard/wordbank'

const mockGetStorage = wx.getStorageSync as jest.Mock
const mockSetStorage = wx.setStorageSync as jest.Mock
const mockRemoveStorage = wx.removeStorageSync as jest.Mock
const mockGetStorageInfo = wx.getStorageInfoSync as jest.Mock
const mockCallFunction = wx.cloud.callFunction as jest.Mock

describe('汉字闪卡内容加载器', () => {
  beforeEach(() => {
    mockGetStorage.mockReturnValue(undefined)
    mockSetStorage.mockClear()
    mockRemoveStorage.mockClear()
    mockGetStorageInfo.mockReturnValue({ keys: [] })
    mockCallFunction.mockResolvedValue({ result: { ok: true, data: { cards: [] } } })
  })

  it('本地兜底卡：已有详卡沿用种子，其余字保留字与空字段', () => {
    expect(makeFallbackCard('一').pinyin).toBe('yī')
    expect(makeFallbackCard('天').words).toEqual(['天空', '今天', '天气'])
    expect(makeFallbackCard('天').example).toBeTruthy()
    expect(makeFallbackCard('猩')).toEqual({
      char: '猩', pinyin: '', meaning: '', example: '', words: [], emoji: '',
    })
  })

  it('未命中缓存时经 content 云函数取详卡，按学习序列合并并写缓存', async () => {
    const chars = getLearningDay(1)
    expect(chars).toEqual(Array.from('一二三四五六七八'))
    mockCallFunction.mockResolvedValue({
      result: {
        ok: true,
        data: { cards: [{ char: '一', pinyin: 'yī', meaning: '云端释义', words: ['一个'], emoji: '1️⃣' }] },
      },
    })

    const cards = await loadHanziCards(1)
    expect(cards.map((c) => c.char)).toEqual(chars)
    expect(cards[0].meaning).toBe('云端释义')
    expect(cards[1].pinyin).toBe('èr')
    expect(mockCallFunction).toHaveBeenCalledTimes(1)
    expect(mockCallFunction.mock.calls[0][0]).toEqual({
      name: 'content',
      data: { action: 'getHanziCards', chars },
    })
    expect(mockSetStorage).toHaveBeenCalledTimes(1)
  })

  it('命中本地缓存时零网络请求', async () => {
    const cached = getLearningDay(1).map(makeFallbackCard)
    mockGetStorage.mockReturnValue(cached)
    const cards = await loadHanziCards(1)
    expect(cards).toEqual(cached)
    expect(mockCallFunction).not.toHaveBeenCalled()
    expect(mockSetStorage).not.toHaveBeenCalled()
  })

  it('云函数失败或集合缺失时降级本地种子卡，不中断翻卡', async () => {
    mockCallFunction.mockRejectedValue(new Error('network down'))
    const cards = await loadHanziCards(1)
    expect(cards.map((c) => c.char)).toEqual(getLearningDay(1))
    expect(cards.every((c) => c.pinyin.length > 0)).toBe(true)
    expect(mockSetStorage).not.toHaveBeenCalled()

    mockCallFunction.mockResolvedValue({ result: { ok: true, data: { cards: [], collectionMissing: true } } })
    const day2 = await loadHanziCards(2)
    expect(day2.map((c) => c.char)).toEqual(getLearningDay(2))
    expect(day2.every((c) => c.pinyin === '')).toBe(true)
  })

  it('预拉与缓存清理', () => {
    mockGetStorage.mockReturnValue(null)
    prefetchHanziCards(2)
    expect(mockCallFunction).toHaveBeenCalledTimes(1)
    mockGetStorageInfo.mockReturnValue({ keys: ['hanzi:day:v2:1', 'hanzi:day:v2:2', 'other'] })
    clearHanziContentCache()
    expect(mockRemoveStorage).toHaveBeenCalledTimes(2)
  })
})
