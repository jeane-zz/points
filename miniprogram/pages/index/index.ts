import {
  getCurrentUserId,
  getUser,
  getActiveTasks,
  fetchRecords,
  saveDailyRecord,
  computeStats,
  getWeekStart,
  fetchWeeklyMenu,
  getReminderSetting,
  pickEncouragement,
  getDateRange,
  getStatsRangeLabels,
  getFamilyId,
  isConfigReady,
  isSpectator,
  getActiveFamilyName,
  getInviteCode,
  formatDate,
  isRewardsEnabled,
  isCheckinEnabled,
  addBonusTask,
  removeBonusTask,
  addPenaltyTask,
  removePenaltyTask,
  PENALTY_PREFIX,
  DailyRecord,
  Task,
  MealStatus,
} from '../../utils/data'
import { TOPIC_BY_CATEGORY, CATEGORY_META, getTopicBag, TopicCategory, buildTabLabels, pickRandomTopic, pickTopic } from '../../utils/topics'
import { playEncouragement, playFail, isBgmEnabled, setBgmEnabled, startBgm, stopBgm } from '../../utils/sfx'
import { reportError } from '../../utils/error'
import { speak, stopTts, getIsPlaying, toggleTts } from '../../utils/tts'

interface DisplayTask extends Task {
  completed: boolean
  meal?: string // 仅早/午/晚饭使用，展示当周食谱对应菜品
  comic: number // 漫画背景主题 1-8
}

const MEAL_KEYS: Record<string, keyof MealStatus> = {
  breakfast: 'breakfast',
  lunch: 'lunch',
  dinner: 'dinner',
}

// 互动话题转盘：马卡龙调色盘，循环取色保证相邻扇区不撞色
const TOPIC_PALETTE = [
  '#FFE7BA', '#FFD6DE', '#C8F0D6', '#D6ECFB', '#FCE4EE',
  '#FFF1C9', '#E4FFE0', '#FCE0DA', '#D8F0C8', '#FFE0D0',
  '#FFDCC5', '#FFE0A8', '#C8F0E0', '#EAF6FF', '#F6EEFB',
]

// 为每个项目分配稳定的漫画背景主题（同一项目始终同一配色）
const COMIC_THEMES = 8
function comicTheme(taskId: string): number {
  let hash = 0
  for (let i = 0; i < taskId.length; i += 1) {
    hash = (hash * 31 + taskId.charCodeAt(i)) % 100000
  }
  return (hash % COMIC_THEMES) + 1
}

// 按当前时段生成欢迎语（早/午/晚问候）
function buildGreeting(_name: string): string {
  const h = new Date().getHours()
  if (h < 6) return '夜深啦，注意休息哦'
  if (h < 11) return '早上好呀'
  if (h < 14) return '中午好'
  if (h < 18) return '下午好'
  return '晚上好'
}

