import { groups } from './chart'
import { speak, stopTts } from '../../../utils/tts'
import { pinyinAudio } from '../../../utils/pinyin-audio'
import { isReminderModalOpen, onReminderModalChange } from '../../../utils/eye-time'
import { pauseBgm } from '../../../utils/sfx'

Page({
  data: { groups, playing: '' },
  request: 0,
  unsubscribe: null as (() => void) | null,

  onShow() {
    pauseBgm()
    this.unsubscribe = onReminderModalChange(open => {
      if (open) this.stop()
    })
  },
  onHide() {
    this.release()
  },
  onUnload() {
    this.release()
  },
  release() {
    this.unsubscribe?.()
    this.unsubscribe = null
    this.stop()
  },
  stop() {
    this.request++
    if (this.data.playing) {
      stopTts()
      this.setData({ playing: '' })
    }
  },
  listen(e: WechatMiniprogram.TouchEvent) {
    const id = e.currentTarget.dataset.id
    const src = pinyinAudio(id)
    if (!src || isReminderModalOpen()) return
    const request = ++this.request
    this.setData({ playing: id })
    // speak 会停止上次播放。连点同一个音时，旧回调也不能清掉新的高亮。
    const finish = (failed: boolean) => {
      if (request !== this.request) return
      this.setData({ playing: '' })
      if (failed) wx.showToast({ title: '播放失败，请再点一次', icon: 'none' })
    }
    speak({ src, onEnded: () => finish(false), onError: () => finish(true) })
  },
})
