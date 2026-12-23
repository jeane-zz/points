import {
  loadHanziCardsForChars,
  loadHanziChunk,
  getChunkChars,
  getCachedHanziChunk,
  getCachedHanziCardsForChars,
  makeFallbackCard,
  clearHanziContentCache,
} from './hanzi-content'

const mockGetStorage = wx.getStorageSync as jest.Mock
const mockSetStorage = wx.setStorageSync as jest.Mock
const mockRemoveStorage = wx.removeStorageSync as jest.Mock
const mockGetStorageInfo = wx.getStorageInfoSync as jest.Mock
const mockCallFunction = wx.cloud.callFunction as jest.Mock

describe('汉字闪卡内容加载器（按连续序列分片缓存，不绑定天数）', () => {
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

  it('分片按全量连续序列每 8 字切分', () => {
    expect(getChunkChars(0)).toEqual(Array.from('一二三四五六七八'))
    expect(getChunkChars(1).length).toBe(8)
    expect(getChunkChars(1)[0]).toBe('九')
    expect(getChunkChars(9999)).toEqual([])
  })

  it('未命中缓存时经 content 云函数按分片取详卡，按请求字序返回并写缓存', async () => {
    const chunk0 = getChunkChars(0)
    mockCallFunction.mockResolvedValue({
      result: {
        ok: true,
        data: { cards: [{ char: '一', pinyin: 'yī', meaning: '云端释义', words: ['一个'], emoji: '1️⃣' }] },
      },
    })

    const cards = await loadHanziCardsForChars(['一', '二'])
    expect(cards.map((c) => c.char)).toEqual(['一', '二'])
    expect(cards[0].meaning).toBe('云端释义')
    expect(cards[1].pinyin).toBe('èr')
    expect(mockCallFunction).toHaveBeenCalledTimes(1)
    expect(mockCallFunction.mock.calls[0][0]).toEqual({
      name: 'content',
      data: { action: 'getHanziCards', chars: chunk0 },
    })
    expect(mockSetStorage).toHaveBeenCalledTimes(1)
  })

  it('跨分片请求按涉及分片分别加载', async () => {
    const cards = await loadHanziCardsForChars(['十', '一'])
    expect(cards.map((c) => c.char)).toEqual(['十', '一'])
    expect(mockCallFunction).toHaveBeenCalledTimes(2)
  })

  it('命中本地缓存时零网络请求', async () => {
    const chunk0 = getChunkChars(0)
    const cached = chunk0.map(makeFallbackCard)
    mockGetStorage.mockReturnValue(cached)

    const sync = getCachedHanziCardsForChars(['一', '二'])
    expect(sync?.map((c) => c.char)).toEqual(['一', '二'])

    const cards = await loadHanziCardsForChars(['一', '二'])
    expect(cards.map((c) => c.char)).toEqual(['一', '二'])
    expect(mockCallFunction).not.toHaveBeenCalled()
    expect(mockSetStorage).not.toHaveBeenCalled()
  })

  it('仅部分分片命中缓存时同步读取返回 null', () => {
    mockGetStorage.mockImplementation((key: string) =>
      key.endsWith(':0') ? getChunkChars(0).map(makeFallbackCard) : undefined
    )
    expect(getCachedHanziCardsForChars(['一'])).not.toBeNull()
    expect(getCachedHanziCardsForChars(['一', '十'])).toBeNull()
  })

  it('云函数失败或集合缺失时降级本地种子卡，不中断翻卡', async () => {
    mockCallFunction.mockRejectedValue(new Error('network down'))
    const cards = await loadHanziCardsForChars(['一', '二'])
    expect(cards.map((c) => c.char)).toEqual(['一', '二'])
    expect(cards.every((c) => c.pinyin.length > 0)).toBe(true)
    expect(mockSetStorage).not.toHaveBeenCalled()

    mockCallFunction.mockResolvedValue({ result: { ok: true, data: { cards: [], collectionMissing: true } } })
    const chunk1 = await loadHanziChunk(1)
    expect(chunk1.map((c) => c.char)).toEqual(getChunkChars(1))
    expect(chunk1.every((c) => c.pinyin === '')).toBe(true)
  })

  it('缓存读写与清理（含旧版按天缓存键）', () => {
    mockGetStorage.mockReturnValue(null)
    expect(getCachedHanziChunk(0)).toBeNull()
    expect(getCachedHanziCardsForChars(['一'])).toBeNull()
    mockGetStorageInfo.mockReturnValue({
      keys: ['hanzi:day:v4:1', 'hanzi:chunk:v5:0', 'other'],
    })
    clearHanziContentCache()
    expect(mockRemoveStorage).toHaveBeenCalledTimes(2)
  })
})
