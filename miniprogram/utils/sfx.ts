// 打卡音效 + 背景音乐。
// 预生成音频 + 复用 InnerAudioContext：零延迟、离线可用、无云费用。
// 音效/背景音开关均存本地（每台设备/家长各自偏好，不随家庭云端共享）。

import { ENCOURAGEMENTS } from './data'

const SOUND_KEY = 'app_sound_enabled'
const BGM_KEY = 'app_bgm_enabled'

// 童声鼓励语音频：与 data.ts 的 ENCOURAGEMENTS「按下标一一对应」，已全量补齐。
// 绑定数组长度，以后增删话术时自动同步（对应音频需同名 encourage_<下标>.mp3）。
// 音频已移入分包 pkg-audio，路径前缀相应调整（分包在 app 启动时通过 preloadRule 预下载）。
const AVAILABLE_ENCOURAGE_COUNT = ENCOURAGEMENTS.length

function encourageFile(index: number): string {
  return `/pkg-audio/assets/encourage_${index}.mp3`
}

// 取消打卡时播放的“失败/泄气”音
const FAIL_FILE = '/pkg-audio/assets/fail.mp3'
// 背景音乐（循环播放）
const BGM_FILE = '/pkg-audio/assets/bg.m4a'

// ---------- 音效（单发：鼓励 / 失败）----------
let audio: WechatMiniprogram.InnerAudioContext | null = null

function ensureAudio(): WechatMiniprogram.InnerAudioContext {
  if (audio) return audio
  audio = wx.createInnerAudioContext()
  audio.obeyMuteSwitch = true // 跟随系统静音键，不扰民
  // 音频缺失/解码失败不打断打卡；打日志便于排查路径/文件名问题
  audio.onError((e) => console.warn('sfx audio error', audio && audio.src, e))
  return audio
}

export function initSfx() {
  ensureAudio()
}

export function isSoundEnabled(): boolean {
  const v = wx.getStorageSync(SOUND_KEY)
  return v === '' || v === undefined ? true : !!v // 默认开
}

export function setSoundEnabled(enabled: boolean) {
  wx.setStorageSync(SOUND_KEY, enabled ? 1 : 0)
}

function play(src: string) {
  if (!isSoundEnabled()) return
  const a = ensureAudio()
  a.stop() // 打断上一条，快速连点不叠加
  a.src = src
  a.play()
}

// 完成打卡：播放与所显示鼓励语对应的童声（超出已生成范围则静默）
export function playEncouragement(index: number) {
  if (index < 0 || index >= AVAILABLE_ENCOURAGE_COUNT) return
  play(encourageFile(index))
}

// 取消打卡：播失败音
export function playFail() {
  play(FAIL_FILE)
}

// ---------- 小游戏短提示音（WebAudio 合成，零资源零延迟）----------
let webAudio: any = null

function getWebAudio(): any {
  const create = (wx as any).createWebAudioContext
  if (typeof create !== 'function') return null
  if (!webAudio) {
    try {
      webAudio = create.call(wx)
    } catch (e) {
      return null
    }
  }
  return webAudio
}

function playTone(ctx: any, freq: number, start: number, duration: number, peak: number) {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = 'sine'
  osc.frequency.setValueAtTime(freq, start)
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.linearRampToValueAtTime(peak, start + 0.015)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start(start)
  osc.stop(start + duration + 0.02)
}

// 翻牌 / 点击：极短轻「嗒」，与随后结果音错开，不刺耳
export function playTap() {
  if (!isSoundEnabled()) return
  const ctx = getWebAudio()
  if (!ctx) return
  const t = ctx.currentTime
  playTone(ctx, 660, t, 0.045, 0.07)
}

// 答对 / 配对成功：上行清脆「叮」，短促不盖过朗读汉字
// 起始延后 45ms，让紧邻的点击音先结束、不叠音
export function playCorrect() {
  if (!isSoundEnabled()) return
  const ctx = getWebAudio()
  if (!ctx) {
    playEncouragement(0)
    return
  }
  const t = ctx.currentTime + 0.045
  playTone(ctx, 880, t, 0.11, 0.16)
  playTone(ctx, 1318.5, t + 0.09, 0.16, 0.16)
}

// 答错 / 配对失败：下行柔和「嘟」，不刺耳（面向低龄儿童）
export function playWrong() {
  if (!isSoundEnabled()) return
  const ctx = getWebAudio()
  if (!ctx) {
    playFail()
    return
  }
  const t = ctx.currentTime + 0.045
  playTone(ctx, 392, t, 0.13, 0.13)
  playTone(ctx, 311.1, t + 0.11, 0.18, 0.13)
}

// ---------- 背景音乐（循环，独立实例）----------
let bgm: WechatMiniprogram.InnerAudioContext | null = null
let bgmPlaying = false

function ensureBgm(): WechatMiniprogram.InnerAudioContext {
  if (bgm) return bgm
  bgm = wx.createInnerAudioContext()
  bgm.loop = true
  bgm.obeyMuteSwitch = true
  bgm.onError((e) => console.warn('bgm audio error', bgm && bgm.src, e))
  return bgm
}

// 背景音默认关闭（避免一进来就自动放，打扰）
export function isBgmEnabled(): boolean {
  return !!wx.getStorageSync(BGM_KEY)
}

export function setBgmEnabled(enabled: boolean) {
  wx.setStorageSync(BGM_KEY, enabled ? 1 : 0)
}

// 开始/续播（幂等：已在播则不重启，避免从子页返回时从头再放）
export function startBgm() {
  if (!isBgmEnabled() || bgmPlaying) return
  const b = ensureBgm()
  if (!b.src) b.src = BGM_FILE
  b.play()
  bgmPlaying = true
}

export function stopBgm() {
  if (!bgm) return
  bgm.stop()
  bgmPlaying = false
}

// app 切后台时暂停，回前台由 resumeBgm 续播（保留播放位置）
export function pauseBgm() {
  if (bgm && bgmPlaying) {
    bgm.pause()
    bgmPlaying = false
  }
}

export function resumeBgm() {
  if (!isBgmEnabled()) return
  const b = ensureBgm()
  if (!b.src) b.src = BGM_FILE
  b.play()
  bgmPlaying = true
}
