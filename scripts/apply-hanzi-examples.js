/**
 * 把《汉字精选详解_125天1000字.md》里的「例句」写入字卡种子。
 * 文档未覆盖的 79 个补充常用字保持空例句，不编造。
 * 运行：node scripts/apply-hanzi-examples.js
 */
const fs = require('fs')
const path = require('path')

const ROOT = path.resolve(__dirname, '..')
const MD = path.join(ROOT, '资料/汉字精选详解_125天1000字.md')
const SEED = path.join(ROOT, 'cloud-content/hanziCards.seed.json')

function parseExamples(file) {
  const md = fs.readFileSync(file, 'utf8')
  const examples = new Map()
  for (const line of md.split(/\r?\n/)) {
    const s = line.trim()
    if (!s.startsWith('|')) continue
    const cells = s.replace(/^\||\|$/g, '').split('|').map((c) => c.trim())
    if (cells.length !== 5) continue
    const [char, pinyin, , , example] = cells
    if (char === '字' && pinyin === '拼音') continue
    if (!char || char.length !== 1 || /^[-:\s]+$/.test(char)) continue
    if (example) examples.set(char, example)
  }
  return examples
}

function main() {
  if (!fs.existsSync(MD)) throw new Error(`未找到释义文档：${MD}`)
  const fromDoc = parseExamples(MD)
  const cards = JSON.parse(fs.readFileSync(SEED, 'utf8'))
  let filled = 0
  let blank = 0
  for (const card of cards) {
    const example = fromDoc.get(card.char) || ''
    if (example) {
      card.example = example
      filled++
    } else {
      card.example = card.example || ''
      blank++
    }
  }
  fs.writeFileSync(SEED, JSON.stringify(cards, null, 2) + '\n', 'utf8')
  console.log('doc examples parsed', fromDoc.size)
  console.log('total', cards.length, 'filled', filled, 'blank', blank)
}

main()
