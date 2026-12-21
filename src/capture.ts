// Serialized by chrome.scripting. All helpers must stay inside this function.
export type Locate = { kind: string; text: string; line: number; start: number; quote: string }
export function pageText(target?: Locate) {
  const changed = 'The page or selection changed. Review the saved passage here or scan the page again.'
  const unreadable =
    'No readable text here. Select text on an ordinary webpage or paste the policy instead.'
  const tooBig = 'The page is too large. Select a smaller section of the policy and try again.'
  const excluded =
    'input, textarea, select, option, button, script, style, noscript, template, iframe, canvas, svg, video, audio, object, embed, [hidden], [inert], [aria-hidden=true], [contenteditable]:not([contenteditable=false]), [role=textbox], [role=combobox]'
  if (!/^https?:$/.test(location.protocol) || !document.body) return { error: unreadable }
  const selection = window.getSelection()
  if (
    document.activeElement?.closest(
      'input,textarea,[contenteditable]:not([contenteditable=false]),[role=textbox]',
    )
  )
    return { error: 'Form fields are excluded. Select policy text outside the field.' }
  const selected = target ? target.kind === 'Selection' : !!selection && !selection.isCollapsed
  if (selected && (!selection || selection.isCollapsed || selection.rangeCount !== 1))
    return { error: changed }
  const selectionRange = selected ? selection!.getRangeAt(0) : null
  if (selectionRange?.commonAncestorContainer.parentElement?.closest(excluded))
    return { error: unreadable }
  const pieces: { node: Text; at: number; from: number; end: number }[] = []
  let raw = '',
    count = 0,
    stop = false
  const newline = () => {
    if (raw && !raw.endsWith('\n')) raw += '\n'
  }
  function visit(node: Node, depth: number, preserve = false): void {
    if (stop || ++count > 80000 || depth > 300 || raw.length > 130000) {
      stop = true
      return
    }
    if (selectionRange && !selectionRange.intersectsNode(node)) return
    if (node instanceof Text) {
      if (!node.length) return
      const from = node === selectionRange?.startContainer ? selectionRange.startOffset : 0
      const end = node === selectionRange?.endContainer ? selectionRange.endOffset : node.length
      if (end <= from) return
      if (end - from + raw.length > 130000) {
        stop = true
        return
      }
      if (/^\s*$/.test(node.data.slice(from, end)) && (!raw || /\s$/.test(raw))) return
      pieces.push({ node, at: raw.length, from, end })
      const string = node.data.slice(from, end)
      raw += preserve ? string : string.replace(/[\n\r]/g, ' ')
      return
    }
    if (!(node instanceof Element) || node.matches(excluded)) return
    const css = getComputedStyle(node)
    if (
      css.visibility !== 'visible' ||
      css.display === 'none' ||
      css.opacity === '0' ||
      css.contentVisibility === 'hidden'
    )
      return
    const block =
      node.tagName === 'BR' ||
      !['inline', 'contents', 'inline-block', 'inline-flex'].includes(css.display)
    if (block) newline()
    const pre = /pre|break-spaces/.test(css.whiteSpace)
    for (const child of node.childNodes) {
      if (
        node instanceof HTMLDetailsElement &&
        !node.open &&
        !(child instanceof HTMLElement && child.tagName === 'SUMMARY')
      )
        continue
      if (stop) return
      visit(child, depth + 1, pre)
    }
    if (block) newline()
  }
  visit(document.body, 0)
  if (stop) return { error: tooBig }
  // Collapse layout whitespace while preserving a map to the live DOM for each character.
  const map: number[] = []
  let text = '',
    space = -1,
    breakAt = -1,
    lines = 1
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i]
    if (/\s/.test(ch)) {
      if (ch === '\n') breakAt = i
      else if (space < 0) space = i
      continue
    }
    if (text && (space >= 0 || breakAt >= 0)) {
      text += breakAt >= 0 ? '\n' : ' '
      map.push(breakAt >= 0 ? breakAt : space)
      if (breakAt >= 0) lines++
    }
    space = -1
    breakAt = -1
    text += ch
    map.push(i)
  }
  if (!text) return { error: unreadable }
  if (text.length > 100000 || lines > 10000) return { error: tooBig }
  if (target) {
    const rows = text.split('\n')
    if (
      !target.quote ||
      target.text !== text ||
      rows[target.line - 1]?.slice(target.start, target.start + target.quote.length) !== target.quote
    )
      return { error: changed }
    const index = rows.slice(0, target.line - 1).reduce((n, s) => n + s.length + 1, 0) + target.start
    const a = map[index],
      b = map[index + target.quote.length - 1]
    const first = pieces.find((p) => p.at <= a && a < p.at + p.end - p.from),
      last = pieces.find((p) => p.at <= b && b < p.at + p.end - p.from)
    if (!first || !last || !selection) return { error: changed }
    const range = document.createRange()
    range.setStart(first.node, first.from + a - first.at)
    range.setEnd(last.node, last.from + b - last.at + 1)
    if (range.toString().replace(/\s/g, '') !== target.quote.replace(/\s/g, ''))
      return {
        error:
          'This passage crosses hidden or separated content. Use the highlighted snapshot instead.',
      }
    first.node.parentElement?.scrollIntoView({ block: 'center', behavior: 'instant' })
    // A selected excerpt is also the next validation input. Preserve that selection.
    if (!selected) {
      selection.removeAllRanges()
      selection.addRange(range)
    }
    return { ok: true }
  }
  return {
    source: {
      text,
      title: document.title.trim().slice(0, 160) || location.hostname,
      kind: selected ? ('Selection' as const) : ('Website' as const),
      host: location.hostname,
      captured: new Date().toISOString(),
    },
  }
}
