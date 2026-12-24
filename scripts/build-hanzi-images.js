/**
 * 汉字字卡配图构建脚本
 *  1) 图标字：把 scripts/vendor/tabler-icons/*.svg（MIT）按字卡墨色 #4A3F38 栅格化为 160px
 *     索引色 PNG（透明底），输出 miniprogram/assets/hanzi-icons/<icon>.png
 *  2) AI 字：把 hanzi-ai-raw/<字>.png（AI 生成的简笔画原图）缩到 180px、灰度化为 8 级索引色 PNG，
 *     输出 miniprogram/assets/hanzi-ai/<unicode>.png
 *  3) 回写字卡种子 cloud-content/hanziCards.seed.json：补充 image 字段；
 *     @blank 的字清空 emoji（虚词不配图），其余未生成 AI 图的字先留空回退 emoji。
 *
 * 运行：node scripts/build-hanzi-images.js
 */
const fs = require('fs')
const path = require('path')
const { Resvg } = require('@resvg/resvg-js')
const { PNG } = require('pngjs')
const { encodeIndexedPng } = require('./lib/indexed-png')

const ROOT = path.resolve(__dirname, '..')
const MAP = require('./hanzi-icon-map.js')
const SEED = path.join(ROOT, 'cloud-content/hanziCards.seed.json')
const VENDOR = path.join(ROOT, 'scripts/vendor/tabler-icons')
const aiOnly = process.argv.includes('--ai-only')

const ICON_DIR = path.join(ROOT, 'miniprogram/assets/hanzi-icons')
const AI_DIR = path.join(ROOT, 'miniprogram/assets/hanzi-ai')
const AI_RAW_DIR = path.join(ROOT, 'hanzi-ai-raw')

const INK = '#4A3F38'
const ICON_SIZE = 160
const AI_SIZE = 180
const ICON_ALPHA_LEVELS = 8
const AI_GRAY_LEVELS = 8

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true })
}

function pruneDir(dir, keep) {
  if (!fs.existsSync(dir)) return 0
  let removed = 0
  for (const f of fs.readdirSync(dir)) {
    if (f === '.DS_Store') continue
    if (!keep.has(f)) {
      fs.unlinkSync(path.join(dir, f))
      removed++
    }
  }
  return removed
}

/** 渲染单个 Tabler 图标为透明底索引色 PNG（墨色 + 8 级 alpha） */
function renderIcon(name) {
  const svgPath = path.join(VENDOR, `${name}.svg`)
  if (!fs.existsSync(svgPath)) throw new Error(`缺少图标源文件: ${name}.svg`)
  const svg = fs.readFileSync(svgPath, 'utf8').split('currentColor').join(INK)
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: ICON_SIZE },
    background: 'rgba(0,0,0,0)',
    // 图标不含文字，关闭系统字体加载，避免每次初始化扫描字体（macOS 上会慢几十秒）
    font: { loadSystemFonts: false },
  })
  const rendered = resvg.render()
  const png = PNG.sync.read(rendered.asPng())
  const { width, height } = png
  const indices = Buffer.alloc(width * height)
  const L = ICON_ALPHA_LEVELS - 1
  const palette = []
  const trns = []
  for (let i = 0; i <= L; i++) {
    palette.push([74, 63, 56])
    trns.push(Math.round((i * 255) / L))
  }
  for (let i = 0; i < width * height; i++) {
    const a = png.data[i * 4 + 3]
    indices[i] = Math.round((a / 255) * L)
  }
  // 调色板顺序对应 alpha 等级，0 级全透明
  const out = encodeIndexedPng({ width, height, indices, palette, trns })
  fs.writeFileSync(path.join(ICON_DIR, `${name}.png`), out)
  return out.length
}

/** 区域平均缩放（source RGB → target size） */
function downsample(src, sw, sh, dw) {
  const dh = Math.round((sh * dw) / sw)
  const out = Buffer.alloc(dw * dh)
  const xRatio = sw / dw
  const yRatio = sh / dh
  for (let y = 0; y < dh; y++) {
    const y0 = Math.floor(y * yRatio)
    const y1 = Math.max(y0 + 1, Math.min(sh, Math.ceil((y + 1) * yRatio)))
    for (let x = 0; x < dw; x++) {
      const x0 = Math.floor(x * xRatio)
      const x1 = Math.max(x0 + 1, Math.min(sw, Math.ceil((x + 1) * xRatio)))
      let sum = 0
      let n = 0
      for (let yy = y0; yy < y1; yy++) {
        for (let xx = x0; xx < x1; xx++) {
          const p = (yy * sw + xx) * 4
          sum += 0.299 * src[p] + 0.587 * src[p + 1] + 0.114 * src[p + 2]
          n++
        }
      }
      out[y * dw + x] = Math.round(sum / n)
    }
  }
  return { data: out, width: dw, height: dh }
}

