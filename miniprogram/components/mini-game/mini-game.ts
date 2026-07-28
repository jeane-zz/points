// 两分钟小游戏组件：随机抽取 + 2 分钟倒计时 + 本地存储。
// 完全本地化，无云函数、无远程请求。计时结束仅震动 + 轻提示（暂不播放音效）。
// 计时使用墙上时钟（Date.now），熄屏 / 切后台后恢复时自动补偿真实流逝时间。

import { PRESET_GAMES, MiniGame } from './games';

const LAST_KEY = 'MINI_GAME_LAST';
const HISTORY_KEY = 'MINI_GAME_HISTORY';
const MAX_HISTORY = 20;
const TOTAL_SECONDS = 120;

interface LastGame {
  id: string;
  title: string;
  emoji: string;
}

type GameState = 'idle' | 'show' | 'playing' | 'done';

Component({
  data: {
    state: 'idle' as GameState,
    currentGame: null as MiniGame | null,
    lastGame: null as LastGame | null,
    secondsLeft: TOTAL_SECONDS,
    timerDisplay: '02:00',
    isPaused: false,
    timerAnim: {} as WechatMiniprogram.AnimationExportResult,
    wordRows: [] as string[][],
    // 非渲染实例字段（计时器句柄 / 启动时间戳 / 暂停累计已走秒数）
    _timer: 0 as number,
    _startTime: 0 as number,
    _elapsedBeforePause: 0 as number,
  },

  lifetimes: {
    attached() {
      const last: LastGame = wx.getStorageSync(LAST_KEY);
      if (last && last.id) {
        this.setData({ lastGame: last });
      }
    },
    detached() {
      this.clearTimer();
    },
  },

  pageLifetimes: {
    show() {
      // 熄屏/切后台回来后，立刻基于墙上时钟刷新倒计时，补偿后台流逝时间
      if (this.data.state === 'playing') {
        if (this.data.isPaused) {
          // 用户手动暂停，恢复计时并重置起点
          this.setData({ isPaused: false });
          this.startTimer();
        } else {
          // 正常播放：立刻 tick 刷新剩余时间（setInterval 在后台被暂停，show 后可能延迟触发）
          this.tick();
        }
      }
    },
    hide() {
      // 墙上时钟保证真实流逝，无需处理
    },
  },

  methods: {
    formatTime(sec: number): string {
      const m = Math.floor(sec / 60);
      const s = sec % 60;
      const mm = m < 10 ? `0${m}` : `${m}`;
      const ss = s < 10 ? `0${s}` : `${s}`;
      return `${mm}:${ss}`;
    },

    pickRandom(): MiniGame {
      const i = Math.floor(Math.random() * PRESET_GAMES.length);
      return PRESET_GAMES[i];
    },

    setGame(game: MiniGame) {
      const rows: string[][] = [];
      if (game.words && game.words.length) {
        for (let i = 0; i < game.words.length; i += 5) {
          rows.push(game.words.slice(i, i + 5));
        }
      }
      this.setData({ currentGame: game, wordRows: rows });
    },

    onPlay() {
      this.setGame(this.pickRandom());
      this.setData({ state: 'show' });
    },

    onReroll() {
      this.setGame(this.pickRandom());
    },

    onStart() {
      this.data._startTime = Date.now();
      this.data._elapsedBeforePause = 0;
      this.setData({
        state: 'playing',
        secondsLeft: TOTAL_SECONDS,
        timerDisplay: this.formatTime(TOTAL_SECONDS),
        isPaused: false,
        timerAnim: this.breatheAnim(),
      });
      this.startTimer();
    },

    onPause() {
      if (this.data.isPaused) {
        // 恢复：从已流逝位置继续
        this.data._startTime = Date.now();
        this.setData({ isPaused: false });
        this.startTimer();
      } else {
        // 暂停：累计已走秒数
        this.data._elapsedBeforePause += Math.floor((Date.now() - this.data._startTime) / 1000);
        this.clearTimer();
        this.setData({ isPaused: true });
      }
    },

    onExit() {
      this.clearTimer();
      this.setData({ state: 'idle', currentGame: null, wordRows: [], isPaused: false });
    },

    onAgain() {
      this.onStart(); // 同一个游戏重新开始
    },

    onNext() {
      this.setGame(this.pickRandom());
      this.onStart();
    },

    tick() {
      // 墙上时钟计算：熄屏/切后台后 setInterval 可能被暂停，
      // 但 Date.now() 仍在走，恢复时自动补偿真实流逝时间
      const elapsedSec = Math.floor((Date.now() - this.data._startTime) / 1000);
      const totalFromStart = this.data._elapsedBeforePause + elapsedSec;
      const left = Math.max(0, TOTAL_SECONDS - totalFromStart);
      if (left <= 0 || totalFromStart <= 0) {
        this.setData({ secondsLeft: 0, timerDisplay: this.formatTime(0) });
        this.onDone();
        return;
      }
      if (left === this.data.secondsLeft) return; // 同一秒内不去抖
      this.setData({
        secondsLeft: left,
        timerDisplay: this.formatTime(left),
        timerAnim: this.breatheAnim(),
      });
    },

    onDone() {
      this.clearTimer();
      const game = this.data.currentGame;
      if (game) {
        this.saveLast(game);
        this.saveHistory(game.id);
      }
      this.setData({ state: 'done' });
      wx.vibrateShort({ type: 'medium' });
      wx.showToast({ title: '时间到！', icon: 'none', duration: 1500 });
    },

    startTimer() {
      this.clearTimer();
      this.data._timer = setInterval(() => this.tick(), 1000) as unknown as number;
    },

    clearTimer() {
      if (this.data._timer) {
        clearInterval(this.data._timer);
        this.data._timer = 0;
      }
    },

    breatheAnim(): WechatMiniprogram.AnimationExportResult {
      const anim = wx.createAnimation({ duration: 350, timingFunction: 'ease' });
      anim.scale(1.18).step({ duration: 175 });
      anim.scale(1).step({ duration: 175 });
      return anim.export();
    },

    saveLast(game: MiniGame) {
      const last: LastGame = { id: game.id, title: game.title, emoji: game.emoji };
      wx.setStorageSync(LAST_KEY, last);
      this.setData({ lastGame: last });
    },

    saveHistory(id: string) {
      const history: string[] = wx.getStorageSync(HISTORY_KEY) || [];
      const next = [id, ...history.filter((x: string) => x !== id)].slice(0, MAX_HISTORY);
      wx.setStorageSync(HISTORY_KEY, next);
    },
  },
});
