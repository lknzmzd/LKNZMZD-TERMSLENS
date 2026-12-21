import { analyzeDocument } from '../documind/document.mjs'
import { validate } from './model.ts'
import type { Citation } from './engine.ts'
export type Cue = Citation & {
  id: string
  group: 'Dates' | 'Actions' | 'Review' | 'Document type'
  title: string
  description: string
}
type Hit = {
  line: number | null
  source: string
  label?: string | RegExp
  iso?: string
  kind?: string
  reason?: string
  expression?: string
}
export function docuMind(text: string, order: 'DMY' | 'MDY') {
  const source = validate(text),
    lines = source.split('\n')
  const result = analyzeDocument([{ number: 1, text: source }], order)
  const cues: Cue[] = []
  let skipped = 0
  const seen = new Set<string>()
  function append(group: Cue['group'], items: Hit[]) {
    for (const hit of items) {
      if (!hit.line || typeof hit.label === 'object') throw Error('Unsupported DocuMind evidence.')
      const line = lines[hit.line - 1]
      if (!hit.source || !line || line.trim() !== hit.source)
        throw Error('DocuMind could not verify a source line.')
      const key = [group, hit.line, hit.label, hit.iso, hit.expression, hit.reason].join('|')
      if (seen.has(key)) continue
      seen.add(key)
      if (cues.length >= 250) {
        skipped++
        continue
      }
      const title = hit.iso || hit.label?.split(' / ')[0] || hit.expression || 'Check the wording'
      const description =
        hit.reason?.replace('; verify', '. Verify') ||
        hit.kind ||
        (group === 'Actions'
          ? 'Possible action wording. Check who is expected to act.'
          : 'Possible document category based on this line.')
      cues.push({
        line: hit.line,
        quote: hit.source,
        start: line.indexOf(hit.source),
        group,
        id: 'dm' + cues.length,
        title,
        description,
      })
    }
  }
  append('Dates', result.dates)
  append('Actions', result.actions)
  append('Review', result.review)
  append('Document type', result.classification)
  return { cues, skipped }
}
