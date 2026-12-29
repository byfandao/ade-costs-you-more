'use strict'
const $ = (id) => document.getElementById(id)
const token = location.hash.slice(1)
const scroller = document.querySelector('main')
const nodes = new Map()
let info = {}
let pending = []
let busySince = 0
let problem = ''

const el = (tag, className, text) => Object.assign(document.createElement(tag), { className, textContent: text ?? '' })
const atBottom = () => scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 80
const keepBottom = (change) => {
  const stick = atBottom()
  change()
  if (stick) scroller.scrollTop = scroller.scrollHeight
}

const TOOL_NAMES = { Bash: '命令', Read: '读取', Edit: '修改', Write: '写入', Grep: '搜索', Glob: '查找', WebSearch: '搜网页', WebFetch: '打开网页', Task: '子任务', Agent: '子任务' }

function fillTool(node, item) {
  node.className = `tool ${item.state}`
  const summary = el('summary', '')
  summary.append(el('span', 'dot'), el('span', 'name', TOOL_NAMES[item.name] || item.name), el('span', 'title', item.title))
  const body = el('div', 'body')
  if (item.edit) {
    const diff = el('pre', 'diff')
    for (const [side, mark, text] of [['del', '- ', item.edit.removed], ['add', '+ ', item.edit.added]]) {
      if (text) diff.append(...text.split('\n').map((line) => el('div', side, mark + line)))
    }
    body.append(diff)
  } else {
    if (item.detail) body.append(el('pre', '', item.detail))
    if (item.output) body.append(el('pre', '', item.output))
  }
  node.replaceChildren(summary, body)
}

function fill(node, item) {
  if (item.kind === 'tool') return fillTool(node, item)
  node.className = item.kind
  if (item.kind === 'assistant') node.innerHTML = renderMarkdown(item.text)
  else node.textContent = [item.text, item.images ? `［图片 ×${item.images}］` : ''].filter(Boolean).join('\n')
}

function place(node, item) {
  const list = $('list')
  const firstPending = list.querySelector('.pending')
  if (item.kind !== 'tool') return list.insertBefore(node, firstPending)
  const last = firstPending ? firstPending.previousElementSibling : list.lastElementChild
  const group = last?.classList.contains('tools') ? last : list.insertBefore(el('div', 'tools'), firstPending)
  group.append(node)
}

function show(item) {
  if (item.kind === 'user') settle(item.text)
  const known = nodes.get(item.id)
  const node = known || document.createElement(item.kind === 'tool' ? 'details' : 'div')
  fill(node, item)
  if (known) return
  nodes.set(item.id, node)
  place(node, item)
}

/** 自己刚发的话先显示出来，等终端真的收下再换成正式的那条。 */
function settle(text) {
  const index = pending.findIndex((entry) => entry.text === text)
  if (index < 0) return
  pending[index].node.remove()
  pending = pending.filter((_, i) => i !== index)
}

function drawStatus() {
  const status = $('status')
  const seconds = Math.floor((Date.now() - busySince) / 1000)
  const words = {
    starting: '等 Claude Code 启动', busy: `工作中 · ${seconds} 秒`, waiting: '终端里有一个选择，先去那边选好', ended: '终端已经关了',
  }
  status.textContent = problem || words[info.state] || ''
  status.className = problem ? 'error' : info.state
}

function setInfo(next) {
  if (next.state === 'busy' && info.state !== 'busy') busySince = Date.now()
  if (next.state !== info.state) problem = ''
  info = next
  const project = info.cwd.split('/').filter(Boolean).at(-1) || '/'
  $('project').textContent = project
  $('project').title = info.cwd
  document.title = `${project} · cc-bubble`
  $('entry').hidden = !info.entrypoint
  $('entry').textContent = info.entrypoint
  $('entry').classList.toggle('other', info.entrypoint !== 'cli')
  $('version').textContent = info.version ? `Claude Code ${info.version}` : ''
  $('list').dataset.empty = info.state === 'starting' ? '' : '还没有对话'
  $('composer').hidden = info.state === 'readonly' || info.state === 'ended'
  $('stop').hidden = info.state !== 'busy'
  drawStatus()
  drawSend()
}

const drawSend = () => { $('send').disabled = !info.writable || info.state === 'waiting' || !$('input').value.trim() }
const fit = () => {
  const input = $('input')
  input.style.height = 'auto'
  input.style.height = `${input.scrollHeight}px`
}

const post = (path, body) =>
  fetch(path, { method: 'POST', headers: { 'content-type': 'application/json', 'x-cc-bubble': token }, body: JSON.stringify(body || {}) })

async function send() {
  const text = $('input').value.trim()
  if ($('send').disabled || !text) return
  $('input').value = ''
  fit()
  drawSend()
  const node = el('div', 'user pending', text)
  pending = [...pending, { text, node }]
  $('list').append(node)
  scroller.scrollTop = scroller.scrollHeight
  const response = await post('/say', { text }).catch(() => null)
  if (response?.ok) return
  settle(text)
  $('input').value = [text, $('input').value].filter(Boolean).join('\n')
  fit()
  drawSend()
  const reason = response ? (await response.json()).reason : 'gone'
  problem = { plugin: '气泡里说话要新一点的 Claude Code，先运行 claude update', gone: '连不上终端了，话还在输入框里' }[reason] || '没送进终端，话还在输入框里'
  drawStatus()
}

$('composer').addEventListener('submit', (event) => { event.preventDefault(); send() })
$('stop').addEventListener('click', () => post('/interrupt'))
$('input').addEventListener('input', () => { fit(); drawSend() })
$('input').addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' || event.shiftKey || event.isComposing || event.keyCode === 229) return
  event.preventDefault()
  send()
})
setInterval(drawStatus, 1000)

const events = new EventSource(`/events?t=${encodeURIComponent(token)}`)
events.onmessage = ({ data }) => {
  const event = JSON.parse(data)
  if (event.type === 'info') return setInfo(event.info)
  if (event.type === 'item') return keepBottom(() => show(event.item))
  nodes.clear()
  $('list').replaceChildren(...pending.map((entry) => entry.node))
  setInfo(event.info)
  event.items.forEach(show)
  scroller.scrollTop = scroller.scrollHeight
}
events.onerror = () => {
  if (info.state === 'ended') return events.close()
  problem = '终端已经关了，或者地址不完整'
  drawStatus()
}
events.onopen = () => { problem = ''; if (info.state) drawStatus() }
