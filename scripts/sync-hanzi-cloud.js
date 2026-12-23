/**
 * 把字卡种子里的文字内容（释义/例句/配图）批量同步到云端 hanziCards。
 * 只按 char 更新这三个字段，不改拼音、组词等其他字段。
 * 运行：node scripts/sync-hanzi-cloud.js
 */
const fs = require('fs')
const path = require('path')
const { execFileSync } = require('child_process')

const ROOT = path.resolve(__dirname, '..')
const SEED = path.join(ROOT, 'cloud-content/hanziCards.seed.json')
const ENV_ID = 'cloud1-d1gqdf46jde894b38'
const BATCH = 50

function main() {
  const cards = JSON.parse(fs.readFileSync(SEED, 'utf8'))
  console.log('sync cards', cards.length)
  for (let i = 0; i < cards.length; i += BATCH) {
    const batch = cards.slice(i, i + BATCH)
    const updates = batch.map((c) => ({
      q: { char: c.char },
      u: { $set: { meaning: c.meaning || '', example: c.example || '', emoji: c.emoji || '' } },
    }))
    const cmd = {
      TableName: 'hanziCards',
      CommandType: 'UPDATE',
      Command: JSON.stringify({ update: 'hanziCards', updates }),
    }
    execFileSync(
      'tcb',
      ['db', 'nosql', 'execute', '--env-id', ENV_ID, '--json', '--command', JSON.stringify([cmd])],
      { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }
    )
    console.log('updated', Math.min(i + batch.length, cards.length), '/', cards.length)
  }
  console.log('done')
}

main()
