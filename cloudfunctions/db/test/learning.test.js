const {
  DAY_MS,
  dayKey,
  nextMasteryState,
  deriveLevel,
  aggregateWeekly,
  createLearningStore,
} = require('../lib/learning')

const T0 = Date.parse('2026-12-23T02:00:00+08:00')

describe('learning 掌握度与进度纯逻辑', () => {
  test('dayKey 按东八区归日', () => {
    expect(dayKey(Date.parse('2026-12-22T16:00:00Z'))).toBe('2026-12-23')
    expect(dayKey(Date.parse('2026-12-22T15:59:59Z'))).toBe('2026-12-22')
  })

  test('答错标记错卡并次日复现，清零连胜', () => {
    const s = nextMasteryState({ status: 'mastered', streak: 3, knownCount: 3, wrongCount: 0 }, false, T0)
    expect(s.status).toBe('learning')
    expect(s.streak).toBe(0)
    expect(s.wrongCount).toBe(1)
    expect(s.nextReviewAt).toBe(T0 + DAY_MS)
  })

  test('跨 ≥2 天连续 3 次认识才进入 mastered，且按 3 天间隔复现', () => {
    let s = nextMasteryState(null, true, T0)
    expect(s.status).toBe('learning')
    s = nextMasteryState(s, true, T0 + 60 * 1000)
    expect(s.streak).toBe(1) // 同日重复不计新一天
    s = nextMasteryState(s, true, T0 + DAY_MS)
    expect(s.streak).toBe(2)
    s = nextMasteryState(s, true, T0 + 2 * DAY_MS)
    expect(s.status).toBe('mastered')
    expect(s.nextReviewAt).toBe(T0 + 2 * DAY_MS + 3 * DAY_MS)
    expect(s.masteredAt).toBe(T0 + 2 * DAY_MS)
  })

  test('进度自动升级双条件：作答 ≥15 且正确率 ≥80%', () => {
    expect(deriveLevel(1, 14, 14)).toBe(1)
    expect(deriveLevel(1, 15, 11)).toBe(1) // 73.3%
    expect(deriveLevel(1, 15, 12)).toBe(2) // 80%
    expect(deriveLevel(2, 20, 20)).toBe(3)
  })

  test('周报学习块：识字量去重、正确率题量加权、学习时长求和', () => {
    const answers = [
      { cardId: '一', correct: true, duration: 1200 },
      { cardId: '二', correct: true, duration: 1800 },
      { cardId: '三', correct: false, duration: 600 },
      { cardId: '一', correct: true, duration: 400 },
    ]
    const masteries = [
      { cardId: '一', status: 'mastered', masteredAt: Date.parse('2026-12-22T10:00:00+08:00') },
      { cardId: '一', status: 'mastered', masteredAt: Date.parse('2026-12-22T11:00:00+08:00') },
      { cardId: '二', status: 'mastered', masteredAt: Date.parse('2026-12-23T10:00:00+08:00') },
      { cardId: '三', status: 'learning', masteredAt: null },
    ]
    expect(aggregateWeekly(answers, masteries, '2026-12-21', '2026-12-27')).toEqual({
      literacyCount: 2,
      accuracy: 0.75,
      studyDuration: 4000,
      answerCount: 4,
    })
  })
})

/** 内存版数据库，仅覆盖 createLearningStore 用到的查询/写入接口 */
function makeMemoryDb() {
  const store = new Map()
  const cmd = {
    gte: (v) => ({ op: 'gte', value: v }),
    lte: (v) => ({ op: 'lte', value: v }),
  }
  const match = (doc, where) => Object.keys(where || {}).every((k) => {
    const cond = where[k]
    if (cond && typeof cond === 'object' && 'op' in cond) {
      if (cond.op === 'gte') return doc[k] >= cond.value
      if (cond.op === 'lte') return doc[k] <= cond.value
      if (cond.op === 'and') return match(doc, { [k]: cond.left }) && match(doc, { [k]: cond.right })
    }
    return doc[k] === cond
  })
  function collection(name) {
    if (!store.has(name)) store.set(name, [])
    const rows = () => store.get(name)
    return {
      add({ data }) {
        const doc = Object.assign({ _id: `${name}-${rows().length + 1}` }, data)
        rows().push(doc)
        return Promise.resolve({ _id: doc._id })
      },
      where(where) {
        return {
          limit() { return this },
          orderBy() { return this },
          count() { return Promise.resolve({ total: rows().filter((d) => match(d, where)).length }) },
          get() { return Promise.resolve({ data: rows().filter((d) => match(d, where)) }) },
        }
      },
      doc(id) {
        return {
          set({ data }) {
            const i = rows().findIndex((d) => d._id === id)
            if (i >= 0) rows()[i] = Object.assign({ _id: id }, data)
            return Promise.resolve()
          },
        }
      },
    }
  }
  return { collection, cmd, store }
}

