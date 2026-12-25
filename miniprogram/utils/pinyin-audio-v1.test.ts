import { createHash } from 'crypto'
import { readFileSync } from 'fs'
import { join } from 'path'
import { pinyinAudio } from './pinyin-audio'

// 清单取自已确认的试听页，测试时不能从工作目录重新生成预期值。
const manifest = JSON.parse(readFileSync(
  join(__dirname, '../../specs/mini-game/pinyin-audio-v1.json'), 'utf8',
)) as { version: string; sha256: Record<string, string> }

describe('拼音原声 v1', () => {
  it('包含已确认的 23 个声母、24 个韵母和 16 个整体认读音节', () => {
    expect(manifest.version).toBe('pinyin-audio-v1')
    const ids = Object.keys(manifest.sha256)
    expect(ids).toHaveLength(63)
    expect(['L1:', 'L2:', 'L3:'].map(prefix => ids.filter(id => id.startsWith(prefix)).length))
      .toEqual([23, 24, 16])
  })

  it.each(Object.entries(manifest.sha256))('%s 仍指向确认过的音频内容', (id, expected) => {
    const path = pinyinAudio(id)
    expect(path).toBeDefined()
    const bytes = readFileSync(join(__dirname, '..', path!))
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(expected)
  })
})
