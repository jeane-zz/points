const cloud = require('wx-server-sdk')
const { generateCode, isValidCode } = require('./lib/invite')
const { createLearningStore } = require('./lib/learning')

cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

const ok = (data) => ({ ok: true, data })
const fail = (error) => ({ ok: false, error })

// ---------- 个人打卡工具函数 ----------
const CATEGORY_COLORS = [
  '#FF6B6B', '#FF8E72', '#FFB347', '#FFD166', '#06D6A0', '#118AB2',
  '#073B4C', '#9D4EDD', '#C77DFF', '#E0AAFF', '#F72585', '#B5179E',
  '#7209B7', '#560BAD', '#480CA8', '#3A0CA3', '#3F37C9', '#4361EE',
  '#4895EF', '#4CC9F0', '#2EC4B6', '#E56B6F', '#EAAC8B', '#F4A261',
  '#E9C46A', '#2A9D8F', '#264653', '#E76F51', '#F4D35E', '#8AC926',
]

const PRESET_CATEGORIES = [
  { id: 'health', name: '健康', color: '#4CAF50' },
  { id: 'habit', name: '习惯', color: '#2196F3' },
  { id: 'discipline', name: '自律', color: '#9C27B0' },
  { id: 'relax', name: '放松', color: '#FF9800' },
  { id: 'learn', name: '学习', color: '#00BCD4' },
  { id: 'other', name: '其他', color: '#9E9E9E' },
]

const PRESET_PROJECTS = [
  { name: '早起（7:00之前）', type: 'once', categoryId: 'health' },
  { name: '早睡（22:30之前）', type: 'once', categoryId: 'health' },
  { name: '洗漱', type: 'once', categoryId: 'habit' },
  { name: '刷牙', type: 'once', categoryId: 'habit' },
  { name: '洗澡', type: 'once', categoryId: 'habit' },
  { name: '喝水', type: 'multi', categoryId: 'health' },
  { name: '望远', type: 'multi', categoryId: 'relax' },
  { name: '读书', type: 'multi', categoryId: 'learn' },
  { name: '运动', type: 'multi', categoryId: 'health' },
  { name: '每小时起身活动5分钟', type: 'once', categoryId: 'health' },
  { name: '放空10分钟', type: 'once', categoryId: 'relax' },
  { name: '30分钟无电子时光', type: 'once', categoryId: 'discipline' },
  { name: '制定一日计划', type: 'once', categoryId: 'discipline' },
  { name: '复盘一日', type: 'once', categoryId: 'discipline' },
]

function getCategoryMap(categories) {
  const map = {}
  const presetIdToDbId = {}
  categories.forEach((c) => {
    const preset = PRESET_CATEGORIES.find((p) => p.id === c._id)
    if (preset) presetIdToDbId[preset.id] = c._id
  })
  PRESET_CATEGORIES.forEach((c) => {
    const id = presetIdToDbId[c.id] || c.id
    map[id] = { _id: id, name: c.name, color: c.color, isCustom: false }
  })
  categories.forEach((c) => { map[c._id] = c })
  return map
}

function buildCategoryIdMap(categories) {
  const map = {}
  categories.forEach((c) => {
    const preset = PRESET_CATEGORIES.find((p) => p.id === c._id)
    if (preset) map[preset.id] = c._id
  })
  PRESET_CATEGORIES.forEach((p) => {
    if (!map[p.id]) map[p.id] = p.id
  })
  return map
}

function todayDate() {
  const now = Date.now()
  return new Date(now + 8 * 3600 * 1000).toISOString().slice(0, 10)
}

