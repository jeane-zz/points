// 毛毛虫吃豆豆：通用学习反馈动效条。
// 父组件每答对一题把 eaten +1，毛毛虫向前吃掉一颗豆豆并长出一节身体；答错传 mood='oops' 抖一下。
// 纯展示组件，不落库、不出声（音效由父组件统一播放），不依赖网络。
import {
  buildCaterpillarLayout,
  CaterpillarBean,
  CaterpillarSegment,
  CAT_DEFAULT_GOAL,
} from './caterpillar-layout'

Component({
  properties: {
    eaten: { type: Number, value: 0 }, // 当前已吃豆豆数
    goal: { type: Number, value: CAT_DEFAULT_GOAL }, // 本轮目标豆豆数（1~8）
    mood: { type: String, value: '' }, // '' | 'oops'：答错时短暂抖动
    tone: { type: String, value: 'coral' }, // 轨道底色：coral / mint / sky
  },

  data: {
    headX: 0,
    beans: [] as CaterpillarBean[],
    segments: [] as CaterpillarSegment[],
    full: false,
    eatenShown: 0,
    goalShown: CAT_DEFAULT_GOAL,
  },

  observers: {
    'eaten, goal'() {
      this.applyLayout()
    },
  },

  lifetimes: {
    attached() {
      this.applyLayout()
    },
  },

  methods: {
    applyLayout() {
      const layout = buildCaterpillarLayout(this.data.eaten, this.data.goal)
      this.setData({
        headX: layout.headX,
        beans: layout.beans,
        segments: layout.segments,
        full: layout.full,
        eatenShown: layout.eaten,
        goalShown: layout.goal,
      })
    },
  },
})
