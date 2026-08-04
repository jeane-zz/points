/**
 * 文字转语音（TTS）工具，通过云函数调用腾讯云语音合成 API。
 * 支持中文（zh_CN）和英语（en_US）的童声朗诵。
 */

/** 语言类型 */
export type TtsLang = 'zh_CN' | 'en_US'

/** TTS 请求参数 */
interface TtsOptions {
  content: string
  lang: TtsLang
  onLoading?: () => void
  onReady?: () => void
  onError?: (err: unknown) => void
}

// 全局音频实例
let currentAudio: WechatMiniprogram.InnerAudioContext | null = null
let isPlaying = false

/**
 * 停止当前正在播放的朗诵音频
 */
export function stopTts(): void {
  if (currentAudio) {
    currentAudio.stop()
    currentAudio.destroy()
    currentAudio = null
    isPlaying = false
  }
}

/**
 * 播放状态
 */
export function getIsPlaying(): boolean {
  return isPlaying
}

/**
 * 将 base64 音频写入临时文件并返回路径
 */
function base64ToTempFile(base64: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const fs = wx.getFileSystemManager()
    const arrayBuffer = wx.base64ToArrayBuffer(base64)
    const filePath = `${wx.env.USER_DATA_PATH}/tts-${Date.now()}-${Math.random().toString(36).slice(2)}.mp3`
    fs.writeFile({
      filePath,
      data: arrayBuffer,
      encoding: 'binary',
      success: () => resolve(filePath),
      fail: reject,
    })
  })
}

/**
 * 将文本转为语音并播放
 */
export function speak(options: TtsOptions): void {
  const { content, lang, onLoading, onReady, onError } = options

  // 停止之前的播放
  stopTts()

  onLoading?.()

  wx.cloud
    .callFunction({
      name: 'tts',
      data: { content, lang },
    })
    .then(async (res) => {
      const data = res.result as { ok?: boolean; error?: string; audioBase64?: string }
      if (!data?.ok || !data?.audioBase64) {
        throw new Error(data?.error || 'TTS 调用失败')
      }

      // base64 → 临时文件
      const audioPath = await base64ToTempFile(data.audioBase64)

      const audio = wx.createInnerAudioContext()
      audio.src = audioPath
      currentAudio = audio
      isPlaying = true

      audio.onPlay(() => {
        isPlaying = true
        onReady?.()
      })

      audio.onEnded(() => {
        isPlaying = false
        audio.destroy()
        if (currentAudio === audio) currentAudio = null
      })

      audio.onStop(() => {
        isPlaying = false
        audio.destroy()
        if (currentAudio === audio) currentAudio = null
      })

      audio.onError((err) => {
        console.warn('[tts] 音频播放失败:', err)
        isPlaying = false
        audio.destroy()
        if (currentAudio === audio) currentAudio = null
        onError?.(err)
      })

      audio.play()
    })
    .catch((err: unknown) => {
      console.error('[tts] 云函数调用失败:', err)
      onError?.(err)
      const msg = err instanceof Error ? err.message : '朗诵生成失败'
      wx.showToast({ title: msg.length > 14 ? '朗诵生成失败' : msg, icon: 'none' })
    })
}

/**
 * 暂停/恢复当前朗诵
 */
export function toggleTts(): boolean {
  if (!currentAudio) return false
  if (isPlaying) {
    currentAudio.pause()
    isPlaying = false
    return false
  }
  currentAudio.play()
  isPlaying = true
  return true
}
