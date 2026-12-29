'use strict'
const crypto = require('node:crypto')
const fs = require('node:fs')
const http = require('node:http')
const path = require('node:path')

const WEB = path.join(__dirname, '..', 'web')
const FILES = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/markdown.js': ['markdown.js', 'text/javascript; charset=utf-8'],
  '/style.css': ['style.css', 'text/css; charset=utf-8'],
}
const HEADERS = {
  'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'",
  'cache-control': 'no-store',
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
}
const MAX_BODY = 1024 * 1024

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    let size = 0
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_BODY) return req.destroy(new Error('内容太长'))
      chunks.push(chunk)
    })
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

/** 只在本机开；每次启动换一个口令，别的网页拿不到内容，也送不进话。 */
function createServer({ bubble, terminal }) {
  const token = crypto.randomBytes(24).toString('base64url')
  const allowed = (given) => {
    const [a, b] = [Buffer.from(given || ''), Buffer.from(token)]
    return a.length === b.length && crypto.timingSafeEqual(a, b)
  }
  const answer = (res, code, value) => {
    res.writeHead(code, { ...HEADERS, 'content-type': 'application/json' })
    res.end(JSON.stringify(value))
  }

  function streamEvents(res) {
    res.writeHead(200, { ...HEADERS, 'content-type': 'text/event-stream' })
    const push = (event) => res.write(`data: ${JSON.stringify(event)}\n\n`)
    push(bubble.snapshot())
    bubble.on('event', push)
    res.on('close', () => bubble.off('event', push))
  }

  async function say(req, res) {
    const { text } = JSON.parse(await readBody(req))
    if (typeof text !== 'string' || !text.trim()) return answer(res, 400, { reason: 'empty' })
    if (!terminal || !bubble.info.writable) return answer(res, 409, { reason: bubble.info.state })
    if (!terminal.canSay()) return answer(res, 409, { reason: 'plugin' })
    // 终端里开着选择框时先处理那边，免得话排在后面没人看见
    if (bubble.info.state === 'waiting') return answer(res, 409, { reason: 'waiting' })
    terminal.say(text.trim())
    answer(res, 200, { ok: true })
  }

  const server = http.createServer(async (req, res) => {
    const { port } = server.address()
    if (![`localhost:${port}`, `127.0.0.1:${port}`].includes(req.headers.host)) return answer(res, 403, { reason: 'host' })
    const url = new URL(req.url, 'http://localhost')
    const page = req.method === 'GET' && FILES[url.pathname]
    if (page) {
      res.writeHead(200, { ...HEADERS, 'content-type': page[1] })
      return res.end(fs.readFileSync(path.join(WEB, page[0])))
    }
    if (!allowed(req.headers['x-cc-bubble'] || url.searchParams.get('t'))) return answer(res, 403, { reason: 'token' })
    const route = `${req.method} ${url.pathname}`
    if (route === 'GET /events') return streamEvents(res)
    if (route === 'POST /say') {
      return say(req, res).catch((error) => answer(res, 400, { reason: error.message }))
    }
    if (route === 'POST /interrupt') {
      if (!terminal || bubble.info.state !== 'busy') return answer(res, 409, { reason: bubble.info.state })
      terminal.interrupt()
      return answer(res, 200, { ok: true })
    }
    answer(res, 404, { reason: 'not found' })
  })
  return { server, token }
}

module.exports = { createServer }
