'use strict'
const fs = require('node:fs')
const path = require('node:path')

const TAIL_BYTES = 4 * 1024 * 1024
const MAX_ITEMS = 400
const MAX_OUTPUT = 6000

const clip = (text) => (text.length > MAX_OUTPUT ? `${text.slice(0, MAX_OUTPUT)}\n…` : text)
const blocksOf = (content) => (typeof content === 'string' ? [{ type: 'text', text: content }] : content || [])
const textOf = (content) => blocksOf(content).filter((b) => b.type === 'text').map((b) => b.text).join('\n')

/** 只留真人说的话：去掉 Claude Code 自己塞进来的标签内容。 */
function spokenText(content) {
  const text = textOf(content).replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, '').trim()
  const command = /<command-name>\s*(\/?[^<]+?)\s*<\/command-name>/.exec(text)
  if (command) {
    const args = /<command-args>([\s\S]*?)<\/command-args>/.exec(text)
    return `${command[1]} ${args ? args[1] : ''}`.trim()
  }
  return /^<(local-command|bash-|task-notification|command-)/.test(text) ? '' : text
}

function toolTitle(name, input, cwd) {
  const file = input.file_path || input.notebook_path
  if (file) return cwd && file.startsWith(`${cwd}/`) ? path.relative(cwd, file) : file
  return input.description || input.command || input.pattern || input.query || input.url || ''
}

function toolDetail(name, input) {
  if (name === 'Bash') return input.command || ''
  if (name === 'Edit') return ''
  if (name === 'Write') return clip(input.content || '')
  return clip(JSON.stringify(input, null, 2))
}

const editLines = (input) =>
  input.old_string === undefined ? null : { removed: clip(input.old_string), added: clip(input.new_string || '') }

/** 把会话记录一行行变成气泡条目；onChange 收到新增或更新的那一条。 */
class Conversation {
  constructor(onChange) {
    this.items = new Map()
    this.onChange = onChange
  }

  put(item) {
    this.items.set(item.id, item)
    if (this.items.size > MAX_ITEMS) this.items.delete(this.items.keys().next().value)
    this.onChange(item)
  }

  add(row) {
    if (row.isSidechain || row.isMeta || row.isCompactSummary) return
    if (row.type === 'user') this.addUser(row)
    else if (row.type === 'assistant') this.addAssistant(row)
    else if (row.type === 'attachment' && row.attachment.type === 'queued_command') this.addSpoken(row, row.attachment.prompt)
  }

  addSpoken(row, content) {
    const text = spokenText(content)
    const images = blocksOf(content).filter((b) => b.type === 'image').length
    if (/^\[Request interrupted by user/.test(text)) return this.put({ id: row.uuid, kind: 'note', text: '已中断' })
    if (text || images) this.put({ id: row.uuid, kind: 'user', text, images })
  }

  addUser(row) {
    const results = blocksOf(row.message.content).filter((b) => b.type === 'tool_result')
    if (!results.length) return this.addSpoken(row, row.message.content)
    for (const result of results) {
      const tool = this.items.get(result.tool_use_id)
      if (tool) this.put({ ...tool, state: result.is_error ? 'failed' : 'done', output: clip(textOf(result.content)) })
    }
  }

  addAssistant(row) {
    blocksOf(row.message.content).forEach((block, index) => {
      if (block.type === 'text' && block.text.trim()) {
        this.put({ id: `${row.uuid}:${index}`, kind: 'assistant', text: block.text })
      } else if (block.type === 'tool_use') {
        const input = block.input || {}
        this.put({
          id: block.id, kind: 'tool', name: block.name, state: 'running', output: '',
          title: toolTitle(block.name, input, row.cwd), detail: toolDetail(block.name, input), edit: editLines(input),
        })
      }
    })
  }
}

/** 只读新增的字节；写到一半的行留到下次。 */
class TranscriptReader {
  constructor(file, onRow) {
    this.file = file
    this.onRow = onRow
    this.rest = Buffer.alloc(0)
    const size = fs.statSync(file).size
    this.offset = Math.max(0, size - TAIL_BYTES)
    this.skipFirst = this.offset > 0
  }

  read() {
    const size = fs.statSync(this.file).size
    if (size <= this.offset) return
    const chunk = Buffer.alloc(size - this.offset)
    const fd = fs.openSync(this.file, 'r')
    const length = fs.readSync(fd, chunk, 0, chunk.length, this.offset)
    fs.closeSync(fd)
    this.offset += length
    const data = Buffer.concat([this.rest, chunk.subarray(0, length)])
    const end = data.lastIndexOf(10) + 1
    this.rest = data.subarray(end)
    const lines = data.subarray(0, end).toString('utf8').split('\n').filter(Boolean)
    if (this.skipFirst && lines.length) {
      lines.shift()
      this.skipFirst = false
    }
    for (const line of lines) this.onRow(JSON.parse(line))
  }
}

module.exports = { Conversation, TranscriptReader }
