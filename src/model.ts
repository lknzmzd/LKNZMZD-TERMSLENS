export type Source = {
  title: string
  kind: 'Website' | 'Selection' | 'Sample' | 'Pasted text' | 'Text file'
  host?: string
  text: string
  tabId?: number
  documentId?: string
  captured?: string
}
export type Capture = { source?: Source; error?: string }
export const sample: Source = {
  kind: 'Sample',
  host: 'evertrail.example',
  title: 'Evertrail Membership Terms',
  text: [
    '1. Membership & billing',
    'Your membership will automatically renew every month at a rate of $12.99 unless you cancel.',
    'To prevent renewal, you must cancel at least 48 hours before your next billing date.',
    'Cancellation takes effect at the end of the current billing period.',
    '2. Returns & refunds',
    'Unused items in their original packaging may be returned within 30 days of delivery.',
    'Final sale items are not eligible for return or exchange.',
    'A restocking fee of up to 15% may apply to opened items.',
    '3. Changes to these terms',
    'We may modify these terms at any time without prior notice.',
    'Different terms may apply to promotional memberships.',
    '4. Dispute resolution',
    'All disputes must be resolved through binding arbitration.',
  ].join('\n'),
}

export function validate(text: string) {
  if (!text.trim()) throw Error('Paste a passage or choose a text file first.')
  if (text.length > 100000 || text.split(/\r\n?|\n/).length > 10000)
    throw Error(
      'This text exceeds 100,000 characters or 10,000 lines. Select a shorter passage to review.',
    )
  if (/\x00/.test(text))
    throw Error('The source contains unsupported characters. Use plain UTF-8 text.')
  return text.replace(/\r\n?/g, '\n')
}
