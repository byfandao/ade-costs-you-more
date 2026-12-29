#!/usr/bin/env node
'use strict'
// cc-bubble · 饭导 byfandao
// Claude Code 留在你的真终端里，旁边开一扇气泡窗。
const { Bubble } = require('../lib/bubble')
const { openWindow } = require('../lib/open-window')
const { createServer } = require('../lib/server')
const { resolveTranscript } = require('../lib/sessions')
const { openTerminal } = require('../lib/terminal')

const HELP = `用法
  cc-bubble                      在当前终端里启动 claude，并打开气泡窗
  cc-bubble -- claude --resume   换成你自己的启动命令
  cc-bubble --attach [会话]      只看：会话号或 .jsonl 文件，默认当前目录最近一场

选项
  --port <端口>   固定端口，默认随机
  --no-open       不自动打开浏览器
  --version, --help`

function fail(message) {
  console.error(`cc-bubble: ${message}`)
  process.exit(1)
}

function parse(argv) {
  const options = { command: ['claude'], port: 0, open: true, attach: false, which: '' }
  const args = [...argv]
  while (args.length) {
    const arg = args.shift()
    if (arg === '--') {
      if (args.length) options.command = args.splice(0)
    } else if (arg === '--attach') {
      options.attach = true
      if (args[0] && !args[0].startsWith('-')) options.which = args.shift()
    } else if (arg === '--port') {
      options.port = Number(args.shift())
      if (!Number.isInteger(options.port) || options.port < 1 || options.port > 65535) fail('--port 要跟一个端口号')
    } else if (arg === '--no-open') options.open = false
    else if (arg === '--help' || arg === '-h') options.help = true
    else if (arg === '--version' || arg === '-v') options.version = true
    else fail(`不认识 ${arg}。给 claude 的参数写在 -- 后面，比如：cc-bubble -- claude ${arg}`)
  }
  return options
}

function main() {
  const options = parse(process.argv.slice(2))
  if (options.help) return console.log(HELP)
  if (options.version) return console.log(require('../package.json').version)
  if (process.platform === 'win32') fail('在 Windows 上请到 WSL 里运行')
  if (!options.attach && !process.stdin.isTTY) fail('要在终端里运行')

  const bubble = new Bubble({ cwd: process.cwd() })
  let terminal = null
  if (options.attach) {
    const file = resolveTranscript(options.which, process.cwd())
    if (!file) fail(options.which ? `没找到会话 ${options.which}` : '当前目录还没有 Claude Code 会话')
    bubble.followFile(file)
  }

  const { server, token } = createServer({
    bubble,
    terminal: options.attach ? null : { canSay: () => terminal.canSay(), say: (text) => terminal.say(text), interrupt: () => terminal.interrupt() },
  })
  server.on('error', (error) => fail(error.code === 'EADDRINUSE' ? `端口 ${options.port} 被占用了` : error.message))
  server.listen(options.port, '127.0.0.1', () => {
    const url = `http://127.0.0.1:${server.address().port}/#${token}`
    console.log(`气泡窗  ${url}`)
    if (options.open) openWindow(url)
    if (options.attach) return
    terminal = openTerminal(options.command, {
      onPid: (pid) => bubble.followProcess(pid),
      onExit: (code) => {
        bubble.end()
        setTimeout(() => process.exit(code), 50) // 让气泡窗收到「已结束」
      },
    })
  })
  if (options.attach) return
  process.on('SIGINT', () => {}) // Ctrl+C 归终端里的程序处理
  for (const signal of ['SIGTERM', 'SIGHUP']) process.on(signal, () => (terminal ? terminal.close() : process.exit(1)))
}

main()
