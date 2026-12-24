/**
 * 极简索引色 PNG 编码器（colorType 3，8-bit，支持 tRNS 透明调色板）。
 * 用于把线性图标 / 简笔画线稿压成很小的单色 PNG（体积约 1–6KB）。
 */
const zlib = require('zlib')

function crc32(buf) {
  let c = ~0
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i]
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1))
  }
  return ~c >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body), 0)
  return Buffer.concat([len, body, crc])
}

/**
 * @param {object} opts
 * @param {number} opts.width
 * @param {number} opts.height
 * @param {Buffer|Uint8Array} opts.indices  每像素 1 字节调色板索引
 * @param {Array<[number,number,number]>} opts.palette
 * @param {number[]} [opts.trns]  每个调色板项的 alpha（0-255）
 */
function encodeIndexedPng({ width, height, indices, palette, trns }) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 3 // color type: indexed
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0
  const plte = Buffer.alloc(palette.length * 3)
  palette.forEach((rgb, i) => {
    plte[i * 3] = rgb[0]
    plte[i * 3 + 1] = rgb[1]
    plte[i * 3 + 2] = rgb[2]
  })
  const raw = Buffer.alloc((width + 1) * height)
  for (let y = 0; y < height; y++) {
    raw[y * (width + 1)] = 0
    for (let x = 0; x < width; x++) raw[y * (width + 1) + 1 + x] = indices[y * width + x]
  }
  const parts = [sig, chunk('IHDR', ihdr), chunk('PLTE', plte)]
  if (trns && trns.length) parts.push(chunk('tRNS', Buffer.from(trns)))
  parts.push(chunk('IDAT', zlib.deflateSync(raw, { level: 9 })))
  parts.push(chunk('IEND', Buffer.alloc(0)))
  return Buffer.concat(parts)
}

module.exports = { encodeIndexedPng }