Page({
  // 页面实例字段（非渲染数据）：缓存统计区间记录与当天记录对象，
  // 供打卡乐观更新时本地改动 + 纯函数重算统计，避免每次操作都重新请求。
  statsRecords: [] as DailyRecord[],
  dayRecord: null as DailyRecord | null,
  todayMenu: {} as MealStatus,
  // 缩略条吸顶阈值（完整统计区高度，px）；滚过它就吸顶
  collapseThreshold: 160,
  // 加载令牌：每次 loadPageData 自增，异步返回时若已被更新的请求覆盖则作废，
  // 避免慢请求把过期日期的记录覆盖到当前视图（跨天打卡错乱的根因）
  loadToken: 0,

  data: {
    // 首页顶部分类：checkin=打卡（原首页全部功能）/ game=游戏（分类入口卡片页）
    activeTab: 'checkin' as 'checkin' | 'game',
    currentUser: { name: '', emoji: '', avatar: '' } as { name: string; emoji?: string; avatar?: string },
    greeting: '',
    currentDate: '',
    startDate: '',
    endDate: '',
    taskList: [] as DisplayTask[],
    bonusList: [] as DisplayTask[],
    penaltyList: [] as DisplayTask[],
    newBonusName: '',
    newPenaltyName: '',
    stats: { daily: { date: '', score: 0 }, weekly: 0, monthly: 0 },
    statsRange: { daily: '', weekly: '', monthly: '' },
      showWallet: false, // 是否展示积分钱包入口（管理员开启积分兑换后）
    showCheckin: true, // 是否展示个人打卡入口（本地偏好，默认开启）
    isSpectator: false, // 当前是否为围观只读视图（D6/D7）
    spectatorName: '', // 围观横幅显示的家庭名
    collapsed: false, // 是否已吸顶为缩略条（修改点 2）
    bgmOn: false, // 背景音开关
    // 今日目标进度（P1：进度环可视化）
    goalCount: 0,
    doneCount: 0,
    ringPercent: 0,
    // 互动话题（幸运大转盘）：扇区颜色 + 转出结果 + 分类
    slices: [] as { color: string }[],
    showTopic: false,
    topic: '',
    nextIndex: -1,
    topicCategory: '' as TopicCategory | '', // 空=随机模式（默认），非空=已手动锁定该分类
    resultCategory: '' as TopicCategory | '', // 本次转出结果所属分类（仅用于结果显示判断）
    topicCategories: Object.keys(CATEGORY_META) as TopicCategory[],
    topicTabLabelMap: {} as Record<string, string>,
    ttsPlaying: false, // 朗诵是否正在播放
    topicQuestion: '', // 数学题的题目部分（按 \n 拆分后的第一段）
    topicAnswer: '', // 数学题的答案部分（按 \n 拆分后的第二段）
    showAnswer: false, // 数学题答案是否已展开
  },

  onLoad() {
    // 默认随机模式：转盘扇区 = 16 个分类（每类一扇区），转一次 = 随机主题 + 随机话题
    const cats = Object.keys(CATEGORY_META)
    this.setData({
      slices: cats.map((_, i) => ({ color: TOPIC_PALETTE[i % TOPIC_PALETTE.length] })),
      nextIndex: -1, // 随机模式下不预设落点
      topicTabLabelMap: buildTabLabels(),
    })
  },

  async onShow() {
    // 同步背景音开关状态；若已开启则续播（幂等，不会重头放）
    this.setData({ bgmOn: isBgmEnabled() })
    startBgm()
    // D6/D7：围观只读视图标记（B4 getRole()→'spectator' 已生效）
    const spectator = isSpectator()
    this.setData({ isSpectator: spectator, spectatorName: getActiveFamilyName() })
    await this.loadPageData(this.data.currentDate || formatDate(new Date()))
    this.maybeRemind()
  },

  // E4 围观视图「申请加入」入口：复用 join 页完成昵称填写 + requestJoin + 等待审核
  onApplyJoin() {
    const code = getInviteCode()
    if (!code) {
      wx.showToast({ title: '缺少邀请码', icon: 'none' })
      return
    }
    wx.navigateTo({ url: `/pages/join/join?mode=request&inviteCode=${code}` })
  },

  // 背景音开关
  onToggleBgm() {
    const next = !this.data.bgmOn
    setBgmEnabled(next)
    this.setData({ bgmOn: next })
    if (next) {
      startBgm()
    } else {
      stopBgm()
    }
  },

  async loadPageData(currentDate: string) {
    // 每次加载自增令牌；异步返回时若已被更新的请求覆盖则作废，避免覆盖当前视图
    const myToken = (this.loadToken = this.loadToken + 1)
    // 首次进入才显示「加载中」；从子页返回是静默刷新，避免每次都闪 loading。
    // 注意：必须在 await getApp().ready 之前就 showLoading，否则 bootstrap
    //（云端拉家庭/config，冷启动常需 2~5s）等待期间会一直白屏，等 ready
    // 后才短暂出现 loading —— 这正是「空屏很久后才显示加载中」的根因。
    const firstLoad = this.data.taskList.length === 0
    if (firstLoad) wx.showLoading({ title: '加载中' })
    // 等待 app bootstrap 完成家庭/config 解析，避免读到空数据
    await getApp<IAppOption>().ready
    if (!getFamilyId() || !isConfigReady()) return
    const userId = getCurrentUserId()
    const currentUser = getUser(userId) || { name: '', emoji: '' }
    const { start, end } = getDateRange()
    const weekStart = getWeekStart(currentDate)
    try {
      const today = new Date()
      const todayKey = formatDate(today)
      const monthStart = `${today.getFullYear()}-${(today.getMonth() + 1).toString().padStart(2, '0')}-01`
      const weekStartToday = getWeekStart(today)
      // 统计区间起点取「本月1号 / 本周周一 / 当前选中日」三者最早，
      // 这样一次 fetchRecords 既覆盖统计窗口、又包含当天记录，省掉单独查当天。
      let fetchStart = weekStartToday < monthStart ? weekStartToday : monthStart
      if (currentDate < fetchStart) fetchStart = currentDate

      // 记录与食谱两个云调用并行，4 次串行 → 1 次往返
      const [statsRecords, weeklyMenu] = await Promise.all([
        fetchRecords(userId, fetchStart, todayKey),
        fetchWeeklyMenu(userId, weekStart),
      ])
      this.statsRecords = statsRecords

      // 慢请求返回时，若用户已切到其它日期（有更新的请求），本次结果作废，避免覆盖当前视图
      if (myToken !== this.loadToken) return

      // 从已拉到的记录里取当天记录；没有则建一条空记录并纳入统计数组
      let dayRecord = statsRecords.find((r) => r.userId === userId && r.date === currentDate) || null
      if (!dayRecord) {
        dayRecord = { userId, date: currentDate, completedTaskIds: [], mealStatus: {} }
        statsRecords.push(dayRecord)
      }
      this.dayRecord = dayRecord

      const todayMenu: MealStatus = (weeklyMenu && weeklyMenu.days || {})[currentDate] || {}
      this.todayMenu = todayMenu

      this.setData({
        currentUser,
        greeting: buildGreeting(currentUser.name),
        currentDate,
        startDate: start,
        endDate: end,
        stats: computeStats(statsRecords, userId, todayKey),
        statsRange: getStatsRangeLabels(),
      })
      this.renderTasks()
    } finally {
      if (firstLoad) wx.hideLoading()
    }
  },

  // 依据当前 dayRecord + 当天食谱，重建打卡/加分列表（纯本地，无网络）
  renderTasks() {
    const userId = getCurrentUserId()
    const currentDate = this.data.currentDate
    const record = this.dayRecord || { userId, date: currentDate, completedTaskIds: [], mealStatus: {} }
    const todayMenu = this.todayMenu
    const taskList: DisplayTask[] = []
    const bonusList: DisplayTask[] = []
    const penaltyList: DisplayTask[] = []
    getActiveTasks(userId, currentDate).forEach((task) => {
      const display: DisplayTask = {
        ...task,
        completed: record.completedTaskIds.indexOf(task.id) !== -1,
        comic: comicTheme(task.id),
      }
      const mealKey = MEAL_KEYS[task.id]
      if (mealKey) {
        display.meal = todayMenu[mealKey] || '未识别食谱'
      }
      if (task.type === 'bonus') {
        bonusList.push(display)
      } else if (task.type === 'penalty') {
        penaltyList.push(display)
      } else {
        taskList.push(display)
      }
    })
    const allItems = [...taskList, ...bonusList, ...penaltyList]
    const goalCount = allItems.length
    const doneCount = allItems.filter((t) => t.completed).length
    const ringPercent = goalCount ? Math.round((doneCount / goalCount) * 100) : 0
    this.setData({
      taskList,
      bonusList,
      penaltyList,
      showWallet: isRewardsEnabled(),
      showCheckin: isCheckinEnabled(),
      goalCount,
      doneCount,
      ringPercent,
    })
  },

  onDateChange(event: any) {
    this.loadPageData(event.detail.value)
  },

  // 首次渲染后测量完整统计区高度，作为吸顶阈值
  onReady() {
    this.measureHero()
  },

  measureHero() {
    wx.createSelectorQuery()
      .in(this)
      .select('.home-hero')
      .boundingClientRect((rect) => {
        if (rect && rect.height) {
          // 统计区大部分滚出后再吸顶，减一点余量更跟手
          this.collapseThreshold = Math.max(60, rect.height - 40)
        }
      })
      .exec()
  },

  // 列表滚动：滚过完整统计区高度就把缩略条吸顶
  onScroll(event: any) {
    if (!this.collapseThreshold) this.measureHero()
    const collapsed = event.detail.scrollTop >= this.collapseThreshold
    if (collapsed !== this.data.collapsed) {
      this.setData({ collapsed })
    }
  },

  // 打卡：乐观更新——立即本地翻转 + 重算统计，保存在后台异步进行，失败回滚
  toggleTask(event: any) {
    // D7 围观只读：禁止修改任何家庭数据
    if (isSpectator()) return
    const viewDate = this.data.currentDate
    const record = this.dayRecord
    // 视图日期与缓存记录日期不一致（日期切换异步期间）时放弃，避免把勾选写到错误的日期
    if (!record || record.date !== viewDate) return
    const taskId = event.currentTarget.dataset.taskid
    const userId = getCurrentUserId()
    const todayKey = formatDate(new Date())

    const index = record.completedTaskIds.indexOf(taskId)
    const wasCompleted = index >= 0
    if (wasCompleted) {
      record.completedTaskIds.splice(index, 1)
    } else {
      record.completedTaskIds.push(taskId)
    }

    // 立即反映到 UI（record 是 statsRecords 里的同一对象引用，统计随之更新）
    this.renderTasks()
    this.setData({ stats: computeStats(this.statsRecords, userId, todayKey) })
    // 本次操作对得分的影响：勾选加分/固定项 +1、勾选减分项 -1，取消则相反
    const isPenalty = taskId.indexOf(PENALTY_PREFIX) === 0
    const delta = (wasCompleted ? -1 : 1) * (isPenalty ? -1 : 1)
    if (delta > 0) {
      // 加分：显示鼓励语 toast + 播放对应童声 + 轻震动
      const enc = pickEncouragement()
      wx.showToast({ title: enc.text, icon: 'none', duration: 1500 })
      playEncouragement(enc.index)
      wx.vibrateShort({ type: 'light' })
    } else {
      // 扣分：失败音
      playFail()
    }

    // 后台保存；失败则回滚本地状态并提示（写入当前视图日期，确保不会落到过期日期的记录上）
    saveDailyRecord({
      userId: record.userId,
      date: viewDate,
      completedTaskIds: record.completedTaskIds.slice(),
      mealStatus: record.mealStatus,
    }).catch((e) => {
      const i = record.completedTaskIds.indexOf(taskId)
      if (wasCompleted) {
        if (i < 0) record.completedTaskIds.push(taskId)
      } else if (i >= 0) {
        record.completedTaskIds.splice(i, 1)
      }
      this.renderTasks()
      this.setData({ stats: computeStats(this.statsRecords, userId, todayKey) })
      reportError(e)
    })
  },

  // 加分项：可编辑模式，支持随时增删
  onBonusInput(event: any) {
    this.setData({ newBonusName: event.detail.value })
  },

  addBonus() {
    const name = this.data.newBonusName.trim()
    if (!name) {
      wx.showToast({ title: '请输入加分项名称', icon: 'none' })
      return
    }
    addBonusTask(getCurrentUserId(), name)
    this.setData({ newBonusName: '' })
    this.renderTasks() // 加分项属内存 config，改完直接重渲染，无需重拉记录
  },

  removeBonus(event: any) {
    const taskId = event.currentTarget.dataset.taskid
    wx.showModal({
      title: '删除加分项',
      content: '确定要删除该加分项吗？',
      success: (res) => {
        if (res.confirm) {
          removeBonusTask(getCurrentUserId(), taskId)
          this.renderTasks()
        }
      },
    })
  },

  // 减分项：与加分项对称，完成即扣 1 分
  onPenaltyInput(event: any) {
    this.setData({ newPenaltyName: event.detail.value })
  },

  addPenalty() {
    const name = this.data.newPenaltyName.trim()
    if (!name) {
      wx.showToast({ title: '请输入减分项名称', icon: 'none' })
      return
    }
    addPenaltyTask(getCurrentUserId(), name)
    this.setData({ newPenaltyName: '' })
    this.renderTasks()
  },

  removePenalty(event: any) {
    const taskId = event.currentTarget.dataset.taskid
    wx.showModal({
      title: '删除减分项',
      content: '确定要删除该减分项吗？',
      success: (res) => {
        if (res.confirm) {
          removePenaltyTask(getCurrentUserId(), taskId)
          this.renderTasks()
        }
      },
    })
  },

  // 首页顶部「打卡 / 游戏」分类切换（页面内自定义 tab，不引入原生 tabBar）
  onSwitchTab(event: any) {
    const tab = event.currentTarget.dataset.tab as 'checkin' | 'game'
    if (tab === this.data.activeTab) return
    // 离开打卡 tab 时收起吸顶缩略条，避免残留到小游戏 tab；朗诵一并停止
    this.setData({ activeTab: tab, collapsed: false })
    stopTts()
    this.setData({ ttsPlaying: false })
    // 切回打卡时重新测量 hero 高度，保证吸顶阈值正确
    if (tab === 'checkin') this.measureHero()
  },

  navigate(event: any) {
    const page = event.currentTarget.dataset.page
    wx.navigateTo({ url: `/pages/${page}/${page}` })
  },

  onGoCheckin() {
    wx.navigateTo({ url: '/pages/checkin/checkin' })
  },

  // 切换互动话题分类：手动选中某分类后，转盘只在该分类内随机抽话题
  onSwitchTopicCategory(e: WechatMiniprogram.TouchEvent) {
    const category = e.currentTarget.dataset.category as TopicCategory
    if (category === this.data.topicCategory) return
    // 切换分类时停止朗诵
    stopTts()
    this.setData({ ttsPlaying: false })
    const bag = getTopicBag(category)
    const topics = TOPIC_BY_CATEGORY[category]
    this.setData({
      topicCategory: category,
      slices: topics.map((_, i) => ({ color: TOPIC_PALETTE[i % TOPIC_PALETTE.length] })),
      showTopic: false,
      topic: '',
      resultCategory: '',
      topicQuestion: '',
      topicAnswer: '',
      showAnswer: false,
      nextIndex: bag.next(),
    })
  },

  // 幸运大转盘转出结果：
  // - topicCategory 为空（默认）→ 随机主题 + 随机话题
  // - topicCategory 已锁定（手动点了 tab）→ 仅在该分类内随机话题
  onTopicResult() {
    const locked = this.data.topicCategory
    const result = locked
      ? { category: locked, text: pickTopic(locked).text }
      : pickRandomTopic()
    const { category, text } = result
    // 数学题：按 \n 拆分出题目和答案，先只显示题目，点"看答案"才展开
    if (category === 'math') {
      const parts = text.split('\n')
      this.setData({
        showTopic: true,
        topic: text,
        resultCategory: category,
        topicQuestion: parts[0] || text,
        topicAnswer: parts.slice(1).join('\n') || '',
        showAnswer: false,
        nextIndex: locked ? getTopicBag(locked).next() : -1,
      })
      return
    }
    this.setData({
      showTopic: true,
      topic: text,
      resultCategory: category,
      topicQuestion: '',
      topicAnswer: '',
      showAnswer: false,
      nextIndex: locked ? getTopicBag(locked).next() : -1,
    })
  },

  // 数学题：点击展开答案
  onShowAnswer() {
    this.setData({ showAnswer: true })
  },

  // 再次转动：先收起上次结果，转盘中心按钮会触发新一轮旋转
  onSpinAgain() {
    stopTts()
    this.setData({ showTopic: false, ttsPlaying: false, showAnswer: false, resultCategory: '' })
  },

  // 朗诵按钮：调用 TTS 朗读当前话题文本
  onToggleSpeak() {
    if (this.data.ttsPlaying) {
      // 暂停朗诵
      toggleTts()
      this.setData({ ttsPlaying: false })
      return
    }

    // 如果之前暂停了，恢复播放
    if (getIsPlaying()) {
      // 实际上暂停后 isPlaying 为 false，这里尝试恢复
      toggleTts()
      this.setData({ ttsPlaying: true })
      return
    }

    const { topic, topicCategory } = this.data
    if (!topic) return

    // 提取朗读内容：古诗/qna 用中文，英语取第一行英文部分（去掉中文翻译）
    let content = topic
    const lang: 'zh_CN' | 'en_US' = topicCategory === 'word' ? 'en_US' : 'zh_CN'

    if (topicCategory === 'word') {
      // 英语类：只读英文部分（第一行）
      const parts = topic.split('\n')
      content = parts[0] || topic
      // 去掉首尾标点，让朗读更自然
      content = content.replace(/[!?.,;:]$/, '')
    }

    if (topicCategory === 'poem') {
      // 古诗类：保留名称和作者，格式化为适合朗读的文本
      // 示例：《静夜思》·李白\n床前明月光... → 静夜思，李白。床前明月光...
      content = topic
        .replace(/[《》]/g, '')   // 去掉书名号
        .replace(/·/g, '，')      // · 替换为逗号（分隔名称和作者）
        .replace(/\n/g, '。')     // 换行替换为句号（TTS 自然停顿）
        .replace(/。。/g, '。')   // 合并连续句号
        .trim()
    }

    if (topicCategory === 'qna') {
      // 十万个为什么：去换行，直接用逗号分隔问答
      // 示例：为什么天是蓝色的？\n因为阳光... → 为什么天是蓝色的？因为阳光...
      content = topic.replace(/\n/g, '').trim()
    }

    if (topicCategory === 'math') {
      // 数学类：替换符号为中文表达，适合 TTS 朗读
      // 示例：12 + 8 = ？\n20 → 12加8等于多少？，答案为：20
      content = topic
        .replace(/×/g, '乘以')
        .replace(/÷/g, '除以')
        .replace(/\+/g, '加')
        .replace(/−/g, '减')
        .replace(/＝/g, '等于')
        .replace(/=/g, '等于')
        .replace(/\？/g, '多少')
        .replace(/\?/g, '多少')
        .replace(/___/g, '多少')
        .replace(/____/g, '多少')
        .replace(/\n/g, '，答案为：')
        .trim()
    }

    this.setData({ ttsPlaying: true })

    speak({
      content,
      lang,
      onLoading: () => {
        wx.showLoading({ title: '正在生成朗诵...' })
      },
      onReady: () => {
        wx.hideLoading()
      },
      onError: () => {
        wx.hideLoading()
        this.setData({ ttsPlaying: false })
      },
    })

    // 监听播放结束（通过轮询或 InnerAudioContext 的 onEnded 已在 speak 中处理）
    // 这里使用一个延时轮询来同步状态
    const checkPlaying = setInterval(() => {
      if (!getIsPlaying()) {
        this.setData({ ttsPlaying: false })
        clearInterval(checkPlaying)
      }
    }, 500)

    // 防止轮询泄漏：30 秒后自动停止
    setTimeout(() => {
      clearInterval(checkPlaying)
      if (this.data.ttsPlaying && !getIsPlaying()) {
        this.setData({ ttsPlaying: false })
      }
    }, 30000)
  },

  onHide() {
    // 页面隐藏时停止朗诵
    stopTts()
    this.setData({ ttsPlaying: false })
  },

  // 积分提醒（需求 5，每晚 8:30）。小程序无法在关闭后本地定时弹通知，
  // 此处作为占位：打开小程序时若已过提醒时间且当天还没记录积分，则弹窗提醒。
  // TODO: 接入 wx.requestSubscribeMessage + 服务端定时推送可实现真正的离线提醒。
  async maybeRemind() {
    await getApp<IAppOption>().ready
    if (!getFamilyId() || !isConfigReady()) return
    const reminder = getReminderSetting()
    if (!reminder.enabled) return
    const today = formatDate(new Date())
    if (this.data.currentDate !== today) return

    const now = new Date()
    const [h, m] = reminder.time.split(':').map((v) => parseInt(v, 10))
    const past = now.getHours() > h || (now.getHours() === h && now.getMinutes() >= m)
    if (!past) return

    // 复用 loadPageData 已加载的当天记录，避免再发一次云请求
    const record = this.dayRecord
    if (record && record.date === today && record.completedTaskIds.length > 0) return

    wx.showModal({
      title: '积分提醒',
      content: `已经${reminder.time}啦，今天还没有记录积分哦，快来打卡吧！`,
      showCancel: false,
      confirmText: '去打卡',
    })
  },
})
