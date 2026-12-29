'use strict'
const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const configDir = () => process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude')

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch (error) {
    if (error.code === 'ENOENT' || error instanceof SyntaxError) return null // 还没写，或正写到一半
    throw error
  }
}

/** rootPid 自己和它的后代，离得近的排前面。 */
function family(rootPid) {
  const children = new Map()
  for (const line of execFileSync('ps', ['-A', '-o', 'pid=,ppid='], { encoding: 'utf8' }).split('\n')) {
    const [pid, parent] = line.trim().split(/\s+/).map(Number)
    if (pid) children.set(parent, [...(children.get(parent) || []), pid])
  }
  const found = [rootPid]
  for (const pid of found) found.push(...(children.get(pid) || []))
  return found
}

/** 启动器可能给 claude 换了配置目录，以那个进程自己的环境为准（Linux 上才读得到）。 */
function configDirOf(pid) {
  try {
    const found = /(?:^|\0)CLAUDE_CONFIG_DIR=([^\0]+)/.exec(fs.readFileSync(`/proc/${pid}/environ`, 'utf8'))
    return found ? found[1] : configDir()
  } catch (error) {
    if (['ENOENT', 'EACCES', 'ESRCH'].includes(error.code)) return configDir()
    throw error
  }
}

function registration(pid) {
  const home = configDirOf(pid)
  const session = readJson(path.join(home, 'sessions', `${pid}.json`))
  return session && { ...session, home }
}

/** Claude Code 会按进程号登记自己的会话。只认我们启动的那个进程，不去猜哪个文件最新。 */
function findSessionOf(rootPid, startedAfter) {
  for (const pid of family(rootPid)) {
    const session = registration(pid)
    if (session && session.sessionId && session.startedAt >= startedAfter) return session
  }
  return null
}

const projectsDir = (home) => path.join(home, 'projects')
const folderOf = (home, cwd) => path.join(projectsDir(home), cwd.replace(/[^a-zA-Z0-9]/g, '-'))

/** 会话记录在哪个项目文件夹里；cwd 很长时文件夹名会被截短，所以再逐个文件夹找一遍。 */
function transcriptOf(sessionId, cwd, home = configDir()) {
  if (!/^[\w-]+$/.test(sessionId) || !fs.existsSync(projectsDir(home))) return null
  const others = () => fs.readdirSync(projectsDir(home)).map((name) => path.join(projectsDir(home), name))
  const inFolder = (folder) => path.join(folder, `${sessionId}.jsonl`)
  if (cwd && fs.existsSync(inFolder(folderOf(home, cwd)))) return inFolder(folderOf(home, cwd))
  return others().map(inFolder).find((file) => fs.existsSync(file)) || null
}

/** --attach 的参数可以是文件、会话号；不写就取当前目录最近的一场。 */
function resolveTranscript(which, cwd) {
  if (which && fs.existsSync(which)) return path.resolve(which)
  if (which) return transcriptOf(which, cwd)
  const folder = folderOf(configDir(), cwd)
  if (!fs.existsSync(folder)) return null
  const newest = fs.readdirSync(folder)
    .filter((name) => name.endsWith('.jsonl'))
    .map((name) => ({ file: path.join(folder, name), at: fs.statSync(path.join(folder, name)).mtimeMs }))
    .sort((a, b) => b.at - a.at)[0]
  return newest ? newest.file : null
}

module.exports = { findSessionOf, registration, resolveTranscript, transcriptOf }
