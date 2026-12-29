'use strict'
const { EventEmitter } = require('node:events')
const { findSessionOf, registration, transcriptOf } = require('./sessions')
const { Conversation, TranscriptReader } = require('./transcript')

const TICK_MS = 120

/** 一扇气泡窗看到的全部内容：是哪场会话、现在忙不忙、说过什么。 */
class Bubble extends EventEmitter {
  constructor({ cwd }) {
    super()
    this.startedAt = Date.now()
    this.info = { state: 'starting', cwd, entrypoint: '', version: '', writable: false, waitingFor: '' }
    this.reset()
  }

  reset() {
    this.reader = null
    this.conversation = new Conversation((item) => this.emit('event', { type: 'item', item }))
    this.emit('event', this.snapshot())
  }

  snapshot() {
    return { type: 'snapshot', info: this.info, items: [...this.conversation.items.values()] }
  }

  setInfo(change) {
    const next = { ...this.info, ...change }
    if (JSON.stringify(next) === JSON.stringify(this.info)) return
    this.info = next
    this.emit('event', { type: 'info', info: next })
  }

  /** 跟着自己启动的那个进程走；/clear 换了会话号也跟过去。 */
  followProcess(pid) {
    this.every(TICK_MS, () => {
      const session = this.claudePid ? registration(this.claudePid) : findSessionOf(pid, this.startedAt)
      if (session) this.showSession(session)
      if (this.reader) this.reader.read()
    })
  }

  followFile(file) {
    this.reader = new TranscriptReader(file, (row) => this.showRow(row))
    this.setInfo({ state: 'readonly' })
    this.every(TICK_MS, () => this.reader.read())
  }

  showSession(session) {
    this.claudePid = session.pid
    if (session.sessionId !== this.sessionId) {
      this.sessionId = session.sessionId
      this.reset()
    }
    this.setInfo({
      state: ['busy', 'waiting'].includes(session.status) ? session.status : 'idle',
      waitingFor: session.waitingFor || '',
      cwd: session.cwd,
      entrypoint: session.entrypoint,
      version: session.version,
      writable: true,
    })
    if (this.reader) return
    const file = transcriptOf(this.sessionId, session.cwd, session.home) // 说第一句话之后才有
    if (file) this.reader = new TranscriptReader(file, (row) => this.showRow(row))
  }

  showRow(row) {
    if (this.info.state === 'readonly' && row.cwd) {
      this.setInfo({ cwd: row.cwd, entrypoint: row.entrypoint || '', version: row.version || '' })
    }
    this.conversation.add(row)
  }

  every(ms, work) {
    work()
    this.timer = setInterval(work, ms)
  }

  end() {
    clearInterval(this.timer)
    this.setInfo({ state: 'ended', writable: false })
  }
}

module.exports = { Bubble }
