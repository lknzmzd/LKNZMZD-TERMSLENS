import type { Source } from './model.ts'
import type { Citation, Finding } from './engine.ts'
import type { Cue } from './documind.ts'
import { pageText } from './capture.ts'

export function plainReport(
  source: Source,
  findings: Finding[],
  skipped: number,
  cues?: Cue[],
  order?: string,
  more = 0,
) {
  const result = [
    'TermsLens  •  LKNZMZD',
    source.title,
    [source.kind, source.host, source.captured].filter(Boolean).join(' · '),
    'Line numbers refer to the captured text. This rule-based review may miss clauses or exceptions. Verify the policy before acting. No legal advice.',
    '',
  ]
  if (!findings.length) result.push('No supported clauses matched. Read the original text.')
  if (skipped) result.push('Partial report. ' + skipped + ' further matches omitted.')
  for (const f of findings)
    result.push(
      f.title + '  ·  Line ' + f.line + (f.review ? '  ·  Check wording' : ''),
      f.summary,
      ...(f.note ? [f.note] : []),
      '“' + f.quote + '”',
      ...(f.context ? ['Related text · Line ' + f.context.line, '“' + f.context.quote + '”'] : []),
      '',
    )
  if (cues) {
    result.push(
      'DocuMind  ·  Date order ' + order,
      'Possible cues only. Check the original before acting.',
    )
    if (!cues.length) result.push('No supported cues matched.')
    if (more) result.push('Partial results. ' + more + ' additional cues omitted.')
    for (const c of cues)
      result.push(
        c.group + '  ·  Line ' + c.line + '  ·  ' + c.title,
        c.description,
        '“' + c.quote + '”',
        '',
      )
  }
  return result.join('\n')
}

export function save(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export async function locate(source: Source, c: Citation) {
  if (source.tabId === undefined || !source.documentId)
    throw Error('Use the highlighted snapshot for this passage.')
  try {
    const [frame] = await chrome.scripting.executeScript({
      target: { tabId: source.tabId, documentIds: [source.documentId] },
      func: pageText,
      args: [{ kind: source.kind, text: source.text, line: c.line, start: c.start, quote: c.quote }],
    })
    if (frame?.result?.ok) {
      const tab = await chrome.tabs.update(source.tabId, { active: true })
      if (tab?.windowId !== undefined) await chrome.windows.update(tab.windowId, { focused: true })
      return
    }
  } catch {
    /* Closed tab or permission revoked. Never retry against another document. */
  }
  throw Error('The original page is unavailable or changed. Use the snapshot or review the page again.')
}
