'use strict'
const { spawn } = require('node:child_process')
const fs = require('node:fs')

const inWsl = () => process.platform === 'linux' && /microsoft/i.test(fs.readFileSync('/proc/version', 'utf8'))

/** 用系统默认浏览器打开；打不开不影响终端，地址已经打印出来了。 */
function openWindow(url) {
  const [command, args, cwd] = inWsl()
    ? ['cmd.exe', ['/c', 'start', '', url], '/mnt/c']
    : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]]
  const child = spawn(command, args, { cwd, stdio: 'ignore', detached: true })
  child.on('error', () => {})
  child.unref()
}

module.exports = { openWindow }
