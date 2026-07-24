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
import { recognizeImage } from '../../utils/ocr'

const DAY_LABELS = ['星期一', '星期二', '星期三', '星期四', '星期五', '星期六', '星期日']

Page({
  data: {
    weekStart: '',
    recognizedText: '',
    imagePath: '',
    recognizing: false,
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
      imagePath: (weeklyMenu && weeklyMenu.imagePath) || '',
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

  // 选择食谱图片：选图后自动 OCR 识别并填入文本框，识别失败/不可用时
  // 无缝退回手动录入（图片仍作为对照参考显示）。
  // chooseImage() {
  //   wx.chooseMedia({
  //     count: 1,
  //     mediaType: ['image'],
  //     sourceType: ['album', 'camera'],
  //     success: (res) => {
  //       const path = res.tempFiles[0].tempFilePath
  //       this.setData({ imagePath: path })
  //       this.runOcr(path)
  //     },
  //   })
  // },

  async runOcr(tempFilePath: string) {
    if (this.data.recognizing) return
    this.setData({ recognizing: true })
    wx.showLoading({ title: '识别中…', mask: true })
    try {
      const text = await recognizeImage(tempFilePath)
      this.setData({ recognizedText: text })
      this.refreshPreview(text)
      wx.showToast({ title: '识别完成，请核对', icon: 'none' })
    } catch (err: any) {
      const msg = (err && err.message) || '识别失败，请手动录入'
      wx.showToast({ title: msg, icon: 'none', duration: 2500 })
    } finally {
      wx.hideLoading()
      this.setData({ recognizing: false })
    }
  },

  
    // 触发OCR识别
    chooseImage() {
      wx.chooseMedia({
        count: 1,
        mediaType: ['image'],
        sourceType: ['camera', 'album'],
        sizeType: ['compressed'], // 压缩图避免过大
        success: (res) => {
          const tempPath = res.tempFiles[0].tempFilePath
          wx.showLoading({ title: '文字识别中...', mask: true })

          // 调用服务市场OCR（wx.serviceMarket 未在类型声明中，运行时存在，故 cast）
          const serviceMarket = (wx as any).serviceMarket
          serviceMarket.invokeService({
            service: 'wx79ac3de8be320b71', // 固定服务商ID
            api: 'OcrAllInOne', // 固定接口名
            data: {
              // 本地文件路径转CDN
              img_url: new serviceMarket.CDN({
                type: 'filePath',
                filePath: tempPath
              }),
              data_type: 3, // 固定3：文件路径模式
              ocr_type: 8   // 8=通用印刷体识别
            }
          }).then((ret: any) => {
            wx.hideLoading()
            console.log('OCR原始返回数据：', ret.data)
            // 提取识别文字数组
            const itemList = ret.data.ocr_comm_res.items
            const textArr = itemList.map((item: any) => item.text)
            const fullText = textArr.join('\n')
            this.setData({ recognizedText: fullText })
            this.refreshPreview(fullText)
            wx.showToast({ title: '识别完成，请核对', icon: 'none' })
          }).catch((err: any) => {
            wx.hideLoading()
            console.error('OCR调用失败：', err)
            wx.showModal({
              title: '识别失败',
              content: err.errMsg || '次数不足/未绑定小程序',
              showCancel: false
            })
          })
        },
        fail: () => {
          wx.showToast({ title: '取消选择图片', icon: 'none' })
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
    const { recognizedText, weekStart, imagePath } = this.data
    if (!recognizedText.trim()) {
      wx.showToast({ title: '请输入食谱文本', icon: 'none' })
      return
    }
    const userId = getCurrentUserId()
    const weeklyMenu = parseWeeklyMenuText(recognizedText, weekStart, userId)
    weeklyMenu.imagePath = imagePath || undefined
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
      wx.showToast({ title: '保存失败，请重试', icon: 'none' })
    } finally {
      wx.hideLoading()
    }
  },
})
