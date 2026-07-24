const { test } = require('node:test')
const assert = require('node:assert')
const { generateCode, isValidCode } = require('../lib/invite')

test('generateCode returns 6 chars of A-Z0-9', () => {
  for (let i = 0; i < 200; i += 1) {
    const code = generateCode()
    assert.match(code, /^[A-Z0-9]{6}$/, `bad code: ${code}`)
  }
})

test('isValidCode accepts valid and rejects invalid', () => {
  assert.strictEqual(isValidCode('K7P2QX'), true)
  assert.strictEqual(isValidCode('k7p2qx'), false) // 小写
  assert.strictEqual(isValidCode('K7P2Q'), false)  // 5 位
  assert.strictEqual(isValidCode('K7P2QXA'), false) // 7 位
  assert.strictEqual(isValidCode(''), false)
  assert.strictEqual(isValidCode('K7-2QX'), false) // 非法字符
})
