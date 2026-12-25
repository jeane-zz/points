/**
 * 文字转语音（TTS）工具，通过云函数调用免费 TTS API，返回 base64 音频。
 * 支持中文（zh_CN）和英语（en_US）的朗诵。
 *
 * v2：增加本地音频缓存（内存 + USER_DATA_PATH 文件）与静默预热。
 * 同一内容首次合成后直接复用本地文件，避免每次点喇叭都走云函数与外部网络。
 */

/** 语言类型 */
export type TtsLang = 'zh_CN' | 'en_US'

/** 本地录音与合成文本二选一，共用播放池和停止机制。 */
type TtsOptions = ({ src: string } | { content: string; lang: TtsLang }) & {
  onLoading?: () => void
  onReady?: () => void
  onEnded?: () => void
  onError?: (err: unknown) => void
}

// 全局音频实例
let currentAudio: WechatMiniprogram.InnerAudioContext | null = null
let isPlaying = false
// 取消还在取音频的旧请求，避免快速点读时后返回的旧音覆盖新音。
let playbackRequest = 0
let currentEnd: (() => void) | undefined

// 本地缓存：内存路径表 + 合成中任务表（并发去重）
const memoryCache = new Map<string, string>()
const pendingTasks = new Map<string, Promise<string>>()

/** 由内容与语种生成固定短文件名，避免中文/长文本直接拼文件名 */
function cacheKey(content: string, lang: TtsLang): string {
  const str = `${lang}:${content}`
  let hash = 5381
  for (let i = 0; i < str.length; i += 1) {
    hash = ((hash << 5) + hash + str.charCodeAt(i)) >>> 0
  }
  return `tts-${lang}-${hash.toString(16)}`
}

function filePathOf(content: string, lang: TtsLang): string {
  return `${wx.env.USER_DATA_PATH}/${cacheKey(content, lang)}.mp3`
}

function fileExists(path: string): boolean {
  try {
    const fs = wx.getFileSystemManager()
    if (typeof fs.accessSync !== 'function') return false
    fs.accessSync(path)
    return true
  } catch (e) {
    return false
  }
}

function getCachedPath(content: string, lang: TtsLang): string | null {
  const key = cacheKey(content, lang)
  const mem = memoryCache.get(key)
  if (mem) return mem
  const path = filePathOf(content, lang)
  if (fileExists(path)) {
    memoryCache.set(key, path)
    return path
  }
  return null
}

/** 将 base64 音频写入指定缓存路径 */
function writeAudioFile(base64: string, filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const fs = wx.getFileSystemManager()
    const arrayBuffer = wx.base64ToArrayBuffer(base64)
    fs.writeFile({
      filePath,
      data: arrayBuffer,
      encoding: 'binary',
      success: () => resolve(filePath),
      fail: reject,
    })
  })
}

/** 合成音频并写入本地缓存（同内容并发只请求一次） */
function fetchAndCache(content: string, lang: TtsLang): Promise<string> {
  const key = cacheKey(content, lang)
  const pending = pendingTasks.get(key)
  if (pending) return pending

  const task = wx.cloud
    .callFunction({
      name: 'tts',
      data: { content, lang },
    })
    .then(async (res) => {
      const data = res.result as { ok?: boolean; error?: string; audioBase64?: string }
      if (!data?.ok || !data?.audioBase64) {
        throw new Error(data?.error || 'TTS 调用失败')
      }
      const path = await writeAudioFile(data.audioBase64, filePathOf(content, lang))
      memoryCache.set(key, path)
      return path
    })
    .then(
      (path) => {
        pendingTasks.delete(key)
        return path
      },
      (err) => {
        pendingTasks.delete(key)
        throw err
      }
    )

  pendingTasks.set(key, task)
  return task
}

/** 静默预热：提前把音频写入缓存，不播放、失败不打扰用户 */
export function prefetchTts(content: string, lang: TtsLang = 'zh_CN'): void {
  if (!content || typeof content !== 'string') return
  if (getCachedPath(content, lang)) return
  const key = cacheKey(content, lang)
  if (pendingTasks.has(key)) return
  fetchAndCache(content, lang).catch(() => {
    // 预热失败允许下次点击时重试
  })
}

// 音频实例池：按缓存路径复用 InnerAudioContext，避免重复创建/解码导致重播卡顿
interface AudioEntry {
  ctx: WechatMiniprogram.InnerAudioContext
  onReady?: () => void
  onError?: (err: unknown) => void
}
const audioPool = new Map<string, AudioEntry>()
const MAX_AUDIO_POOL = 30

/** 播放本地音频文件（同路径复用实例，stop 后直接重播） */
function playFile(
  filePath: string,
  onReady?: () => void,
  onError?: (err: unknown) => void
): void {
  const existing = audioPool.get(filePath)
  if (existing) {
    existing.onReady = onReady
    existing.onError = onError
    existing.ctx.stop()
    currentAudio = existing.ctx
    isPlaying = true
    existing.ctx.play()
    onReady?.()
    return
  }

  const audio = wx.createInnerAudioContext()
  audio.src = filePath
  const entry: AudioEntry = { ctx: audio, onReady, onError }
  audioPool.set(filePath, entry)
  currentAudio = audio
  isPlaying = true

  audio.onPlay(() => {
    if (currentAudio !== audio) return
    isPlaying = true
    entry.onReady?.()
  })

  audio.onEnded(() => {
    if (currentAudio !== audio) return
    isPlaying = false
    currentAudio = null
    const done = currentEnd
    currentEnd = undefined
    done?.()
  })

  audio.onError((err) => {
    console.warn('[tts] 音频播放失败:', err)
    audioPool.delete(filePath)
    audio.destroy()
    if (currentAudio !== audio) return
    currentAudio = null
    currentEnd = undefined
    isPlaying = false
    entry.onError?.(err)
  })

  audio.play()
  onReady?.()

  if (audioPool.size > MAX_AUDIO_POOL) {
    const oldest = audioPool.keys().next().value
    if (oldest && oldest !== filePath) {
      const old = audioPool.get(oldest)
      audioPool.delete(oldest)
      old?.ctx.destroy()
    }
  }
}

/**
 * 停止当前正在播放的朗诵音频（保留实例供下次复用）
 */
export function stopTts(): void {
  playbackRequest++
  currentEnd = undefined
  if (currentAudio) {
    const audio = currentAudio
    currentAudio = null
    isPlaying = false
    audio.stop()
  }
}

/**
 * 播放状态
 */
export function getIsPlaying(): boolean {
  return isPlaying
}

/**
 * 将文本转为语音并播放（命中本地缓存时立即播放）
 */
export function speak(options: TtsOptions): void {
  const { onLoading, onReady, onError } = options

  stopTts()
  const request = playbackRequest
  currentEnd = options.onEnded
  if ('src' in options) {
    // 本地示范音不能用带调例字兜底，也不查询旧 TTS 缓存。
    try {
      playFile(options.src, onReady, onError)
    } catch (error) {
      currentEnd = undefined
      onError?.(error)
    }
    return
  }
  const { content, lang } = options

  // 命中缓存时直接播本地文件，不触发加载态（避免每次点「再听一遍」闪「加载中…」）
  const cached = getCachedPath(content, lang)
  if (cached) {
    playFile(cached, onReady, onError)
    return
  }

  onLoading?.()
  fetchAndCache(content, lang)
    .then((path) => {
      if (request === playbackRequest) playFile(path, onReady, onError)
    })
    .catch((err: unknown) => {
      if (request !== playbackRequest) return
      currentEnd = undefined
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
