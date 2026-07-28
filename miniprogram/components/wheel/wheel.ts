// 幸运大转盘：通用转盘组件。
// 父组件传入 slices（每段一个颜色，数量即奖项数量），点击中心「转动」按钮后
// 随机旋转若干圈并停在任意位置，旋转结束后通过 result 事件回传选中的下标。
// 选中逻辑：CSS conic-gradient 自 12 点方向顺时针排布，转盘顺时针旋转 R 度后，
// 停在顶部指针下的扇区原角度 aTop = (360 - R%360) % 360，下标 = floor(aTop / 每段角度)。

interface WheelSlice {
  color: string
}

Component({
  properties: {
    // 每段颜色，长度即扇区数量
    slices: {
      type: Array,
      value: [] as WheelSlice[],
    },
    // 单次旋转动画时长（毫秒），需与 wxss 中 transition 时长一致
    duration: {
      type: Number,
      value: 4200,
    },
    // 外部禁用（如结果展示期间）
    disabled: {
      type: Boolean,
      value: false,
    },
    // 预设目标扇区下标，≥0 时转盘停在此扇区；-1 时随机（默认）
    nextIndex: {
      type: Number,
      value: -1,
    },
  },

  data: {
    gradient: '',
    rotation: 0,
    spinning: false,
    durCss: '4.2s',
  },

  lifetimes: {
    attached() {
      this.refreshDuration()
      this.buildGradient()
    },
  },

  observers: {
    slices() {
      this.buildGradient()
    },
    duration() {
      this.refreshDuration()
    },
  },

  methods: {
    refreshDuration() {
      this.setData({ durCss: `${this.data.duration / 1000}s` })
    },

    buildGradient() {
      const slices = (this.data.slices || []) as WheelSlice[]
      const n = slices.length
      if (!n) {
        this.setData({ gradient: 'conic-gradient(#EEE 0 100%)' })
        return
      }
      const seg = 360 / n
      const stops: string[] = []
      for (let i = 0; i < n; i += 1) {
        const start = (i * seg).toFixed(3)
        const end = ((i + 1) * seg).toFixed(3)
        stops.push(`${slices[i].color} ${start}deg ${end}deg`)
      }
      this.setData({ gradient: `conic-gradient(${stops.join(',')})` })
    },

    spin() {
      if (this.data.spinning || this.data.disabled) return
      const n = (this.data.slices || []).length
      if (!n) return

      let turns = 5 + Math.floor(Math.random() * 3)
      let extra: number = Math.random() * 360

      // 当指定了 nextIndex，计算精确落到该扇区的转角
      if (this.data.nextIndex >= 0) {
        const seg = 360 / n
        // 目标扇区中心角度（通过 aTop 公式反推）
        const aTop = this.data.nextIndex * seg + seg / 2
        const baseAngle = (360 - aTop) % 360
        const currentMod = ((this.data.rotation % 360) + 360) % 360
        extra = ((baseAngle - currentMod) + 360) % 360
        // 扇区内微偏移，避免每次都停在正中心
        extra += (Math.random() - 0.5) * seg * 0.6
        extra = ((extra % 360) + 360) % 360
      }

      const rotation = this.data.rotation + turns * 360 + extra

      this.setData({ spinning: true, rotation })

      // 旋转动画结束后计算结果（多等 80ms 缓冲）
      setTimeout(() => {
        const total = (this.data.slices || []).length
        if (!total) return
        const seg = 360 / total
        const r = ((rotation % 360) + 360) % 360
        const aTop = (360 - r) % 360
        const index = Math.floor(aTop / seg) % total
        this.setData({ spinning: false })
        this.triggerEvent('result', { index })
      }, this.data.duration + 80)
    },
  },
})
