/**
 * 把《汉字精选详解_125天1000字.md》里的文字释义写入字卡种子，并可同步到云端 hanziCards。
 *
 * 规则：
 * - 保留字卡中已有的手写释义（如 16 张手写详卡）；
 * - 其余字若在文档中能按「字」匹配到，则填入释义；
 * - 文档缺失但字库中存在的「字」用通用词典义兜底（见 MANUAL_MEANINGS）；
 * - 文档未覆盖的补充常用字保持空释义，不编造。
 *
 * 运行：node scripts/apply-hanzi-meanings.js          仅更新种子
 *       node scripts/apply-hanzi-meanings.js --cloud  同时更新云端 hanziCards
 */
const fs = require('fs')
const path = require('path')
const { execFileSync } = require('child_process')

const ROOT = path.resolve(__dirname, '..')
const MD = path.join(ROOT, '资料/汉字精选详解_125天1000字.md')
const SEED = path.join(ROOT, 'cloud-content/hanziCards.seed.json')
const ENV_ID = 'cloud1-d1gqdf46jde894b38'
const UPDATE_BATCH = 50

// 文档第 78 天缺「字」（该天给出了「编」），这里用通用词典义补上
const MANUAL_MEANINGS = {
  字: '①记录语言的书写符号，如汉字、字词；②根据本名取的别名，如名字。',
}

function parseDoc(file) {
  const md = fs.readFileSync(file, 'utf8')
  const meanings = new Map()
  for (const line of md.split(/\r?\n/)) {
    const s = line.trim()
    if (!s.startsWith('|')) continue
    const cells = s.replace(/^\||\|$/g, '').split('|').map((c) => c.trim())
    if (cells.length !== 5) continue
    const [char, pinyin, meaning] = cells
    if (char === '字' && pinyin === '拼音') continue
    if (!char || char.length !== 1 || /^[-:\s]+$/.test(char)) continue
    if (meaning) meanings.set(char, meaning)
  }
  return meanings
}

function updateCloud(cards) {
  const docs = cards.filter((c) => c.meaning)
  console.log('cloud update pending', docs.length)
  for (let i = 0; i < docs.length; i += UPDATE_BATCH) {
    const batch = docs.slice(i, i + UPDATE_BATCH)
    const updates = batch.map((c) => ({
      q: { char: c.char },
      u: { $set: { meaning: c.meaning } },
    }))
    const cmd = {
      TableName: 'hanziCards',
      CommandType: 'UPDATE',
      Command: JSON.stringify({ update: 'hanziCards', updates }),
    }
    const out = execFileSync(
      'tcb',
      ['db', 'nosql', 'execute', '--env-id', ENV_ID, '--json', '--command', JSON.stringify([cmd])],
      { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }
    )
    const idx = out.indexOf('{')
    if (idx >= 0) {
      try {
        JSON.parse(out.slice(idx))
      } catch (e) {
        // 输出不以纯 JSON 结尾时忽略解析，仍以退出码为准
      }
    }
    console.log('updated', Math.min(i + batch.length, docs.length), '/', docs.length)
  }
}

function main() {
  if (!fs.existsSync(MD)) {
    throw new Error(`未找到释义文档：${MD}`)
  }
  const fromDoc = parseDoc(MD)
  const cards = JSON.parse(fs.readFileSync(SEED, 'utf8'))
  let filled = 0
  let kept = 0
  let blank = 0
  for (const card of cards) {
    if (card.meaning && String(card.meaning).trim()) {
      kept++
      continue
    }
    const meaning = fromDoc.get(card.char) || MANUAL_MEANINGS[card.char] || ''
    if (meaning) {
      card.meaning = meaning
      filled++
    } else {
      blank++
    }
  }
  fs.writeFileSync(SEED, JSON.stringify(cards, null, 2) + '\n', 'utf8')
  console.log('doc meanings parsed', fromDoc.size)
  console.log('total', cards.length, 'kept', kept, 'filled', filled, 'blank', blank)
  console.log('blank chars', cards.filter((c) => !c.meaning).map((c) => c.char).join(''))
  if (process.argv.includes('--cloud')) updateCloud(cards)
}

main()
