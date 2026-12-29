'use strict'
const { spawn } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const readline = require('node:readline')

const PLUGIN = path.join(__dirname, '..', 'plugin')

/** 在当前终端里原样跑一条命令。气泡窗里说的话交给插件提交，不往终端里打字。 */
function openTerminal(command, { onPid, onExit }) {
  const inbox = fs.mkdtempSync(path.join(os.tmpdir(), 'cc-bubble-'))
  const plugins = [process.env.CLAUDE_CODE_PLUGIN_DIRS, PLUGIN].filter(Boolean).join(path.delimiter)
  const bridge = spawn('python3', [path.join(__dirname, 'pty-bridge.py'), ...command], {
    stdio: ['inherit', 'inherit', 'inherit', 'pipe', 'pipe'],
    env: { ...process.env, CLAUDE_CODE_PLUGIN_DIRS: plugins, CC_BUBBLE_INBOX: inbox },
  })
  const keys = bridge.stdio[3]
  keys.on('error', () => {}) // 终端先退出时管道会断，退出事件会照常处理
  readline.createInterface({ input: bridge.stdio[4] }).on('line', (line) => {
    const event = JSON.parse(line)
    if (event.pid) onPid(event.pid)
  })
  const finish = (code) => {
    fs.rmSync(inbox, { recursive: true, force: true })
    onExit(code)
  }
  bridge.on('error', (error) => {
    console.error(error.code === 'ENOENT' ? 'cc-bubble: 需要先安装 python3' : `cc-bubble: ${error.message}`)
    finish(1)
  })
  bridge.on('exit', (code) => finish(code ?? 1))
  let sent = 0
  return {
    /** 插件装上了才能说话；老版本 Claude Code 不认这种插件。 */
    canSay: () => fs.existsSync(path.join(inbox, 'ready')),
    say: (text) => {
      const name = String(++sent).padStart(8, '0')
      fs.writeFileSync(path.join(inbox, `${name}.part`), text)
      fs.renameSync(path.join(inbox, `${name}.part`), path.join(inbox, `${name}.txt`)) // 改名是一步完成的，插件读不到写一半的
    },
    interrupt: () => keys.write(`${JSON.stringify({ key: 'esc' })}\n`),
    close: () => bridge.kill('SIGHUP'),
  }
}

module.exports = { openTerminal }
