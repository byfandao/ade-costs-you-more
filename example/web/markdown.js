'use strict'
// 一个够用的 Markdown：先转义再加标签，所以会话内容里的 HTML 只会当文字显示。
const renderMarkdown = (() => {
  const escape = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

  function inline(source) {
    const codes = []
    return escape(source)
      .replace(/\u0000/g, '')
      .replace(/(`+)(.+?)\1/g, (_, ticks, code) => `\u0000${codes.push(code.trim()) - 1}\u0000`)
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*\w])\*([^*\s][^*]*?)\*(?![*\w])/g, '$1<em>$2</em>')
      .replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[i]}</code>`)
  }

  const cells = (line) => line.trim().replace(/^\||\|$/g, '').split('|').map((cell) => inline(cell.trim()))
  const row = (line, tag) => `<tr>${cells(line).map((cell) => `<${tag}>${cell}</${tag}>`).join('')}</tr>`
  const ITEM = /^\s*([-*+]|\d+[.)])\s+/
  const BREAK = /^(```|#{1,6}\s|>\s?|\s*([-*+]|\d+[.)])\s+|(-{3,}|\*{3,})\s*$)/

  function takeWhile(lines, start, test) {
    let end = start
    while (end < lines.length && test(lines[end], end)) end++
    return end
  }

  return (text) => {
    const lines = text.split('\n')
    const out = []
    let i = 0
    while (i < lines.length) {
      const line = lines[i]
      let end = i + 1
      if (!line.trim()) { i++; continue }
      if (/^\s*```/.test(line)) {
        end = takeWhile(lines, i + 1, (l) => !/^\s*```\s*$/.test(l))
        out.push(`<pre><code>${escape(lines.slice(i + 1, end).join('\n'))}</code></pre>`)
        end++
      } else if (/^#{1,6}\s/.test(line)) {
        const level = Math.min(3, line.match(/^#+/)[0].length)
        out.push(`<h${level}>${inline(line.replace(/^#+\s+/, ''))}</h${level}>`)
      } else if (/^(-{3,}|\*{3,})\s*$/.test(line)) {
        out.push('<hr>')
      } else if (line.includes('|') && /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(lines[i + 1] || '')) {
        end = takeWhile(lines, i + 2, (l) => l.includes('|') && l.trim())
        out.push(`<div class="table"><table><thead>${row(line, 'th')}</thead><tbody>${lines.slice(i + 2, end).map((l) => row(l, 'td')).join('')}</tbody></table></div>`)
      } else if (/^>\s?/.test(line)) {
        end = takeWhile(lines, i, (l) => /^>\s?/.test(l))
        out.push(`<blockquote>${lines.slice(i, end).map((l) => inline(l.replace(/^>\s?/, ''))).join('<br>')}</blockquote>`)
      } else if (ITEM.test(line)) {
        end = takeWhile(lines, i, (l) => ITEM.test(l) || /^\s+\S/.test(l))
        const tag = /^\s*\d/.test(line) ? 'ol' : 'ul'
        const items = lines.slice(i, end).reduce((all, l) => (ITEM.test(l) ? [...all, l.replace(ITEM, '')] : [...all.slice(0, -1), `${all.at(-1)} ${l.trim()}`]), [])
        out.push(`<${tag}>${items.map((item) => `<li>${inline(item)}</li>`).join('')}</${tag}>`)
      } else {
        end = takeWhile(lines, i, (l, at) => l.trim() && (at === i || !BREAK.test(l)))
        out.push(`<p>${lines.slice(i, end).map(inline).join('<br>')}</p>`)
      }
      i = end
    }
    return out.join('')
  }
})()

if (typeof module !== 'undefined') module.exports = { renderMarkdown }
