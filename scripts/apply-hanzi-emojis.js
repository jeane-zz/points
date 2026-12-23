/**
 * 把 cloud-content/hanziEmojis.json 的「字 → emoji 配图/图例」写入字卡种子。
 * 要求 1078 字全部覆盖；缺失会以非零状态退出。
 * 运行：node scripts/apply-hanzi-emojis.js
 */
const fs = require('fs')
const path = require('path')

const ROOT = path.resolve(__dirname, '..')
const SEED = path.join(ROOT, 'cloud-content/hanziCards.seed.json')
const MAP = path.join(ROOT, 'cloud-content/hanziEmojis.json')

function main() {
  const cards = JSON.parse(fs.readFileSync(SEED, 'utf8'))
  const map = JSON.parse(fs.readFileSync(MAP, 'utf8'))
  const missing = cards.filter((c) => !map[c.char]).map((c) => c.char)
  if (missing.length) {
    console.error('missing emoji for', missing.length, 'chars:', missing.join(''))
    process.exit(1)
  }
  for (const card of cards) {
    card.emoji = map[card.char]
  }
  fs.writeFileSync(SEED, JSON.stringify(cards, null, 2) + '\n', 'utf8')
  console.log('emoji applied', cards.length, 'cards; unique emojis', new Set(cards.map((c) => c.emoji)).size)
}

main()
