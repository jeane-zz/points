# Task 2: 邀请码生成器（纯函数 + TDD）

**Files:**
- Create: `cloudfunctions/db/lib/invite.js`
- Test: `cloudfunctions/db/test/invite.test.js`

**Interfaces:**
- Produces: `generateCode(): string` 生成 6 位 A–Z0–9 码；`isValidCode(code: string): boolean` 校验格式

## Global Constraints (apply to this task)
- 邀请码格式：6 位，大写字母 A–Z + 数字 0–9（如 `K7P2QX`）。
- 缩进 2 空格。
- 纯 CommonJS（`require`/`module.exports`），运行在 Node（云函数环境），非小程序端。

## Steps

- [ ] **Step 1: 写失败测试** — 创建 `cloudfunctions/db/test/invite.test.js`:

```js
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
```

- [ ] **Step 2: 运行确认失败** — `node --test cloudfunctions/db/test/invite.test.js` → FAIL (`Cannot find module '../lib/invite'`)

- [ ] **Step 3: 实现** — 创建 `cloudfunctions/db/lib/invite.js`:

```js
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'

function generateCode() {
  let code = ''
  for (let i = 0; i < 6; i += 1) {
    code += ALPHABET[Math.floor(Math.random() * ALPHABET.length)]
  }
  return code
}

function isValidCode(code) {
  return typeof code === 'string' && /^[A-Z0-9]{6}$/.test(code)
}

module.exports = { generateCode, isValidCode }
```

- [ ] **Step 4: 运行确认通过** — `node --test cloudfunctions/db/test/invite.test.js` → PASS (2 tests)

- [ ] **Step 5: (跳过 git commit — 本项目未用 git)**
