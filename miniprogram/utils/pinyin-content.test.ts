import {
  loadPinyinCards,
  getCachedPinyinCards,
  getPinyinBatch,
  clearPinyinContentCache,
  prefetchPinyinCards,
  toFlashcardItem,
} from './pinyin-content'

const mockGetStorage = wx.getStorageSync as jest.Mock
const mockSetStorage = wx.setStorageSync as jest.Mock
const mockRemoveStorage = wx.removeStorageSync as jest.Mock
const mockGetStorageInfo = wx.getStorageInfoSync as jest.Mock
const mockCallFunction = wx.cloud.callFunction as jest.Mock

describe('拼音内容加载器', () => {
  beforeEach(() => {
    mockGetStorage.mockReturnValue(undefined)
    mockSetStorage.mockClear()
    mockRemoveStorage.mockClear()
    mockGetStorageInfo.mockReturnValue({ keys: [] })
    mockCallFunction.mockResolvedValue({ result: { ok: true, data: { cards: [] } } })
  })

  it('按批切分本地词序，每批不超过 8 张', () => {
    expect(getPinyinBatch(1).length).toBe(8)
    expect(getPinyinBatch(1)[0].main).toBe('b')
    expect(getPinyinBatch(1)[7].id).toBe('L1:l')
    expect(getPinyinBatch(2)[0].id).toBe('L1:g')
  })

  it('映射为 FlashcardItem：正面是字母和本地录音，反面是例字与例词', () => {
    const card = getPinyinBatch(1)[0]
    const item = toFlashcardItem(card)
    expect(item.id).toBe(card.id)
    expect(item.front.main).toBe('b')
    expect(item.back.main).toBe('八')
    expect(item.back.pinyin).toBe('b')
    expect(item.back.meaning).toBe(card.tip)
    expect(item.back.words).toEqual(['八个', '八月', '第八'])
    expect(item.frontAudio).toBe('/assets/pinyin/b.mp3')
    expect(item.speakText).toBeUndefined()
  })

  it('未命中缓存时经 content 云函数取卡片并写缓存', async () => {
    const batch = getPinyinBatch(1)
    const ids = batch.map((c) => c.id)
    mockCallFunction.mockResolvedValue({
      result: {
        ok: true,
        data: { cards: [{ ...batch[0], tip: '云端要领' }] },
      },
    })

    const cards = await loadPinyinCards(1)
    expect(cards.map((c) => c.id)).toEqual(ids)
    expect(cards[0].tip).toBe('云端要领')
    expect(cards[1].tip).toBe(batch[1].tip)
    expect(mockCallFunction).toHaveBeenCalledTimes(1)
    expect(mockCallFunction.mock.calls[0][0]).toEqual({
      name: 'content',
      data: { action: 'getPinyinCards', ids },
    })
    expect(mockSetStorage).toHaveBeenCalledTimes(1)
  })

  it('命中本地缓存零网络请求', async () => {
    const cached = getPinyinBatch(1)
    mockGetStorage.mockReturnValue(cached)
    const cards = await loadPinyinCards(1)
    expect(cards).toEqual(cached)
    expect(mockCallFunction).not.toHaveBeenCalled()
    expect(mockSetStorage).not.toHaveBeenCalled()
  })

  it('云函数失败或集合缺失时降级本地词表，不中断翻卡', async () => {
    mockCallFunction.mockRejectedValue(new Error('network down'))
    const cards = await loadPinyinCards(1)
    expect(cards).toEqual(getPinyinBatch(1))
    expect(mockSetStorage).not.toHaveBeenCalled()

    mockCallFunction.mockResolvedValue({ result: { ok: true, data: { cards: [], collectionMissing: true } } })
    const batch2 = await loadPinyinCards(2)
    expect(batch2.length).toBeGreaterThan(0)
  })

  it('预拉与缓存清理', () => {
    mockGetStorage.mockReturnValue(null)
    prefetchPinyinCards(2)
    expect(mockCallFunction).toHaveBeenCalledTimes(1)
    mockGetStorageInfo.mockReturnValue({ keys: ['pinyin:batch:v1:1', 'pinyin:batch:v1:2', 'other'] })
    clearPinyinContentCache()
    expect(mockRemoveStorage).toHaveBeenCalledTimes(2)
  })
})
