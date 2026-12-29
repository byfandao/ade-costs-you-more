'use strict'
const assert = require('node:assert')
const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const http = require('node:http')
const os = require('node:os')
const path = require('node:path')
const { after, before, test } = require('node:test')
const { Bubble } = require('../lib/bubble')
const { createServer } = require('../lib/server')
const { Conversation, TranscriptReader } = require('../lib/transcript')
const { renderMarkdown } = require('../web/markdown')

const row = (type, content, more) => ({ type, uuid: `${type}-${JSON.stringify(content).length}`, cwd: '/p', message: { content }, ...more })

test('一轮对话变成：我的话、回答、带结果的工具', () => {
  const talk = new Conversation(() => {})
  talk.add(row('user', '修一下<system-reminder>内部内容</system-reminder>'))
  talk.add(row('assistant', [{ type: 'text', text: '好' }, { type: 'tool_use', id: 't1', name: 'Read', input: { file_path: '/p/a.js' } }]))
  talk.add(row('user', [{ type: 'tool_result', tool_use_id: 't1', content: '内容' }]))
  talk.add(row('assistant', [{ type: 'text', text: '子任务的话' }], { isSidechain: true }))
  const items = [...talk.items.values()]
  assert.deepStrictEqual(items.map((i) => [i.kind, i.text ?? i.title]), [['user', '修一下'], ['assistant', '好'], ['tool', 'a.js']])
  assert.deepStrictEqual([items[2].state, items[2].output], ['done', '内容'])
})

test('写到一半的行等写完再读，中文不会断开', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ccb-')), 's.jsonl')
  const whole = Buffer.from('{"n":"第一句"}\n{"n":"第二句"}\n')
  const cut = whole.indexOf('二') + 1
  const seen = []
  fs.writeFileSync(file, whole.subarray(0, cut))
  const reader = new TranscriptReader(file, (r) => seen.push(r.n))
  // 文件不大时从头读
  reader.read()
  assert.deepStrictEqual(seen, ['第一句'])
  fs.appendFileSync(file, whole.subarray(cut))
  reader.read()
  assert.deepStrictEqual(seen, ['第一句', '第二句'])
})

test('会话里的 HTML 只当文字显示', () => {
  const html = renderMarkdown('<img src=x onerror=alert(1)> `<b>` [x](javascript:alert(1)) [y](https://a.b/"onclick="x)')
  assert.ok(!/<(img|b)[ >]/.test(html))
  assert.ok(!html.includes('href="javascript:'))
  assert.ok(!html.includes('"onclick="'))
})

const said = []
let ready = true
const bubble = new Bubble({ cwd: '/p' })
const { server, token } = createServer({ bubble, terminal: { canSay: () => ready, say: (text) => said.push(text), interrupt: () => {} } })
before(() => new Promise((ready) => server.listen(0, '127.0.0.1', ready)))
after(() => server.close())

function request(url, { method = 'GET', headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ port: server.address().port, path: url, method, headers }, (res) => {
      res.resume()
      resolve(res.statusCode)
      if (url.startsWith('/events')) req.destroy()
    })
    req.on('error', reject)
    req.end(body)
  })
}
const say = (text, headers = { 'x-cc-bubble': token }) => request('/say', { method: 'POST', headers, body: JSON.stringify({ text }) })

test('没有口令或换了域名，读不到也发不进', async () => {
  bubble.setInfo({ state: 'idle', writable: true })
  assert.strictEqual(await request('/events'), 403)
  assert.strictEqual(await say('你好', {}), 403)
  assert.strictEqual(await say('你好', { 'x-cc-bubble': token, host: 'evil.example' }), 403)
  assert.deepStrictEqual(said, [])
  assert.strictEqual(await request(`/events?t=${token}`), 200)
})

test('终端里开着选择框时不送字', async () => {
  bubble.setInfo({ state: 'waiting', writable: true })
  assert.strictEqual(await say('1'), 409)
  bubble.setInfo({ state: 'idle' })
  ready = false
  assert.strictEqual(await say('插件没装上'), 409)
  ready = true
  assert.strictEqual(await say(' 你好 '), 200)
  assert.deepStrictEqual(said, ['你好'])
})

test('命令拿到的是真终端：窗口大小、参数、退出码都不变', { skip: spawnSync('script', ['--version']).status !== 0 }, () => {
  const inner = 'test -t 0 && test -t 1 && stty size && echo "[$1]" && exit 7'
  const command = `stty rows 33 cols 77; node '${path.join(__dirname, '../bin/cc-bubble.js')}' --no-open -- sh -c '${inner}' x 'a b'`
  const result = spawnSync('script', ['-qec', command, '/dev/null'], { encoding: 'utf8', timeout: 20000 })
  assert.match(result.stdout, /33 77\r?\n\[a b\]/)
  assert.strictEqual(result.status, 7)
})
