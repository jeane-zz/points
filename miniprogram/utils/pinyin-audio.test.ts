import { readFileSync } from 'fs'
import { join } from 'path'
import { PINYIN_BANK } from '../components/pinyin-flashcard/pinyin-bank'
import { toFlashcardItem } from './pinyin-content'
import { speak, stopTts } from './tts'

it('63 个声母、韵母和整体认读音节正确对应独立 MP3，不受旧例字和云端朗读文本影响', () => {
  const paths = new Set<string>()
  for (const card of PINYIN_BANK) {
    const item = toFlashcardItem({ ...card, speakText: '冬' })
    if (card.level === 4 || 'āáǎà'.includes(card.main)) {
      expect(item.frontAudio).toBeUndefined()
      expect(item.speakText).toBe('冬')
      continue
    }
    expect(item.speakText).toBeUndefined()
    const path = '/assets/pinyin/' + card.main.replace('ü', 'v') + '.mp3'
    expect(item.frontAudio).toBe(path)
    const buf = readFileSync(join(__dirname, '..', path))
    expect(buf.length).toBeGreaterThan(2000)
    expect(buf.readUInt16BE(0) & 0xffe0).toBe(0xffe0)
    paths.add(path)
  }
  expect(paths.size).toBe(63)
})

it('声韵母不查 TTS 缓存也不走云端，切音和失败均不读回例字', () => {
  const contexts: any[] = []
  const platform = wx as any
  platform.getFileSystemManager = jest.fn()
  platform.createInnerAudioContext = () => {
    const ctx: any = {
      play: jest.fn(), stop: jest.fn(), destroy: jest.fn(), onPlay: jest.fn(),
      onEnded(fn: Function) { this.end = fn }, onError(fn: Function) { this.fail = fn },
    }
    contexts.push(ctx)
    return ctx
  }
  const done = jest.fn(), error = jest.fn()
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {})
  try {
    speak({ src: '/assets/pinyin/z.mp3', onEnded: done })
    speak({ src: '/assets/pinyin/ong.mp3', onError: error })
    expect(contexts[0].stop).toHaveBeenCalled()
    contexts[0].end()
    expect(done).not.toHaveBeenCalled()
    expect(contexts[1].src).toBe('/assets/pinyin/ong.mp3')
    contexts[1].fail(new Error('test'))
    expect(error).toHaveBeenCalled()
    expect(platform.getFileSystemManager).not.toHaveBeenCalled()
    expect(wx.cloud.callFunction).not.toHaveBeenCalled()
  } finally {
    stopTts()
    warn.mockRestore()
  }
})
