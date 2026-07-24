// 三分钟小游戏组件：随机抽取 + 3 分钟倒计时 + 本地存储。
// 完全本地化，无云函数、无远程请求。计时结束仅震动 + 轻提示（暂不播放音效）。

import { PRESET_GAMES, MiniGame } from './games';

const LAST_KEY = 'MINI_GAME_LAST';
const HISTORY_KEY = 'MINI_GAME_HISTORY';
const MAX_HISTORY = 20;
const TOTAL_SECONDS = 180;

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
    timerDisplay: '03:00',
    isPaused: false,
    timerAnim: {} as WechatMiniprogram.AnimationExportResult,
    wordRows: [] as string[][],
    // 非渲染实例字段（计时器句柄 / 后台暂停标记）
    _timer: 0 as number,
    _bgPaused: false as boolean,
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
      if (this.data.state === 'playing' && this.data._bgPaused) {
        this.data._bgPaused = false;
        this.setData({ isPaused: false });
        this.startTimer();
      }
    },
    hide() {
      if (this.data.state === 'playing' && !this.data.isPaused) {
        this.data._bgPaused = true;
        this.clearTimer();
        this.setData({ isPaused: true });
      }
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
        this.setData({ isPaused: false });
        this.startTimer();
      } else {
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
      const left = this.data.secondsLeft - 1;
      if (left <= 0) {
        this.setData({ secondsLeft: 0, timerDisplay: this.formatTime(0) });
        this.onDone();
        return;
      }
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
