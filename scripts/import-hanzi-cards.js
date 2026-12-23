/**
 * 把 1078 字详卡种子中尚未入库的字分批导入云端 hanziCards（每批 ≤100 条，Mongo insert）。
 * 已存在的字（首 16 张手写详卡）跳过，不覆盖。
 * 运行：node scripts/import-hanzi-cards.js
 */
const fs = require('fs')
const path = require('path')
const { execFileSync } = require('child_process')

const ROOT = path.resolve(__dirname, '..')
const SEED = path.join(ROOT, 'cloud-content/hanziCards.seed.json')
const ENV_ID = 'cloud1-d1gqdf46jde894b38'
const BATCH = 100

const cards = JSON.parse(fs.readFileSync(SEED, 'utf8'))

function runCommand(commandObj) {
  const payload = JSON.stringify([commandObj])
  const out = execFileSync('tcb', ['db', 'nosql', 'execute', '--env-id', ENV_ID, '--json', '--command', payload], {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  })
  return out
}

function parseJsonOut(out) {
  const idx = out.indexOf('{')
  if (idx < 0) return null
  return JSON.parse(out.slice(idx))
}

// 查询已存在的字
const findCmd = {
  TableName: 'hanziCards',
  CommandType: 'QUERY',
  Command: JSON.stringify({ find: 'hanziCards', filter: {}, projection: { char: 1 }, limit: 2000 }),
}
const foundRaw = runCommand(findCmd)
const existingChars = new Set()
try {
  const parsed = parseJsonOut(foundRaw)
  const docs = parsed && parsed.data && parsed.data.results && parsed.data.results[0] ? parsed.data.results[0] : []
  docs.forEach((d) => { if (d && d.char) existingChars.add(d.char) })
} catch (e) {
  console.log('parse existing failed', e.message)
}

const pending = cards.filter((c) => !existingChars.has(c.char))
console.log('seed', cards.length, 'existing', existingChars.size, 'pending', pending.length)

let inserted = 0
for (let i = 0; i < pending.length; i += BATCH) {
  const batch = pending.slice(i, i + BATCH).map((c) => ({
    char: c.char,
    pinyin: c.pinyin || '',
    meaning: c.meaning || '',
    words: Array.isArray(c.words) ? c.words : [],
    emoji: c.emoji || '',
    version: c.version || 2,
    source: c.source || 'pinyin-pro+cnchar-words',
  }))
  const insertCmd = {
    TableName: 'hanziCards',
    CommandType: 'INSERT',
    Command: JSON.stringify({ insert: 'hanziCards', documents: batch }),
  }
  runCommand(insertCmd)
  inserted += batch.length
  console.log('inserted', inserted, '/', pending.length)
}
console.log('done, inserted total', inserted)
