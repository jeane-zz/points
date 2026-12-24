/**
 * 学习侧业务动作（规格 3.1/3.2/3.5/3.7/4.1-B/4.2）
 * 与打卡方向完全分离：所有写入均带 familyId + childId，由调用方（db 云函数）注入并校验归属。
 * 纯学习数据：不产生积分、不写打卡流水、不挂钩连续链。
 */
const DAY_MS = 24 * 60 * 60 * 1000
const REVIEW_INTERVALS = [3, 7, 15, 30]
const UPGRADE_MIN_ANSWERS = 15
const UPGRADE_MIN_RATE = 0.8

const ok = (data) => ({ ok: true, data })
const fail = (error) => ({ ok: false, error })

function dayKey(ts) {
  return new Date(ts + 8 * 3600 * 1000).toISOString().slice(0, 10)
}

/**
 * 依作答结果推导单张卡的掌握度（纯函数，便于单测）。
 * 规则：跨 ≥2 天连续 3 次认识 → mastered；否则 learning；答错标记错卡并次日复现。
 */
function nextMasteryState(prev, correct, now) {
  const base = prev || {
    status: 'new',
    knownCount: 0,
    streak: 0,
    lastKnownDate: '',
    wrongCount: 0,
    reviewRound: 0,
    masteredAt: null,
  }
  const today = dayKey(now)
  const crossedDay = Boolean(base.lastKnownDate) && base.lastKnownDate !== today

  if (!correct) {
    return Object.assign({}, base, {
      status: 'learning',
      knownCount: 0,
      streak: 0,
      wrongCount: (base.wrongCount || 0) + 1,
      lastWrongAt: now,
      nextReviewAt: now + DAY_MS, // 错卡次日首轮优先
      masteredAt: null,
    })
  }

  // 同日重复认识不累加连胜；跨天认识才 +1，首次认识为 1
  const streak = base.lastKnownDate === today ? (base.streak || 1) : (base.streak || 0) + 1
  const knownCount = (base.knownCount || 0) + 1
  const mastered = streak >= 3 && crossedDay
  const round = Math.min(base.reviewRound || 0, REVIEW_INTERVALS.length - 1)
  const intervalDays = mastered ? REVIEW_INTERVALS[round] : 1

  return Object.assign({}, base, {
    status: mastered ? 'mastered' : 'learning',
    knownCount,
    streak,
    lastKnownDate: today,
    wrongCount: 0,
    reviewRound: mastered ? Math.min((base.reviewRound || 0) + 1, REVIEW_INTERVALS.length - 1) : 0,
    masteredAt: mastered && !base.masteredAt ? now : (base.masteredAt || null),
    nextReviewAt: now + intervalDays * DAY_MS,
  })
}

/**
 * 进度自动升级双条件：当前级别内作答量 ≥15 且正确率 ≥80%，每次最多 +1 级。
 * 注意：传入的必须是「本级作答量」，不能用模块累计作答量，否则连刷会跳级。
 */
function deriveLevel(currentLevel, levelAnswers, levelCorrect) {
  let level = Math.max(1, currentLevel || 1)
  if (levelAnswers >= UPGRADE_MIN_ANSWERS && levelCorrect / levelAnswers >= UPGRADE_MIN_RATE) {
    level += 1
  }
  return level
}

/** 周报学习块聚合：识字量/正确率/学习时长，与打卡块不混算 */
function aggregateWeekly(answers, masteries, weekStart, weekEnd) {
  const list = Array.isArray(answers) ? answers : []
  const total = list.length
  const correct = list.reduce((s, a) => s + (a.correct ? 1 : 0), 0)
  const duration = list.reduce((s, a) => s + (Number(a.duration) || 0), 0)
  const mastered = (Array.isArray(masteries) ? masteries : []).filter((m) => {
    if (m.status !== 'mastered' || !m.masteredAt) return false
    const key = dayKey(m.masteredAt)
    return key >= weekStart && key <= weekEnd
  })
  return {
    literacyCount: new Set(mastered.map((m) => m.cardId)).size,
    accuracy: total ? Math.round((correct / total) * 1000) / 1000 : null,
    studyDuration: duration,
    answerCount: total,
  }
}

