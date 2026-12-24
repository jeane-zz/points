import {
  getCurrentUserId,
  formatDate,
  getWeekStart,
  saveWeeklyMenu,
  fetchWeeklyMenu,
  getFamilyId,
  isConfigReady,
  isSpectator,
  parseWeeklyMenuText,
} from '../../utils/data'
import { reportError } from '../../utils/error'

const DAY_LABELS = ['星期一', '星期二', '星期三', '星期四', '星期五', '星期六', '星期日']

Page({
  data: {
    weekStart: '',
    recognizedText: '',
    weeklyMenu: null as any,
    weeklyMenuDays: [] as Array<{ date: string; breakfast: string; lunch: string; dinner: string }>,
    // 输入时的实时解析预览，便于保存前核对每天的对应关系
    previewDays: [] as Array<{ date: string; breakfast: string; lunch: string; dinner: string }>,
    isSpectator: false, // D10 围观只读
  },

  async onShow() {
    await getApp<IAppOption>().ready
    if (!getFamilyId() || !isConfigReady()) return
    this.setData({ isSpectator: isSpectator() })
    const currentDate = formatDate(new Date())
    const weekStart = getWeekStart(currentDate)
    const userId = getCurrentUserId()
    const weeklyMenu = await fetchWeeklyMenu(userId, weekStart)
    const recognizedText = (weeklyMenu && weeklyMenu.sourceText) || ''
    this.setData({
      weekStart,
      weeklyMenu,
      recognizedText,
      weeklyMenuDays: this.toDays(weeklyMenu),
      previewDays: [], // 加载时不显示解析预览，仅在主动改动食谱后才出现
    })
  },

  toDays(weeklyMenu: any) {
    if (!weeklyMenu) return []
    return Object.keys(weeklyMenu.days).map((date) => {
      const meal = weeklyMenu.days[date] || {}
      return {
        date,
        breakfast: meal.breakfast || '未设置',
        lunch: meal.lunch || '未设置',
        dinner: meal.dinner || '未设置',
      }
    })
  },












  // 一键填入 7 天空模板，照着图片把菜名补到对应餐别后面即可。
  insertTemplate() {
    // D10 围观只读：禁止改动食谱
    if (this.data.isSpectator) return
    if (this.data.recognizedText.trim()) {
      wx.showModal({
        title: '覆盖当前文本？',
        content: '会用空白模板替换文本框里的内容，确定吗？',
        success: (res) => {
          if (res.confirm) this.fillTemplate()
        },
      })
      return
    }
    this.fillTemplate()
  },

  fillTemplate() {
    const text = DAY_LABELS.map(
      (label) => `${label}\n早饭：\n午饭：\n晚饭：`,
    ).join('\n')
    this.setData({ recognizedText: text })
    this.refreshPreview(text)
  },

  onInputText(event: any) {
    const value = event.detail.value
    this.setData({ recognizedText: value })
    this.refreshPreview(value)
  },

  // 把输入文本即时解析成「日期 → 三餐」预览，保存前可见
  refreshPreview(text: string) {
    if (!text.trim()) {
      this.setData({ previewDays: [] })
      return
    }
    const userId = getCurrentUserId()
    const parsed = parseWeeklyMenuText(text, this.data.weekStart, userId)
    this.setData({ previewDays: this.toDays(parsed) })
  },

  async saveMenu() {
    // D10 围观只读：禁止保存食谱
    if (this.data.isSpectator) return
    const { recognizedText, weekStart } = this.data
    if (!recognizedText.trim()) {
      wx.showToast({ title: '请输入食谱文本', icon: 'none' })
      return
    }
    const userId = getCurrentUserId()
    const weeklyMenu = parseWeeklyMenuText(recognizedText, weekStart, userId)
    weeklyMenu.sourceText = recognizedText
    wx.showLoading({ title: '保存中' })
    try {
      await saveWeeklyMenu(weeklyMenu)
      this.setData({
        weeklyMenu,
        weeklyMenuDays: this.toDays(weeklyMenu),
        previewDays: [], // 保存后收起预览，改看「已保存的当前周菜单」
      })
      wx.showToast({ title: '已保存周食谱', icon: 'success' })
    } catch (e) {
      reportError(e)
    } finally {
      wx.hideLoading()
    }
  },
})
