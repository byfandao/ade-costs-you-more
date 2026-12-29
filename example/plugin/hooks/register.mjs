// 气泡窗把每句话写成一个文件，放进 $CC_BUBBLE_INBOX；这里取走，直接交给 Claude Code。
// 不碰终端里的输入框：不用等粘贴完，不会丢回车，也不会把字打进确认框。
const POLL_MS = 50

export const register = (on) => {
  on('session.start', async ($, e, next) => {
    const result = await next(e)
    const inbox = await $.env.get('CC_BUBBLE_INBOX')
    if (inbox) {
      $.clock.every(POLL_MS, () => deliver($, inbox))
      await $.fs.write(`${inbox}/ready`, '')
    }
    return result
  })
}

async function deliver($, inbox) {
  const names = (await $.fs.list(inbox)).map((entry) => entry.name).filter((name) => name.endsWith('.txt')).sort()
  for (const name of names) {
    const file = `${inbox}/${name}`
    const text = await $.fs.read(file)
    await $.fs.remove(file) // 先取走再提交，同一句不会交两次
    void $.prompt.submit({ text, asUser: true })
  }
}