function createLearningStore(database, cmd, openid) {
  const answers = database.collection('answerRecords')
  const masteries = database.collection('cardMasteries')
  const progresses = database.collection('progress')
  const assessments = database.collection('assessments')

  /** 批量提交作答：追加写 AnswerRecord + upsert CardMastery + 派生 Progress */
  async function submitLearningBatch(familyId, childId, payload) {
    const moduleId = payload.moduleId
    const list = payload.answers
    if (!moduleId || typeof moduleId !== 'string') return fail('缺少 moduleId')
    if (!Array.isArray(list) || !list.length) return fail('缺少作答列表')
    if (list.length > 50) return fail('单次最多提交 50 条作答')

    const now = Date.now()
    const records = []
    for (const a of list) {
      if (!a || typeof a.cardId !== 'string' || !a.cardId) return fail('作答缺少 cardId')
      records.push({
        familyId,
        childId,
        moduleId,
        cardId: a.cardId,
        correct: Boolean(a.correct),
        duration: Math.max(0, Number(a.duration) || 0),
        at: Number(a.at) || now,
        operatorOpenid: openid,
      })
    }
    for (const r of records) {
      await answers.add({ data: r })
    }

    // 按 cardId 汇总本次作答，顺序应用掌握度状态机
    const byCard = new Map()
    for (const r of records) {
      const seq = byCard.get(r.cardId) || []
      seq.push(r)
      byCard.set(r.cardId, seq)
    }
    for (const [cardId, seq] of byCard) {
      const res = await masteries.where({ familyId, childId, cardId }).limit(1).get()
      let state = res.data && res.data.length ? res.data[0] : null
      for (const r of seq) {
        state = nextMasteryState(state, r.correct, r.at)
      }
      const existingId = state && state._id
      const doc = Object.assign({}, state, { familyId, childId, cardId, updatedAt: now })
      delete doc._id
      if (existingId) {
        await masteries.doc(existingId).set({ data: doc })
      } else {
        await masteries.add({ data: doc })
      }
    }

    // 派生 Progress：累计量仅作统计，升级只看「当前级别内」的作答量与正确率
    const countRes = await answers.where({ familyId, childId, moduleId }).count()
    const totalAnswers = countRes.total
    const correctRes = await answers.where({ familyId, childId, moduleId, correct: true }).count()
    const correctAnswers = correctRes.total
    const progRes = await progresses.where({ familyId, childId, moduleId }).limit(1).get()
    const prog = progRes.data && progRes.data.length ? progRes.data[0] : null
    const currentLevel = prog ? prog.level : 1
    const batchCorrect = records.reduce((s, r) => s + (r.correct ? 1 : 0), 0)
    const levelAnswers = (prog ? prog.levelAnswers || 0 : 0) + records.length
    const levelCorrect = (prog ? prog.levelCorrect || 0 : 0) + batchCorrect
    const level = deriveLevel(currentLevel, levelAnswers, levelCorrect)
    const upgraded = level > currentLevel
    const progId = prog && prog._id
    const progDoc = Object.assign({}, prog || {}, {
      familyId,
      childId,
      moduleId,
      level,
      totalAnswers,
      correctAnswers,
      levelAnswers: upgraded ? 0 : levelAnswers,
      levelCorrect: upgraded ? 0 : levelCorrect,
      levelStartedAt: upgraded || !prog ? now : (prog.levelStartedAt || now),
      updatedAt: now,
    })
    delete progDoc._id
    if (progId) {
      await progresses.doc(progId).set({ data: progDoc })
    } else {
      await progresses.add({ data: progDoc })
    }
    return ok({
      submitted: records.length,
      level,
      totalAnswers,
      correctAnswers,
      levelAnswers: progDoc.levelAnswers,
      levelCorrect: progDoc.levelCorrect,
    })
  }

  /** 取到期复习卡：错卡优先，其次按 nextReviewAt 升序 */
  async function getDueCards(familyId, childId, limit) {
    const cap = Math.min(Math.max(Number(limit) || 24, 1), 50)
    const res = await masteries.where({ familyId, childId }).limit(1000).get()
    const now = Date.now()
    const due = (res.data || []).filter((m) => Number(m.nextReviewAt) <= now)
    due.sort((a, b) => {
      const aw = a.wrongCount > 0 ? 0 : 1
      const bw = b.wrongCount > 0 ? 0 : 1
      if (aw !== bw) return aw - bw
      return a.nextReviewAt - b.nextReviewAt
    })
    return ok({ cards: due.slice(0, cap) })
  }

  async function getProgress(familyId, childId, moduleId) {
    const where = { familyId, childId }
    if (moduleId) where.moduleId = moduleId
    const res = await progresses.where(where).limit(100).get()
    return ok({ progress: res.data || [] })
  }

  /** 周报学习块：从作答记录与掌握度聚合，不写业务库 */
  async function getWeeklyLearning(familyId, childId, weekStart, weekEnd) {
    if (!weekStart || !weekEnd) return fail('缺少周范围参数')
    const startMs = Date.parse(`${weekStart}T00:00:00+08:00`)
    const endMs = Date.parse(`${weekEnd}T23:59:59.999+08:00`)
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return fail('周范围格式错误')
    const [ansRes, masRes] = await Promise.all([
      answers.where({ familyId, childId, at: cmd.gte(startMs).and(cmd.lte(endMs)) }).limit(1000).get(),
      masteries.where({ familyId, childId }).limit(1000).get(),
    ])
    return ok(aggregateWeekly(ansRes.data, masRes.data, weekStart, weekEnd))
  }

  async function saveAssessment(familyId, childId, recommended, confirmed) {
    const now = Date.now()
    const doc = {
      familyId,
      childId,
      recommended,
      confirmed: Boolean(confirmed),
      confirmedBy: confirmed ? openid : null,
      createdAt: now,
    }
    const res = await assessments.add({ data: doc })
    return ok({ _id: res._id, createdAt: now })
  }

  async function getAssessment(familyId, childId) {
    const res = await assessments.where({ familyId, childId }).orderBy('createdAt', 'desc').limit(1).get()
    return ok({ assessment: res.data && res.data.length ? res.data[0] : null })
  }

  /** 家长手动调整级别：仅改 Progress 与本级计数，不清掌握度与作答记录 */
  async function setProgressLevel(familyId, childId, moduleId, targetLevel) {
    if (!moduleId || typeof moduleId !== 'string') return fail('缺少 moduleId')
    const level = Number(targetLevel)
    if (!Number.isInteger(level) || level < 1 || level > 17) return fail('级别须为 1~17 的整数')
    const now = Date.now()
    const progRes = await progresses.where({ familyId, childId, moduleId }).limit(1).get()
    const prog = progRes.data && progRes.data.length ? progRes.data[0] : null
    const doc = Object.assign({}, prog || {}, {
      familyId,
      childId,
      moduleId,
      level,
      levelAnswers: 0,
      levelCorrect: 0,
      levelStartedAt: now,
      updatedAt: now,
    })
    delete doc._id
    if (prog && prog._id) {
      await progresses.doc(prog._id).set({ data: doc })
    } else {
      await progresses.add({ data: doc })
    }
    return ok({ level })
  }

  return {
    submitLearningBatch,
    getDueCards,
    getProgress,
    getWeeklyLearning,
    saveAssessment,
    getAssessment,
    setProgressLevel,
  }
}

module.exports = {
  DAY_MS,
  REVIEW_INTERVALS,
  UPGRADE_MIN_ANSWERS,
  UPGRADE_MIN_RATE,
  dayKey,
  nextMasteryState,
  deriveLevel,
  aggregateWeekly,
  createLearningStore,
}
