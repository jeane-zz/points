// 游戏入口页：按分类小组展示游戏小卡片，点击已就绪游戏进入，未就绪给温和提示。
// 纯本地导航，不写库、不计分、不挂钩打卡/积分；无云调用。
import { GAME_GROUPS, GameEntry, GameGroup } from './games'

Component({
  data: {
    groups: GAME_GROUPS as GameGroup[],
    activeGame: null as GameEntry | null,
  },

  methods: {
    /** 汉字模块仅保留字库总览独立页入口，小游戏由 hanzi-game 自行切模式 */
    onSwitchHanziMode(e: { currentTarget: { dataset: { mode?: string } } }) {
      const mode = e.currentTarget.dataset.mode
      if (mode === 'wordbank') {
        wx.navigateTo({ url: '/pages/wordbank/wordbank' })
      }
    },

    onOpenGame(e: any) {
      const id = e.currentTarget.dataset.id as string
      let target: GameEntry | null = null
      for (const group of this.data.groups) {
        const found = group.games.find((g) => g.id === id)
        if (found) {
          target = found
          break
        }
      }
      if (!target) return
      if (target.status === 'coming') {
        wx.showToast({ title: `${target.title}正在准备中`, icon: 'none', duration: 1800 })
        return
      }
      if (target.id === 'pinyin-sounds') {
        wx.navigateTo({ url: '/pkg-train/pages/sounds/sounds' })
        return
      }
      this.setData({ activeGame: target })
    },

    onBack() {
      this.setData({ activeGame: null })
    },
  },
})