function formatDateTime(d) {
  const pad = (n) => n.toString().padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

async function initCheckinCategories(openid) {
  const existing = await db.collection('checkinCategories').where({ userId: openid }).count()
  if (existing.total > 0) return
  const batch = PRESET_CATEGORIES.map((c) => ({
    data: {
      userId: openid,
      name: c.name,
      color: c.color,
      isCustom: false,
      createdAt: db.serverDate(),
    },
  }))
  for (const item of batch) {
    await db.collection('checkinCategories').add(item)
  }
}

async function initCheckinProjects(openid) {
  const existing = await db.collection('checkinProjects').where({ userId: openid }).count()
  if (existing.total > 0) return
  const catMap = {}
  PRESET_CATEGORIES.forEach((c) => { catMap[c.id] = c })
  const batch = PRESET_PROJECTS.map((p, index) => ({
    data: {
      userId: openid,
      name: p.name,
      type: p.type,
      categoryId: p.categoryId,
      categoryName: catMap[p.categoryId].name,
      categoryColor: catMap[p.categoryId].color,
      isPreset: true,
      sortOrder: index,
      enabled: true,
      createdAt: db.serverDate(),
      updatedAt: db.serverDate(),
    },
  }))
  for (const item of batch) {
    await db.collection('checkinProjects').add(item)
  }
}

async function getCheckinProjects(openid, includeDisabled) {
  await initCheckinCategories(openid)
  await initCheckinProjects(openid)
  const where = { userId: openid }
  if (!includeDisabled) where.enabled = true
  const [projectRes, categoryRes] = await Promise.all([
    db.collection('checkinProjects').where(where).orderBy('sortOrder', 'asc').get(),
    db.collection('checkinCategories').where({ userId: openid }).orderBy('createdAt', 'asc').get(),
  ])
  return ok({ projects: projectRes.data, categories: categoryRes.data })
}

async function getProject(openid, projectId) {
  const res = await db.collection('checkinProjects').doc(projectId).get().catch(() => null)
  if (!res || !res.data || res.data.userId !== openid) return null
  return res.data
}

async function getCategory(openid, categoryId) {
  const res = await db.collection('checkinCategories').doc(categoryId).get().catch(() => null)
  if (!res || !res.data || res.data.userId !== openid) return null
  return res.data
}

async function saveCheckinProject(openid, project) {
  if (!project || !project.name || !project.name.trim()) return fail('项目名称不能为空')
  const name = project.name.trim()
  if (name.length > 15) return fail('项目名称需 1-15 字')
  if (!project.type || (project.type !== 'once' && project.type !== 'multi')) return fail('项目类型错误')
  if (!project.categoryId) return fail('请选择分类')

  const category = await getCategory(openid, project.categoryId)
  if (!category) return fail('分类不存在')

  const now = db.serverDate()
  if (project._id) {
    const existing = await getProject(openid, project._id)
    if (!existing) return fail('项目不存在')
    const updateData = {
      name,
      type: project.type,
      categoryId: project.categoryId,
      categoryName: category.name,
      categoryColor: category.color,
      updatedAt: now,
    }
    if (typeof project.enabled === 'boolean') updateData.enabled = project.enabled
    if (typeof project.sortOrder === 'number') updateData.sortOrder = project.sortOrder
    await db.collection('checkinProjects').doc(project._id).update({ data: updateData })
    return ok({
      _id: project._id,
      name,
      type: project.type,
      categoryId: project.categoryId,
      categoryName: category.name,
      categoryColor: category.color,
      isPreset: existing.isPreset,
      sortOrder: typeof project.sortOrder === 'number' ? project.sortOrder : existing.sortOrder,
      enabled: typeof project.enabled === 'boolean' ? project.enabled : existing.enabled,
    })
  }

  const customCount = await db.collection('checkinProjects').where({ userId: openid, isPreset: false }).count()
  if (customCount.total >= 20) return fail('最多添加 20 个自定义项目')

  const countRes = await db.collection('checkinProjects').where({ userId: openid }).count()
  const sortOrder = countRes.total
  const addRes = await db.collection('checkinProjects').add({
    data: {
      userId: openid,
      name,
      type: project.type,
      categoryId: project.categoryId,
      categoryName: category.name,
      categoryColor: category.color,
      isPreset: false,
      sortOrder,
      enabled: true,
      createdAt: now,
      updatedAt: now,
    },
  })
  return ok({
    _id: addRes._id,
    userId: openid,
    name,
    type: project.type,
    categoryId: project.categoryId,
    categoryName: category.name,
    categoryColor: category.color,
    isPreset: false,
    sortOrder,
    enabled: true,
  })
}

async function saveCheckinProjectOrder(openid, orderIds) {
  if (!Array.isArray(orderIds)) return fail('参数错误')
  for (let i = 0; i < orderIds.length; i += 1) {
    const project = await getProject(openid, orderIds[i])
    if (!project) return fail('项目不存在')
    await db.collection('checkinProjects').doc(orderIds[i]).update({
      data: { sortOrder: i, updatedAt: db.serverDate() },
    })
  }
  return ok({ updated: true })
}

async function deleteCheckinProject(openid, projectId) {
  const existing = await getProject(openid, projectId)
  if (!existing) return fail('项目不存在')
  if (existing.isPreset) return fail('预置项目不可删除')
  await db.collection('checkinProjects').doc(projectId).remove()
  return ok({ deleted: true })
}

async function saveCheckinCategory(openid, category) {
  if (!category || !category.name || !category.name.trim()) return fail('分类名称不能为空')
  const name = category.name.trim()
  if (name.length > 6) return fail('分类名称需 1-6 字')
  if (!category.color || !/^#[0-9A-Fa-f]{6}$/.test(category.color)) return fail('颜色格式错误')

  const now = db.serverDate()
  if (category._id) {
    const existing = await getCategory(openid, category._id)
    if (!existing) return fail('分类不存在')
    if (!existing.isCustom) {
      await db.collection('checkinCategories').doc(category._id).update({
        data: { name, updatedAt: now },
      })
      return ok({ _id: category._id, name, color: existing.color, isCustom: false })
    }
    await db.collection('checkinCategories').doc(category._id).update({
      data: { name, color: category.color, updatedAt: now },
    })
    return ok({ _id: category._id, name, color: category.color, isCustom: true })
  }

  const customCount = await db.collection('checkinCategories').where({ userId: openid, isCustom: true }).count()
  if (customCount.total >= 10) return fail('最多添加 10 个自定义分类')

  const addRes = await db.collection('checkinCategories').add({
    data: {
      userId: openid,
      name,
      color: category.color,
      isCustom: true,
      createdAt: now,
    },
  })
  return ok({ _id: addRes._id, name, color: category.color, isCustom: true })
}

async function deleteCheckinCategory(openid, categoryId) {
  const existing = await getCategory(openid, categoryId)
  if (!existing) return fail('分类不存在')
  if (!existing.isCustom) return fail('预定义分类不可删除')
  const related = await db.collection('checkinProjects').where({ userId: openid, categoryId }).count()
  if (related.total > 0) return fail('请先移除关联该分类的项目')
  await db.collection('checkinCategories').doc(categoryId).remove()
  return ok({ deleted: true })
}

async function getProjectRecords(openid, projectId, date) {
  const res = await db.collection('checkinRecords')
    .where({ userId: openid, projectId, date })
    .orderBy('timestamp', 'asc')
    .get()
  return res.data
}

async function saveCheckinRecord(openid, projectId, date, action) {
  const project = await getProject(openid, projectId)
  if (!project) return fail('项目不存在')
  if (!project.enabled) return fail('项目已停用')

  const records = await getProjectRecords(openid, projectId, date)
  const now = new Date()
  const timestamp = now.getTime()

  if (action === 'complete') {
    if (project.type === 'once') {
      if (records.length > 0) return ok({ count: 1, records })
      await db.collection('checkinRecords').add({
        data: {
          userId: openid,
          date,
          projectId,
          projectName: project.name,
          projectType: project.type,
          categoryId: project.categoryId,
          categoryColor: project.categoryColor,
          timestamp,
          count: 1,
        },
      })
      const updated = await getProjectRecords(openid, projectId, date)
      return ok({ count: 1, records: updated })
    }
    if (records.length >= 20) return fail('今日已达上限')
    const count = records.length + 1
    await db.collection('checkinRecords').add({
      data: {
        userId: openid,
        date,
        projectId,
        projectName: project.name,
        projectType: project.type,
        categoryId: project.categoryId,
        categoryColor: project.categoryColor,
        timestamp,
        count,
      },
    })
    const updated = await getProjectRecords(openid, projectId, date)
    return ok({ count, records: updated })
  }

  if (action === 'undo') {
    if (records.length === 0) return ok({ count: 0, records: [] })
    if (project.type === 'once') {
      await db.collection('checkinRecords').doc(records[0]._id).remove()
    } else {
      const last = records[records.length - 1]
      await db.collection('checkinRecords').doc(last._id).remove()
    }
    const updated = await getProjectRecords(openid, projectId, date)
    return ok({ count: updated.length, records: updated })
  }

  if (action === 'cancelAll') {
    for (const r of records) {
      await db.collection('checkinRecords').doc(r._id).remove()
    }
    return ok({ count: 0, records: [] })
  }

  return fail('未知操作')
}

async function getCheckinRecords(openid, date) {
  const target = date || todayDate()
  const res = await db.collection('checkinRecords')
    .where({ userId: openid, date: target })
    .orderBy('timestamp', 'desc')
    .get()
  return ok({ date: target, records: res.data })
}

function buildDailyStats(records, categoryMap, categoryIdToDbId) {
  const byDate = {}
  records.forEach((r) => {
    if (!byDate[r.date]) {
      byDate[r.date] = { totalCount: 0, completedProjects: new Set(), byCategory: {} }
    }
    byDate[r.date].totalCount += 1
    byDate[r.date].completedProjects.add(r.projectId)
    const cid = (categoryIdToDbId && categoryIdToDbId[r.categoryId]) || r.categoryId || 'other'
    if (!byDate[r.date].byCategory[cid]) byDate[r.date].byCategory[cid] = 0
    byDate[r.date].byCategory[cid] += 1
  })
  return byDate
}

async function getWeekStats(openid, weekStart, weekEnd) {
  if (!weekStart || !weekEnd) return fail('缺少周范围参数')
  const res = await db.collection('checkinRecords')
    .where({ userId: openid, date: _.gte(weekStart).and(_.lte(weekEnd)) })
    .get()
  const records = res.data

  const categoryRes = await db.collection('checkinCategories').where({ userId: openid }).get()
  const categoryMap = getCategoryMap(categoryRes.data)
  const categoryIdToDbId = buildCategoryIdMap(categoryRes.data)
  const byDate = buildDailyStats(records, categoryMap, categoryIdToDbId)

  const dailyStats = []
  const dateCursor = new Date(weekStart)
  const endCursor = new Date(weekEnd)
  let totalCount = 0
  let checkinDays = 0

  while (dateCursor <= endCursor) {
    const key = formatDateKey(dateCursor)
    const day = byDate[key] || { totalCount: 0, completedProjects: new Set(), byCategory: {} }
    totalCount += day.totalCount
    if (day.totalCount > 0) checkinDays += 1
    dailyStats.push({
      date: key,
      totalCount: day.totalCount,
      completedProjects: day.completedProjects.size,
    })
    dateCursor.setDate(dateCursor.getDate() + 1)
  }

  const categoryBreakdown = []
  Object.keys(categoryMap).forEach((cid) => {
    const count = records.filter((r) => (categoryIdToDbId[r.categoryId] || r.categoryId || 'other') === cid).length
    if (count > 0) {
      categoryBreakdown.push({
        categoryId: cid,
        categoryName: categoryMap[cid].name,
        categoryColor: categoryMap[cid].color,
        count,
        percentage: Math.round((count / totalCount) * 100),
      })
    }
  })
  categoryBreakdown.sort((a, b) => b.count - a.count)

  const weeklySummary = {
    totalCount,
    checkinDays,
    avgDailyCount: checkinDays ? parseFloat((totalCount / 7).toFixed(1)) : 0,
  }
  return ok({ dailyStats, weeklySummary, categoryBreakdown, categories: categoryMap })
}

async function getMonthStats(openid, monthStart, monthEnd) {
  if (!monthStart || !monthEnd) return fail('缺少月范围参数')
  const res = await db.collection('checkinRecords')
    .where({ userId: openid, date: _.gte(monthStart).and(_.lte(monthEnd)) })
    .get()
  const records = res.data
  const categoryRes = await db.collection('checkinCategories').where({ userId: openid }).get()
  const categoryMap = getCategoryMap(categoryRes.data)
  const categoryIdToDbId = buildCategoryIdMap(categoryRes.data)
  const byDate = buildDailyStats(records, categoryMap, categoryIdToDbId)

  const dailyStats = []
  const dateCursor = new Date(monthStart)
  const endCursor = new Date(monthEnd)
  let totalCount = 0
  let checkinDays = 0
  let bestDayCount = 0
  let bestDayDate = ''
  const monthDays = parseInt(monthEnd.slice(8, 10), 10)

  while (dateCursor <= endCursor) {
    const key = formatDateKey(dateCursor)
    const day = byDate[key] || { totalCount: 0, completedProjects: new Set(), byCategory: {} }
    totalCount += day.totalCount
    if (day.totalCount > 0) {
      checkinDays += 1
      if (day.totalCount > bestDayCount) {
        bestDayCount = day.totalCount
        bestDayDate = key
      }
    }
    dailyStats.push({
      date: key,
      totalCount: day.totalCount,
      completedProjects: day.completedProjects.size,
    })
    dateCursor.setDate(dateCursor.getDate() + 1)
  }

  const categoryBreakdown = []
  Object.keys(categoryMap).forEach((cid) => {
    const count = records.filter((r) => (categoryIdToDbId[r.categoryId] || r.categoryId || 'other') === cid).length
    if (count > 0) {
      categoryBreakdown.push({
        categoryId: cid,
        categoryName: categoryMap[cid].name,
        categoryColor: categoryMap[cid].color,
        count,
        percentage: Math.round((count / totalCount) * 100),
      })
    }
  })
  categoryBreakdown.sort((a, b) => b.count - a.count)

  const monthlySummary = {
    totalCount,
    checkinDays: `${checkinDays}/${monthDays}`,
    bestDayCount,
    bestDayDate,
  }
  return ok({ dailyStats, monthlySummary, categoryBreakdown, categories: categoryMap })
}

function formatDateKey(date) {
  if (typeof date === 'string') return date
  const year = date.getFullYear()
  const month = (date.getMonth() + 1).toString().padStart(2, '0')
  const day = date.getDate().toString().padStart(2, '0')
  return `${year}-${month}-${day}`
}

// openid → 成员记录（含 familyId, role），无则 null
async function getMember(openid) {
  const res = await db.collection('members').doc(openid).get().catch(() => null)
  return res && res.data ? res.data : null
}

// 统一访问裁决：给定 openid 与目标 familyId，返回其与家庭的关系。
// member → 读写；spectator → 只读；null → 无权。
async function resolveFamilyAccess(openid, familyId) {
  const member = await getMember(openid)
  if (member && member.familyId === familyId) {
    return { kind: 'member', role: member.role, member }
  }
  const spec = await db.collection('spectators').where({ openid, familyId }).limit(1).get()
  if (spec && spec.data && spec.data.length) {
    return { kind: 'spectator' }
  }
  return null
}

// 确保 spectators 集合存在（幂等）。
// 集合创建属运维动作：云函数运行时 db.createCollection 若不存在则建，已存在则抛错被忽略。
// 这样围观相关动作首次调用时可自动建集合，无需手动去控制台；也可显式调 initCollections 预热。
async function ensureSpectatorsCollection() {
  try {
    await db.createCollection('spectators')
  } catch (e) {
    // 已存在 / 运行环境不支持 createCollection：忽略，写入时若缺失再处理
  }
}

// 为 spectators 建索引（幂等；已存在或运行时不支持则忽略）。
// 覆盖：按 openid 查我的围观列表、按 familyId 查本家庭围观者、按 (openid, familyId) 去重/移除。
async function ensureSpectatorsIndexes() {
  const indexes = [
    { name: 'idx_spectators_openid', keys: [{ name: 'openid', direction: 'asc' }] },
    { name: 'idx_spectators_familyId', keys: [{ name: 'familyId', direction: 'asc' }] },
    {
      name: 'idx_spectators_openid_familyId',
      keys: [
        { name: 'openid', direction: 'asc' },
        { name: 'familyId', direction: 'asc' },
      ],
    },
  ]
  for (const idx of indexes) {
    try {
      await db.createIndex({
        collectionName: 'spectators',
        name: idx.name,
        keys: idx.keys,
        unique: false,
      })
    } catch (e) {
      // 已存在 / 运行环境不支持 createIndex：忽略
    }
  }
}

// 学习方向 4 张集合（规格 4.1-B，沿用本项目小写复数命名惯例）：
// 与打卡方向物理分表，familyId 与 childId 必填且由云函数注入/校验。
const LEARNING_COLLECTIONS = ['answerRecords', 'progress', 'cardMasteries', 'assessments']

async function ensureLearningCollections() {
  const created = []
  for (const name of LEARNING_COLLECTIONS) {
    try {
      await db.createCollection(name)
      created.push(name)
    } catch (e) {
      // 集合已存在或运行时不支持 createCollection：幂等跳过
    }
  }
  return created
}

async function ensureLearningIndexes() {
  const asc = (name) => ({ name, direction: 'asc' })
  const indexes = [
    {
      collectionName: 'answerRecords',
      name: 'idx_answerRecords_family_child_module_at',
      keys: [asc('familyId'), asc('childId'), asc('moduleId'), asc('at')],
      unique: false,
    },
    {
      collectionName: 'progress',
      name: 'idx_progress_unique',
      keys: [asc('familyId'), asc('childId'), asc('moduleId')],
      unique: true,
    },
    {
      collectionName: 'progress',
      name: 'idx_progress_family_child',
      keys: [asc('familyId'), asc('childId')],
      unique: false,
    },
    {
      collectionName: 'cardMasteries',
      name: 'idx_cardMasteries_unique',
      keys: [asc('familyId'), asc('childId'), asc('cardId')],
      unique: true,
    },
    {
      collectionName: 'cardMasteries',
      name: 'idx_cardMasteries_due',
      keys: [asc('familyId'), asc('childId'), asc('nextReviewAt')],
      unique: false,
    },
    {
      collectionName: 'assessments',
      name: 'idx_assessments_family_child_createdAt',
      keys: [asc('familyId'), asc('childId'), asc('createdAt')],
      unique: false,
    },
  ]
  const created = []
  for (const idx of indexes) {
    try {
      await db.createIndex({
        collectionName: idx.collectionName,
        name: idx.name,
        keys: idx.keys,
        unique: idx.unique,
      })
      created.push(`${idx.collectionName}:${idx.name}`)
    } catch (e) {
      // 索引已存在或运行时不支持 createIndex：幂等跳过
    }
  }
  return created
}

// 一次性初始化集合与索引（运维/预热用），不依赖家庭身份
async function initCollections() {
  await ensureSpectatorsCollection()
  await ensureSpectatorsIndexes()
  const created = await ensureLearningCollections()
  const indexed = await ensureLearningIndexes()
  return ok({
    created: ['spectators'].concat(created),
    indexed: ['openid', 'familyId', 'openid+familyId'].concat(indexed),
  })
}

const DEFAULT_BUDGET_PLAN = { enabled: false, allocations: { cash: 30, thing: 40, fun: 30 } }

async function createFamily(openid, nickname) {
  // 生成不重复邀请码
  let inviteCode = ''
  for (let i = 0; i < 5; i += 1) {
    const candidate = generateCode()
    const dup = await db.collection('families').where({ inviteCode: candidate }).count()
    if (dup.total === 0) { inviteCode = candidate; break }
  }
  if (!inviteCode) return fail('邀请码生成失败，请重试')

  const name = (nickname || '').trim()
  // 家庭名称：由创建者昵称衍生，缺省为「我的家庭」；供切换器/「围观中」横幅展示
  const familyName = name ? `${name}的家庭` : '我的家庭'
  const familyRes = await db.collection('families').add({
    data: { inviteCode, ownerOpenid: openid, name: familyName, createdAt: db.serverDate() },
  })
  const familyId = familyRes._id

  await db.collection('members').doc(openid).set({
    data: {
      familyId, role: 'admin', nickname: name, joinedAt: db.serverDate(),
      totalScore: 0, monthlyScore: 0, monthlyKey: '', spentScore: 0,
    },
  })
  await db.collection('familyConfig').doc(familyId).set({
    data: {
      users: [{ id: 'child_1', name: '宝贝', emoji: '👶' }],
      customTasks: {},
      bonusTasks: {},
      penaltyTasks: {},
      disabledFixedTasks: {},
      fixedTaskOrder: {},
      holidayRules: [],
      reminder: { enabled: true, time: '20:30' },
      rewards: [],
      rewardsEnabled: false,
      budgetPlan: DEFAULT_BUDGET_PLAN, // R2/D1：补默认预算计划，避免历史数据缺字段
      version: 0, // R6：乐观锁初始版本
    },
  })
  return ok({ familyId, inviteCode, role: 'admin' })
}

// 提交加入申请：仅写入 joinRequests（待审核），不立即成为正式成员。
// 管理员审核通过后才由 approveJoin 写入 members。
async function requestJoin(openid, inviteCode, nickname) {
  if (!isValidCode(inviteCode)) return fail('邀请码格式不正确')
  const res = await db.collection('families').where({ inviteCode }).get()
  if (!res.data.length) return fail('邀请码无效')
  const familyId = res.data[0]._id
  const existing = await getMember(openid)
  if (existing && existing.familyId === familyId) return fail('已加入该家庭')
  const pending = await db.collection('joinRequests').doc(openid).get().catch(() => null)
  if (pending && pending.data) return fail('已有待审核申请')
  const name = (nickname || '').trim()
  await db.collection('joinRequests').doc(openid).set({
    data: { familyId, nickname: name, requestedAt: db.serverDate(), status: 'pending' },
  })
  return ok({ pending: true, familyId })
}

// 申请方查询自己的待审核状态；无申请返回 null
async function getMyJoinRequest(openid) {
  const res = await db.collection('joinRequests').doc(openid).get().catch(() => null)
  if (!res || !res.data) return null
  return {
    familyId: res.data.familyId,
    nickname: res.data.nickname || '',
    requestedAt: res.data.requestedAt || null,
    status: res.data.status,
  }
}

// 退出当前家庭：删除本人成员记录即可（家庭配置/其他成员不受影响，可邀重新加入）
async function leaveFamily(openid) {
  const member = await getMember(openid)
  if (!member) return fail('尚未加入家庭')
  await db.collection('members').doc(openid).remove()
  return ok({ left: true })
}

// ---------- 围观（游客）相关 ----------

// 解析分享码 → 家庭信息（落地页用）
async function resolveInviteCode(inviteCode) {
  if (!isValidCode(inviteCode)) return fail('邀请码格式不正确')
  const res = await db.collection('families').where({ inviteCode }).get()
  if (!res.data.length) return fail('邀请码无效')
  const fam = res.data[0]
  return ok({ familyId: fam._id, familyName: fam.name || '家庭' })
}

// 建立围观关系（幂等）。已是该家庭成员则拒绝；已围观则直接返回。
async function spectateFamily(openid, inviteCode) {
  await ensureSpectatorsCollection()
  if (!isValidCode(inviteCode)) return fail('邀请码格式不正确')
  const res = await db.collection('families').where({ inviteCode }).get()
  if (!res.data.length) return fail('邀请码无效')
  const familyId = res.data[0]._id
  const member = await getMember(openid)
  if (member && member.familyId === familyId) return fail('你已是该家庭成员')
  const existing = await db.collection('spectators').where({ openid, familyId }).limit(1).get()
  if (existing && existing.data && existing.data.length) {
    return ok({ familyId, familyName: res.data[0].name || '家庭' })
  }
  await db.collection('spectators').add({ data: { openid, familyId, since: db.serverDate() } })
  return ok({ familyId, familyName: res.data[0].name || '家庭' })
}

// 列出本家庭围观者（仅 admin）
async function getSpectators(member) {
  if (!member || member.role !== 'admin') return fail('仅管理员可操作')
  const res = await db.collection('spectators').where({ familyId: member.familyId }).limit(100).get()
  return (res.data || []).map((s) => ({ openid: s.openid, since: s.since || null }))
}

// 管理员移除围观者（越权目标 fail）
async function removeSpectator(member, targetOpenid) {
  if (!member || member.role !== 'admin') return fail('仅管理员可操作')
  await db.collection('spectators').where({ openid: targetOpenid, familyId: member.familyId }).remove()
  return ok({ removed: true })
}

// 围观者主动退出围观（仅本人、仅当确为 spectator）
async function stopSpectating(openid, familyId) {
  await ensureSpectatorsCollection()
  const access = await resolveFamilyAccess(openid, familyId)
  if (!access || access.kind !== 'spectator') return fail('你并非该家庭围观者')
  await db.collection('spectators').where({ openid, familyId }).remove()
  return ok({ stopped: true })
}

async function getConfig(familyId) {
  const res = await db.collection('familyConfig').doc(familyId).get().catch(() => null)
  return res && res.data ? res.data : null
}

// 列出指定家庭全部成员（含 isMe 标记；spectator 查看时也用此，isMe 始终 false）
async function getMembers(openid, familyId) {
  const res = await db.collection('members').where({ familyId }).limit(100).get()
  return res.data.map((m) => ({
    openid: m._id,
    nickname: m.nickname || '',
    role: m.role,
    joinedAt: m.joinedAt || null,
    isMe: m._id === openid,
  }))
}

// 修改自己的昵称（1–20 字）
async function updateMyNickname(openid, nickname) {
  const name = (nickname || '').trim()
  if (!name || name.length > 20) return fail('昵称需 1-20 字')
  await db.collection('members').doc(openid).update({ data: { nickname: name } })
  return ok({ nickname: name })
}

// 管理员移除成员：仅删目标 members 文档，不动家庭配置/记录等共享数据
async function removeMember(member, targetOpenid) {
  if (member.role !== 'admin') return fail('仅管理员可操作')
  if (member._id === targetOpenid) return fail('不能移除自己，请先转让管理员或退出家庭')
  const target = await db.collection('members').doc(targetOpenid).get().catch(() => null)
  if (!target || !target.data || target.data.familyId !== member.familyId) return fail('成员不存在')
  await db.collection('members').doc(targetOpenid).remove()
  return ok({ removed: true })
}

// 管理员转让管理员：顺序写（CloudBase 无跨文档事务）。
// 顺序：目标→admin → families.ownerOpenid→target → 自己→user；
// 最坏情况（第 3 步失败）出现两名管理员，家庭仍可正常运作。
async function transferAdmin(member, targetOpenid) {
  if (member.role !== 'admin') return fail('仅管理员可操作')
  if (member._id === targetOpenid) return fail('不能转让给自己')
  const target = await db.collection('members').doc(targetOpenid).get().catch(() => null)
  if (!target || !target.data || target.data.familyId !== member.familyId) return fail('成员不存在')
  if (target.data.role === 'admin') return fail('对方已是管理员')
  await db.collection('members').doc(targetOpenid).update({ data: { role: 'admin' } })
  await db.collection('families').doc(member.familyId).update({ data: { ownerOpenid: targetOpenid } })
  await db.collection('members').doc(member._id).update({ data: { role: 'user' } })
  return ok({ transferred: true })
}

// 列出本家庭待审核申请（仅管理员）
async function getPendingMembers(member) {
  if (member.role !== 'admin') return fail('仅管理员可操作')
  const res = await db.collection('joinRequests').where({ familyId: member.familyId, status: 'pending' }).limit(100).get()
  return res.data.map((r) => ({
    openid: r._id,
    nickname: r.nickname || '',
    requestedAt: r.requestedAt || null,
  }))
}

// 管理员通过申请：转为正式成员并删除待审核记录
async function approveJoin(member, targetOpenid) {
  if (member.role !== 'admin') return fail('仅管理员可操作')
  const req = await db.collection('joinRequests').doc(targetOpenid).get().catch(() => null)
  if (!req || !req.data || req.data.familyId !== member.familyId) return fail('申请不存在')
  const name = (req.data.nickname || '').trim()
  await db.collection('members').doc(targetOpenid).set({
    data: {
      familyId: member.familyId, role: 'user', nickname: name, joinedAt: db.serverDate(),
      totalScore: 0, monthlyScore: 0, monthlyKey: '', spentScore: 0,
    },
  })
  await db.collection('joinRequests').doc(targetOpenid).remove()
  // 升级为成员后，清除其对该家庭的围观记录（R14）
  await db.collection('spectators').where({ openid: targetOpenid, familyId: member.familyId }).remove()
  return ok({ approved: true, openid: targetOpenid })
}

// 管理员拒绝申请：仅删除待审核记录，不加入家庭
async function rejectJoin(member, targetOpenid) {
  if (member.role !== 'admin') return fail('仅管理员可操作')
  const req = await db.collection('joinRequests').doc(targetOpenid).get().catch(() => null)
  if (!req || !req.data || req.data.familyId !== member.familyId) return fail('申请不存在')
  await db.collection('joinRequests').doc(targetOpenid).remove()
  return ok({ rejected: true, openid: targetOpenid })
}

const ADMIN_ONLY_FIELDS = ['users', 'bonusTasks', 'penaltyTasks', 'disabledFixedTasks', 'fixedTaskOrder', 'holidayRules', 'reminder', 'rewards', 'rewardsEnabled']

// 并发合并（R6）：base=云端最新，patch=本人改动。
// users 按 id 合并、*Tasks 按 id 合并、fixedTaskPoints 按 userId->taskId 合并，其余字段浅覆盖。
function mergeConfigPatch(base, patch) {
  const merged = Object.assign({}, base)
  const mergeById = (a, b) => {
    const map = {}
    ;(a || []).forEach((x) => { map[x.id] = x })
    ;(b || []).forEach((x) => { map[x.id] = x })
    return Object.keys(map).map((k) => map[k])
  }
  const mergeTasksMap = (a, b) => {
    const out = {}
    Object.keys(Object.assign({}, a, b)).forEach((uid) => {
      out[uid] = mergeById(a && a[uid], b && b[uid])
    })
    return out
  }
  const mergeFixed = (a, b) => {
    const out = {}
    Object.keys(Object.assign({}, a, b)).forEach((uid) => {
      out[uid] = Object.assign({}, a && a[uid], b && b[uid])
    })
    return out
  }
  if (patch.users) merged.users = mergeById(base.users, patch.users)
  if (patch.customTasks) merged.customTasks = mergeTasksMap(base.customTasks, patch.customTasks)
  if (patch.bonusTasks) merged.bonusTasks = mergeTasksMap(base.bonusTasks, patch.bonusTasks)
  if (patch.penaltyTasks) merged.penaltyTasks = mergeTasksMap(base.penaltyTasks, patch.penaltyTasks)
  if (patch.fixedTaskPoints) merged.fixedTaskPoints = mergeFixed(base.fixedTaskPoints, patch.fixedTaskPoints)
  const REST = ['disabledFixedTasks', 'fixedTaskOrder', 'holidayRules', 'reminder', 'rewards', 'rewardsEnabled', 'budgetPlan']
  REST.forEach((k) => { if (patch[k] !== undefined) merged[k] = patch[k] })
  return merged
}

// 保存家庭配置（R6 乐观锁）：仅成员可写。
// R10：非 admin 提交 ADMIN_ONLY_FIELDS 时显式报错并列出被忽略字段，不再静默丢弃。
// 用 version 字段做乐观锁；客户端版本落后（他人已改）则合并双方改动后重试，上限 3 次，确保不丢改动。
async function saveConfig(access, patch, clientVersion) {
  if (!patch || typeof patch !== 'object') return fail('缺少 patch')
  // R10：收集越权字段，显式返回错误而非静默忽略
  if (access.role !== 'admin') {
    const ignored = Object.keys(patch).filter((key) => ADMIN_ONLY_FIELDS.indexOf(key) >= 0)
    if (ignored.length) {
      return { ok: false, error: '包含越权字段', ignored }
    }
  }
  const data = {}
  Object.keys(patch).forEach((key) => {
    if (access.role !== 'admin' && ADMIN_ONLY_FIELDS.indexOf(key) >= 0) return // 越权字段（防御，正常不会到这）
    data[key] = patch[key]
  })
  delete data.version // version 由云端维护，不接收客户端赋值
  if (!Object.keys(data).length) return fail('无可写字段')

  const familyId = access.member.familyId
  const docRef = db.collection('familyConfig').doc(familyId)
  let cur = ((await docRef.get().catch(() => ({ data: null }))).data) || { version: 0 }
  const clientVer = typeof clientVersion === 'number' ? clientVersion : (cur.version || 0)
  let expect = clientVer
  const MAX = 3
  for (let attempt = 0; attempt < MAX; attempt += 1) {
    const stale = (cur.version || 0) !== clientVer // 云端已有他人改动，需合并
    const toWrite = stale ? mergeConfigPatch(cur, data) : data
    const res = await docRef.where({ _id: familyId, version: expect }).update({
      data: Object.assign({}, toWrite, { version: _.inc(1) }),
    })
    if (res.stats && res.stats.updated === 1) {
      return ok({ updated: true, version: expect + 1, merged: stale })
    }
    // 冲突：刷新为最新版本重试
    const refreshed = await docRef.get().catch(() => ({ data: cur }))
    cur = (refreshed && refreshed.data) || cur
    expect = cur.version || 0
  }
  return fail('并发写入冲突，请稍后重试')
}

// 修改家庭名称（仅管理员），写入 families 文档（供切换器/「围观中」横幅展示）
async function saveFamilyName(member, name) {
  if (member.role !== 'admin') return fail('仅管理员可操作')
  const trimmed = (name || '').trim()
  if (!trimmed || trimmed.length > 20) return fail('家庭名称需 1-20 字')
  await db.collection('families').doc(member.familyId).update({ data: { name: trimmed } })
  return ok({ name: trimmed })
}

async function getRecords(familyId, userId, start, end) {
  const res = await db.collection('records')
    .where({ familyId, userId, date: _.gte(start).and(_.lte(end)) })
    .limit(400)
    .get()
  return res.data
}

// 计算一条记录净得分（R3）：优先按 completedTaskSnapshots.points 求和；
// 无快照（历史/旧端）回退按 completedTaskIds 逐 id 用 scoreOfId 兼容。
function computeRecordScore(record) {
  const snaps = record && record.completedTaskSnapshots
  if (Array.isArray(snaps) && snaps.length) {
    return snaps.reduce((sum, s) => sum + (typeof s.points === 'number' ? s.points : 0), 0)
  }
  return (record.completedTaskIds || []).reduce((sum, id) => sum + scoreOfId(id), 0)
}

// 获取当前月份标识，如 "2026-07"
function getMonthKey() {
  const now = new Date(Date.now() + 8 * 3600 * 1000)
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

// 更新指定用户的月度积分（从 records 重新计算当月）
async function updateMonthlyScore(familyId, userId, oid) {
  const key = getMonthKey()
  const [year, month] = key.split('-').map(Number)
  const monthStart = `${year}-${String(month).padStart(2, '0')}-01`
  const lastDay = new Date(year, month, 0).getDate()
  const monthEnd = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`

  const res = await db.collection('records')
    .where({ familyId, userId, date: _.gte(monthStart).and(_.lte(monthEnd)) })
    .field({ completedTaskIds: true })
    .limit(400)
    .get()

  const monthlyScore = res.data.reduce((sum, r) => sum + computeRecordScore(r), 0)
  await db.collection('members').doc(oid).update({
    data: { monthlyScore, monthlyKey: key }
  })
}

async function saveRecord(familyId, record, oid) {
  const id = `${familyId}_${record.userId}_${record.date}`
  const newTaskIds = record.completedTaskIds || []

  // 查询旧记录以计算积分变化量
  const oldDoc = await db.collection('records').doc(id).get().catch(() => null)
  const oldScore = oldDoc && oldDoc.data ? computeRecordScore(oldDoc.data) : 0
  const newScore = computeRecordScore(record)
  const delta = newScore - oldScore

  // 保存记录
  await db.collection('records').doc(id).set({
    data: {
      familyId,
      userId: record.userId,
      date: record.date,
      completedTaskIds: newTaskIds,
      completedTaskSnapshots: Array.isArray(record.completedTaskSnapshots) ? record.completedTaskSnapshots : [],
      mealStatus: record.mealStatus || {},
    },
  })

  // 增量更新 totalScore（原子操作，避免并发覆盖）
  if (delta !== 0) {
    await db.collection('members').doc(oid).update({
      data: { totalScore: _.inc(delta) }
    })
  }

  // 月度积分：从当月记录重新计算（处理跨月自动重置）
  await updateMonthlyScore(familyId, record.userId, oid)

  return ok({ updated: true })
}

async function getMenu(familyId, userId, weekStart) {
  const id = `${familyId}_${userId}_${weekStart}`
  const res = await db.collection('menus').doc(id).get().catch(() => null)
  return res && res.data ? res.data : null
}

async function saveMenu(familyId, menu) {
  const id = `${familyId}_${menu.userId}_${menu.weekStart}`
  await db.collection('menus').doc(id).set({ data: Object.assign({ familyId }, menu) })
  return ok({ updated: true })
}

// ---------- 积分兑换：钱包余额 + 兑换流水 ----------

// 单项计分（旧逻辑，仅作历史兼容回退）：penalty_ 前缀 -1，其余 +1。
// @deprecated R3 起统一改用 scoreOfSnapshot 按快照 points 计分；此函数仅兜底无快照的旧记录。
function scoreOfId(id) {
  return id.indexOf('penalty_') === 0 ? -1 : 1
}

// 统一计分（R3）：读任务快照 points。points 已含正负号（penalty 为负，其余为正）。
function scoreOfSnapshot(snap) {
  const p = snap && snap.points
  if (typeof p === 'number' && isFinite(p)) return p
  return 0 // 无 points 的异常快照按 0 兜底，避免污染总分
}

// 累计获得净分：分页拉全量记录求和（单次 limit 100，循环到取尽）
async function sumEarned(familyId, userId) {
  let earned = 0
  let skip = 0
  for (;;) {
    const res = await db.collection('records')
      .where({ familyId, userId })
      .field({ completedTaskIds: true, completedTaskSnapshots: true })
      .skip(skip)
      .limit(100)
      .get()
    res.data.forEach((r) => {
      earned += computeRecordScore(r)
    })
    if (res.data.length < 100) break
    skip += 100
  }
  return earned
}

// 累计已兑换 + 流水列表（按时间倒序）
async function getRedemptionList(familyId, userId) {
  const res = await db.collection('redemptions')
    .where({ familyId, userId })
    .orderBy('createdAt', 'desc')
    .limit(200)
    .get()
  // 规整为数组：兼容 res / res.data / res.list 多种返回形态
  const list = (res && Array.isArray(res.data)) ? res.data
    : (Array.isArray(res) ? res : ((res && Array.isArray(res.list)) ? res.list : []))
  return list
}

// 构建钱包余额响应（从 member 缓存字段读取，首次或跨月自动计算补齐）
async function buildWalletResponse(member, familyId, userId) {
  const oid = member._id  // OpenID 对应 members 文档 ID
  const hasScores = member.totalScore !== undefined
  const needMonthlyRefresh = !hasScores || member.monthlyKey !== getMonthKey()

  if (needMonthlyRefresh) {
    // 旧数据无 score 字段，或月度已切换：重新计算并回写
    if (!hasScores) {
      const earned = await sumEarned(familyId, userId)
      const list = await getRedemptionList(familyId, userId)
      const spent = list.reduce((s, r) => s + (r.cost || 0), 0)
      const monthly = await computeMonthlyEarned(familyId, userId)
      const key = getMonthKey()
      await db.collection('members').doc(oid).update({
        data: { totalScore: earned, monthlyScore: monthly, monthlyKey: key, spentScore: spent }
      })
      return { earned, spent, balance: earned - spent, monthly }
    }
    // 仅月度刷新
    await updateMonthlyScore(familyId, userId, oid)
    const refreshed = await getMember(oid)
    const t = refreshed.totalScore || 0
    const s = refreshed.spentScore || 0
    const m = refreshed.monthlyScore || 0
    return { earned: t, spent: s, balance: t - s, monthly: m }
  }

  const t = member.totalScore || 0
  const s = member.spentScore || 0
  const m = member.monthlyScore || 0
  return { earned: t, spent: s, balance: t - s, monthly: m }
}

// 计算当月积分（从 records 扫描）
async function computeMonthlyEarned(familyId, userId) {
  const key = getMonthKey()
  const [year, month] = key.split('-').map(Number)
  const monthStart = `${year}-${String(month).padStart(2, '0')}-01`
  const lastDay = new Date(year, month, 0).getDate()
  const monthEnd = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`
  const res = await db.collection('records')
    .where({ familyId, userId, date: _.gte(monthStart).and(_.lte(monthEnd)) })
    .field({ completedTaskIds: true, completedTaskSnapshots: true })
    .limit(400)
    .get()
  return res.data.reduce((sum, r) => sum + computeRecordScore(r), 0)
}

// 全量重算用户积分（用于数据修复），写入 member 并返回结果
// oid 为 null 时只实时计算、不写回缓存（避免旁观家庭污染本人 home 缓存）
async function recalcScores(familyId, userId, oid) {
  const earned = await sumEarned(familyId, userId)
  const list = await getRedemptionList(familyId, userId)
  const spent = list.reduce((s, r) => s + (r.cost || 0), 0)
  const monthly = await computeMonthlyEarned(familyId, userId)
  if (oid) {
    const key = getMonthKey()
    await db.collection('members').doc(oid).update({
      data: { totalScore: earned, monthlyScore: monthly, monthlyKey: key, spentScore: spent }
    })
  }
  return ok({ earned, spent, balance: earned - spent, monthly })
}

// 钱包余额：成员走缓存/回写逻辑；spectator 仅只读实时计算，不写任何家庭数据
async function getWallet(access, familyId, userId) {
  if (access.kind === 'member') {
    return ok(await buildWalletResponse(access.member, familyId, userId))
  }
  const earned = await sumEarned(familyId, userId)
  const list = await getRedemptionList(familyId, userId)
  const spent = list.reduce((s, r) => s + (r.cost || 0), 0)
  const monthly = await computeMonthlyEarned(familyId, userId)
  return ok({ earned, spent, balance: earned - spent, monthly })
}

async function getRedemptions(familyId, userId) {
  return ok(await getRedemptionList(familyId, userId))
}

// 仅管理员可兑换；云端二次校验余额，避免并发/篡改导致透支
async function redeem(access, userId, reward) {
  if (access.role !== 'admin') return fail('仅管理员可兑换')
  if (!reward || typeof reward.cost !== 'number' || reward.cost <= 0) return fail('奖励无效')

  const targetMember = access.member
  const wallet = await buildWalletResponse(targetMember, access.member.familyId, userId)
  if (wallet.balance < reward.cost) return fail('积分不足')

  const now = Date.now()
  const today = new Date(now + 8 * 3600 * 1000).toISOString().slice(0, 10) // 东八区日期
  await db.collection('redemptions').add({
    data: {
      familyId: access.member.familyId,
      userId,
      rewardId: reward.id || '',
      name: reward.name || '',
      cost: reward.cost,
      category: reward.category || '',
      icon: reward.icon || '',
      date: today,
      createdAt: now,
    },
  })

  // 原子更新 spentScore（使用 OpenID 作为 members 文档 ID）
  await db.collection('members').doc(access.member._id).update({
    data: { spentScore: _.inc(reward.cost) }
  })

  // 重新获取最新缓存
  const refreshed = await getMember(access.member._id)
  return ok(await buildWalletResponse(refreshed || targetMember, access.member.familyId, userId))
}

// 撤销兑换（仅成员+admin）：校验该流水属于本家庭后删除，并退还 spentScore
async function revokeRedemption(access, userId, redemptionId) {
  if (access.role !== 'admin') return fail('仅管理员可操作')
  const res = await db.collection('redemptions').doc(redemptionId).get().catch(() => null)
  if (!res || !res.data || res.data.familyId !== access.member.familyId) return fail('流水不存在')
  const cost = res.data.cost || 0
  await db.collection('redemptions').doc(redemptionId).remove()

  // 原子退还 spentScore（使用 OpenID 作为 members 文档 ID）
  if (cost > 0) {
    await db.collection('members').doc(access.member._id).update({
      data: { spentScore: _.inc(-cost) }
    })
  }

  const targetMember = await getMember(access.member._id)
  return ok(await buildWalletResponse(targetMember || {}, access.member.familyId, userId))
}

exports.main = async (event) => {
  const { OPENID } = cloud.getWXContext()
  if (!OPENID) return fail('无法获取用户身份')
  const { action } = event || {}

  try {
    // 个人打卡：不依赖家庭身份，独立模块
    if (action === 'getCheckinProjects') return await getCheckinProjects(OPENID, event.includeDisabled)
    if (action === 'saveCheckinProject') return await saveCheckinProject(OPENID, event.project)
    if (action === 'saveCheckinProjectOrder') return await saveCheckinProjectOrder(OPENID, event.orderIds)
    if (action === 'deleteCheckinProject') return await deleteCheckinProject(OPENID, event.projectId)
    if (action === 'saveCheckinCategory') return await saveCheckinCategory(OPENID, event.category)
    if (action === 'deleteCheckinCategory') return await deleteCheckinCategory(OPENID, event.categoryId)
    if (action === 'saveCheckinRecord') return await saveCheckinRecord(OPENID, event.projectId, event.date, event.recordAction)
    if (action === 'getCheckinRecords') return await getCheckinRecords(OPENID, event.date)
    if (action === 'getWeekStats') return await getWeekStats(OPENID, event.weekStart, event.weekEnd)
    if (action === 'getMonthStats') return await getMonthStats(OPENID, event.monthStart, event.monthEnd)

    if (action === 'initCollections') return await initCollections()
    if (action === 'createFamily') return await createFamily(OPENID, event.nickname)
    if (action === 'requestJoin') return await requestJoin(OPENID, event.inviteCode, event.nickname)
    if (action === 'getMyJoinRequest') return ok(await getMyJoinRequest(OPENID))
    if (action === 'resolveInviteCode') return ok(await resolveInviteCode(event.inviteCode))
    if (action === 'spectateFamily') return ok(await spectateFamily(OPENID, event.inviteCode))
    if (action === 'stopSpectating') return ok(await stopSpectating(OPENID, event.familyId))

    // getMyFamily：多家庭视图。home = 本人所属家庭（含角色/邀请码/名称）；spectating = 围观中的家庭列表
    if (action === 'getMyFamily') {
      const mapSpectating = async (list) => Promise.all((list || []).map(async (s) => {
        const fam = await db.collection('families').doc(s.familyId).get().catch(() => null)
        return {
          familyId: s.familyId,
          familyName: fam && fam.data ? (fam.data.name || '家庭') : '家庭',
          inviteCode: fam && fam.data ? (fam.data.inviteCode || '') : '',
          since: s.since || null,
        }
      }))
      const member = await getMember(OPENID)
      if (!member) {
        const specs = await db.collection('spectators').where({ openid: OPENID }).limit(100).get()
        return ok({ home: null, spectating: await mapSpectating(specs.data) })
      }
      const fam = await db.collection('families').doc(member.familyId).get().catch(() => null)
      const home = {
        familyId: member.familyId,
        role: member.role,
        inviteCode: fam && fam.data ? fam.data.inviteCode : '',
        name: fam && fam.data ? (fam.data.name || '家庭') : '家庭',
      }
      const specs = await db.collection('spectators').where({ openid: OPENID }).limit(100).get()
      return ok({ home, spectating: await mapSpectating(specs.data) })
    }
    if (action === 'leaveFamily') return await leaveFamily(OPENID)

    // 成员身份（可能为空：纯围观者没有 home 成员）
    const member = await getMember(OPENID)

    // —— 视图目标型读写（成员 / 围观者均可触发）——
    // 读：成员或围观者均可；写：仅成员。targetFamilyId 默认本家庭；旁观时必须由 event.familyId 指定。
    const VIEW_ACTIONS = ['getMembers', 'getConfig', 'getRecords', 'getMenu', 'getWallet', 'getRedemptions',
      'saveConfig', 'saveRecord', 'saveMenu', 'redeem', 'revokeRedemption', 'getSpectators', 'removeSpectator']
    if (VIEW_ACTIONS.indexOf(action) >= 0) {
      const targetFamilyId = event.familyId || (member ? member.familyId : null)
      if (!targetFamilyId) return fail('未指定家庭')
      const access = await resolveFamilyAccess(OPENID, targetFamilyId)
      if (!access) return fail('无权访问该家庭')
      // 读（成员 / 围观者均可）
      if (action === 'getMembers') return ok(await getMembers(OPENID, targetFamilyId))
      if (action === 'getConfig') return ok(await getConfig(targetFamilyId))
      if (action === 'getRecords') return ok(await getRecords(targetFamilyId, event.userId, event.start, event.end))
      if (action === 'getMenu') return ok(await getMenu(targetFamilyId, event.userId, event.weekStart))
      if (action === 'getWallet') return ok(await getWallet(access, targetFamilyId, event.userId))
      if (action === 'getRedemptions') return ok(await getRedemptions(targetFamilyId, event.userId))
      // 写（仅家庭成员）
      if (access.kind !== 'member') return fail('仅家庭成员可操作')
      if (action === 'saveConfig') return await saveConfig(access, event.patch, event.version)
      if (action === 'saveRecord') return await saveRecord(targetFamilyId, event.record, member._id)
      if (action === 'saveMenu') return await saveMenu(targetFamilyId, event.menu)
      if (action === 'redeem') return await redeem(access, event.userId, event.reward)
      if (action === 'revokeRedemption') return await revokeRedemption(access, event.userId, event.redemptionId)
      if (action === 'getSpectators') return ok(await getSpectators(access.member))
      if (action === 'removeSpectator') return await removeSpectator(access.member, event.openid)
    }

    // —— 学习侧业务动作（与打卡方向隔离；familyId 服务端注入，childId 校验归属）——
    const LEARNING_ACTIONS = [
      'submitLearningBatch', 'getDueCards', 'getProgress',
      'getWeeklyLearning', 'saveAssessment', 'getAssessment',
    ]
    if (LEARNING_ACTIONS.indexOf(action) >= 0) {
      const targetFamilyId = event.familyId || (member ? member.familyId : null)
      if (!targetFamilyId) return fail('未指定家庭')
      const access = await resolveFamilyAccess(OPENID, targetFamilyId)
      if (!access) return fail('无权访问该家庭')
      const childId = event.childId
      if (!childId || typeof childId !== 'string') return fail('缺少 childId')
      const cfgRes = await db.collection('familyConfig').doc(targetFamilyId).get().catch(() => null)
      const users = cfgRes && cfgRes.data && Array.isArray(cfgRes.data.users) ? cfgRes.data.users : []
      if (!users.some((u) => u && u.id === childId)) return fail('无权访问该孩子')
      const store = createLearningStore(db, _, OPENID)
      if (action === 'submitLearningBatch') {
        if (access.kind !== 'member') return fail('仅家庭成员可操作')
        return await store.submitLearningBatch(targetFamilyId, childId, event)
      }
      if (action === 'saveAssessment') {
        if (access.kind !== 'member') return fail('仅家庭成员可操作')
        return await store.saveAssessment(targetFamilyId, childId, event.recommended, event.confirmed)
      }
      if (action === 'getDueCards') return await store.getDueCards(targetFamilyId, childId, event.limit)
      if (action === 'getProgress') return await store.getProgress(targetFamilyId, childId, event.moduleId)
      if (action === 'getWeeklyLearning') return await store.getWeeklyLearning(targetFamilyId, childId, event.weekStart, event.weekEnd)
      if (action === 'getAssessment') return await store.getAssessment(targetFamilyId, childId)
    }

    // —— 本家庭专属管理（要求有 home 成员）——
    if (!member) return fail('尚未加入家庭')
    if (action === 'updateMyNickname') return await updateMyNickname(OPENID, event.nickname)
    if (action === 'removeMember') return await removeMember(member, event.openid)
    if (action === 'transferAdmin') return await transferAdmin(member, event.openid)
    if (action === 'getPendingMembers') return ok(await getPendingMembers(member))
    if (action === 'approveJoin') return await approveJoin(member, event.openid)
    if (action === 'rejectJoin') return await rejectJoin(member, event.openid)
    if (action === 'recalcScores') {
      // 使用当前查看家庭（event.familyId，回退 home 家庭）；仅当重算的是本人所属家庭时才写回缓存
      const fid = event.familyId || member.familyId
      const writeOid = fid === member.familyId ? member._id : null
      return await recalcScores(fid, event.userId, writeOid)
    }
    if (action === 'saveFamilyName') return await saveFamilyName(member, event.name)

    return fail(`未知 action: ${action}`)
  } catch (err) {
    return fail((err && (err.errMsg || err.message)) || '云函数执行失败')
  }
}