/** 将 AI 原图处理成白底黑线、8 级灰度的索引色 PNG */
function processAi(char) {
  const rawPath = path.join(AI_RAW_DIR, `${char}.png`)
  if (!fs.existsSync(rawPath)) return 0
  const png = PNG.sync.read(fs.readFileSync(rawPath))
  const down = downsample(png.data, png.width, png.height, AI_SIZE)
  const L = AI_GRAY_LEVELS - 1
  const indices = Buffer.alloc(down.width * down.height)
  for (let i = 0; i < indices.length; i++) {
    let g = down.data[i]
    // 提纯：接近纯白直接归白，压掉浅灰噪点；按等级量化
    if (g > 236) g = 255
    indices[i] = Math.round((g / 255) * L)
  }
  const palette = []
  for (let i = 0; i <= L; i++) {
    const v = Math.round((i * 255) / L)
    palette.push([v, v, v])
  }
  const out = encodeIndexedPng({ width: down.width, height: down.height, indices, palette })
  fs.writeFileSync(path.join(AI_DIR, `${char.codePointAt(0).toString(16)}.png`), out)
  return out.length
}

function main() {
  ensureDir(ICON_DIR)
  ensureDir(AI_DIR)

  const seed = JSON.parse(fs.readFileSync(SEED, 'utf8'))
  const seedChars = seed.map((c) => c.char)
  const missingMap = seedChars.filter((c) => !(c in MAP))
  if (missingMap.length) throw new Error(`映射表缺字: ${missingMap.join('')}`)

  // ---- 1. 图标 ----
  const iconNames = new Set()
  for (const v of Object.values(MAP)) {
    if (!v.startsWith('@')) iconNames.add(v)
  }
  let iconBytes = 0
  let iconCount = 0
  if (!aiOnly) {
    const removed = pruneDir(ICON_DIR, new Set([...iconNames].map((n) => `${n}.png`)))
    for (const name of iconNames) {
      iconBytes += renderIcon(name)
      iconCount++
    }
    console.log(`icons: ${iconCount} unique, ${(iconBytes / 1024).toFixed(1)} KB (${(iconBytes / iconCount).toFixed(0)} B avg), removed stale ${removed}`)
  } else {
    for (const f of fs.readdirSync(ICON_DIR)) {
      if (f !== '.DS_Store') iconBytes += fs.statSync(path.join(ICON_DIR, f)).size
    }
  }

  // ---- 2. AI 简笔画 ----
  const aiChars = seedChars.filter((c) => MAP[c] === '@ai')
  let aiBytes = 0
  let aiCount = 0
  const aiMissing = []
  const aiKeep = new Set()
  for (const ch of aiChars) {
    const size = processAi(ch)
    if (size) {
      aiBytes += size
      aiCount++
      aiKeep.add(`${ch.codePointAt(0).toString(16)}.png`)
    } else {
      aiMissing.push(ch)
    }
  }
  pruneDir(AI_DIR, aiKeep)
  console.log(`ai: ${aiCount}/${aiChars.length} generated, ${(aiBytes / 1024).toFixed(1)} KB (${aiCount ? (aiBytes / aiCount).toFixed(0) : 0} B avg)`)
  if (aiMissing.length) console.log(`ai pending (${aiMissing.length}): ${aiMissing.join('')}`)

  // ---- 3. 回写种子 ----
  let iconChars = 0
  let aiApplied = 0
  let blanked = 0
  for (const card of seed) {
    const v = MAP[card.char]
    let image = ''
    if (v.startsWith('@')) {
      if (v === '@ai') {
        const cp = card.char.codePointAt(0).toString(16)
        if (fs.existsSync(path.join(AI_DIR, `${cp}.png`))) {
          image = `/assets/hanzi-ai/${cp}.png`
          aiApplied++
        }
      } else if (v === '@blank') {
        if (card.emoji) blanked++
        card.emoji = ''
      }
      // @keep：保留 emoji，image 留空
    } else {
      image = `/assets/hanzi-icons/${v}.png`
      iconChars++
    }
    card.image = image
  }

  fs.writeFileSync(SEED, `${JSON.stringify(seed, null, 2)}\n`)
  const totalAsset = iconBytes + aiBytes
  console.log(`seed updated: icon image ${iconChars}, ai image ${aiApplied}, blank emoji cleared ${blanked}`)
  console.log(`assets total: ${(totalAsset / 1024).toFixed(1)} KB`)
}

main()
