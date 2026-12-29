#!/usr/bin/env node
'use strict'
// 本地假的 Messages API：按写好的剧本流式回复，让真的 Claude Code 在断网环境里跑完整一轮。
const http = require('http')

const SCRIPTS = [
  {
    match: /入口|自查/,
    steps: [
      { text: '我直接在这个终端里看一下环境变量。', tool: ['Bash', { command: 'echo "$CLAUDE_CODE_ENTRYPOINT"', description: '查看客户端入口' }] },
      { text: '入口是 `cli`，也就是 Claude Code 自己的交互式终端。\n\n| 你看到的值 | 说明 |\n| --- | --- |\n| `cli` | 原生终端 |\n| `sdk-cli`、`sdk-ts`、`sdk-py` | 无头 SDK |\n| 其他名字 | 客户端自己改过 |' },
    ],
  },
  {
    match: /测试/,
    steps: [
      { text: '先跑一遍测试，看看错在哪。', tool: ['Bash', { command: 'node --test --test-reporter=dot 2>&1 | grep -E "expected|actual|cart.test" | head -4 || true', description: '运行测试' }] },
      { text: '折扣算错了，我看一下实现。', tool: ['Read', { file_path: '$CWD/cart.js' }] },
      { text: '找到了：`discount` 是百分数，代码当成小数用了。', tool: ['Edit', { file_path: '$CWD/cart.js', old_string: 'sum * (1 - discount)', new_string: 'sum * (1 - discount / 100)' }] },
      { tool: ['Bash', { command: 'node --test --test-reporter=dot && echo 全部通过', description: '重新运行测试' }] },
      { text: '修好了，测试全部通过。\n\n**原因**：`discount` 传进来的是 `20`，代码按 `0.2` 算，总价变成了负数。\n\n**改动**：`cart.js` 第 3 行，先除以 100 再算折扣。\n\n```js\nreturn sum * (1 - discount / 100)\n```' },
    ],
  },
]

const textOf = (content) =>
  typeof content === 'string' ? content : (content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n')
const strip = (text) => text.replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '').trim()

/** 最近一句真人说的话，以及它之后已经跑过几次工具。 */
function position(messages) {
  let done = 0
  for (let i = messages.length - 1; i >= 0; i--) {
    const { role, content } = messages[i]
    if (role !== 'user') continue
    if (Array.isArray(content) && content.some((b) => b.type === 'tool_result')) { done++; continue }
    const said = strip(textOf(content))
    if (said) return { said, done }
  }
  return { said: '', done }
}

function reply(body, cwd) {
  const hasTools = (body.tools || []).some((t) => t.name === 'Bash')
  const { said, done } = position(body.messages || [])
  if (!hasTools) return { text: '{"title": "演示会话"}' }
  const script = SCRIPTS.find((s) => s.match.test(said))
  const step = script ? script.steps[Math.min(done, script.steps.length - 1)] : { text: '收到。' }
  return JSON.parse(JSON.stringify(step).replaceAll('$CWD', cwd))
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

async function stream(res, model, step, pace) {
  const emit = (type, data) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`)
  res.writeHead(200, { 'content-type': 'text/event-stream' })
  emit('message_start', { message: { id: `msg_${Date.now()}`, type: 'message', role: 'assistant', model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1200, output_tokens: 1 } } })
  await wait(pace * 12)
  let index = 0
  if (step.text) {
    emit('content_block_start', { index, content_block: { type: 'text', text: '' } })
    for (const piece of step.text.match(/[\s\S]{1,4}/gu)) {
      emit('content_block_delta', { index, delta: { type: 'text_delta', text: piece } })
      await wait(pace)
    }
    emit('content_block_stop', { index: index++ })
  }
  if (step.tool) {
    const [name, input] = step.tool
    emit('content_block_start', { index, content_block: { type: 'tool_use', id: `toolu_${Date.now()}`, name, input: {} } })
    emit('content_block_delta', { index, delta: { type: 'input_json_delta', partial_json: JSON.stringify(input) } })
    emit('content_block_stop', { index })
  }
  emit('message_delta', { delta: { stop_reason: step.tool ? 'tool_use' : 'end_turn', stop_sequence: null }, usage: { output_tokens: 80 } })
  emit('message_stop', {})
  res.end()
}

function createMock({ cwd, pace = 25 }) {
  return http.createServer((req, res) => {
    let raw = ''
    req.on('data', (d) => (raw += d))
    req.on('end', async () => {
      const json = (code, value) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(value)) }
      if (req.url.includes('count_tokens')) return json(200, { input_tokens: 1200 })
      if (!req.url.startsWith('/v1/messages')) return json(404, { type: 'error', error: { type: 'not_found_error', message: 'mock' } })
      const body = JSON.parse(raw || '{}')
      const step = reply(body, cwd)
      if (body.stream) return stream(res, body.model, step, pace)
      json(200, { id: 'msg_mock', type: 'message', role: 'assistant', model: body.model, content: [{ type: 'text', text: step.text || '' }], stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } })
    })
  })
}

module.exports = { createMock }
if (require.main === module) {
  const [port, cwd, pace] = process.argv.slice(2)
  createMock({ cwd: cwd || process.cwd(), pace: Number(pace) || 25 }).listen(Number(port), '127.0.0.1')
}