function makeAnswers(n, at, prefix, correct = true) {
  return Array.from({ length: n }, (_, i) => ({
    cardId: `${prefix}-${i}`, correct, duration: 1000, at,
  }))
}

describe('submitLearningBatch 按当前级别计数升级', () => {
  test('每级需在本级重新作答 ≥15 且正确率 ≥80%，连刷不会一次跳多级', async () => {
    const db = makeMemoryDb()
    const store = createLearningStore(db, db.cmd, 'parent-openid')

    const r1 = await store.submitLearningBatch('f1', 'c1', {
      moduleId: 'math', answers: makeAnswers(15, T0, 'L1'),
    })
    expect(r1.ok).toBe(true)
    expect(r1.data.level).toBe(2)
    expect(r1.data.levelAnswers).toBe(0) // 升级后本级计数归零

    // 累计 25 题全对，但本级仅 10 题，不得因累计量升级
    const r2 = await store.submitLearningBatch('f1', 'c1', {
      moduleId: 'math', answers: makeAnswers(10, T0 + 1000, 'L2'),
    })
    expect(r2.data.totalAnswers).toBe(25)
    expect(r2.data.levelAnswers).toBe(10)
    expect(r2.data.level).toBe(2)

    // 本级补满 15 题全对，只升 1 级（旧实现会直接跳到 4）
    const r3 = await store.submitLearningBatch('f1', 'c1', {
      moduleId: 'math', answers: makeAnswers(5, T0 + 2000, 'L2B'),
    })
    expect(r3.data.level).toBe(3)
    expect(r3.data.levelAnswers).toBe(0)

    // 本级正确率不足 80%，仍不升级
    const r4 = await store.submitLearningBatch('f1', 'c1', {
      moduleId: 'math', answers: [
        ...makeAnswers(8, T0 + 3000, 'L3B', true),
        ...makeAnswers(7, T0 + 4000, 'L3W', false),
      ],
    })
    expect(r4.data.levelAnswers).toBe(15)
    expect(r4.data.level).toBe(3)
  })

  test('本级累计达标后升一级，并重置本级计数', async () => {
    const db = makeMemoryDb()
    const store = createLearningStore(db, db.cmd, 'parent-openid')
    await store.submitLearningBatch('f1', 'c1', {
      moduleId: 'math', answers: makeAnswers(15, T0, 'L1'),
    })
    // 本级再答 14 + 1，累计 15 达标
    await store.submitLearningBatch('f1', 'c1', {
      moduleId: 'math', answers: makeAnswers(14, T0 + 1000, 'L2A'),
    })
    const r = await store.submitLearningBatch('f1', 'c1', {
      moduleId: 'math', answers: makeAnswers(1, T0 + 2000, 'L2B'),
    })
    expect(r.data.level).toBe(3)
    expect(r.data.levelAnswers).toBe(0)
    expect(r.data.totalAnswers).toBe(30)
    const prog = await store.getProgress('f1', 'c1', 'math')
    expect(prog.data.progress[0].levelAnswers).toBe(0)
    expect(prog.data.progress[0].levelStartedAt).toBeGreaterThan(0)
  })

  test('家长手动调整级别只改 Progress，不清掌握度', async () => {
    const db = makeMemoryDb()
    const store = createLearningStore(db, db.cmd, 'parent-openid')
    await store.submitLearningBatch('f1', 'c1', {
      moduleId: 'math', answers: makeAnswers(15, T0, 'L1'),
    })
    const down = await store.setProgressLevel('f1', 'c1', 'math', 1)
    expect(down.ok).toBe(true)
    expect(down.data.level).toBe(1)
    const prog = await store.getProgress('f1', 'c1', 'math')
    expect(prog.data.progress[0].levelAnswers).toBe(0)
    expect(db.store.get('cardMasteries').length).toBe(15)
    expect(db.store.get('answerRecords').length).toBe(15)
    expect((await store.setProgressLevel('f1', 'c1', 'math', 18)).ok).toBe(false)
    expect((await store.setProgressLevel('f1', 'c1', 'math', 0)).ok).toBe(false)
  })
})
