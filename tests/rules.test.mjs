import test from 'node:test'
import assert from 'node:assert/strict'
import { analyze } from '../src/engine.ts'
import { docuMind } from '../src/documind.ts'
import { sample, validate } from '../src/model.ts'
import { plainReport } from '../src/report.ts'

const rule = (s) => {
  const rows = analyze(s).findings
  assert.equal(rows.length, 1, s)
  return rows[0]
}
const pairs = [
  ['The subscription does not renew automatically.', /won’t renew/],
  ['We will not automatically renew your plan.', /won’t renew/],
  ['No automatic renewal.', /won’t renew/],
  [
    'Your membership renews automatically every month for €12.99 unless you cancel.',
    /month for €12.99 unless you cancel/,
  ],
  [
    'This subscription will automatically renew every year unless you cancel.',
    /every year until canceled/,
  ],
  [
    'Your subscription automatically renews unless canceled at least 24 hours before the end of the current period.',
    /24 hours before the end/,
  ],
  ['The free trial converts to a paid subscription after 7 days unless you cancel.', /7 days unless/],
  [
    'If you do not cancel before the trial ends, you will be charged $19.99 per month.',
    /19.99 per month/,
  ],
  [
    'Cancellation must be received at least 4 business days before renewal.',
    /reach the company at least 4 business days/,
  ],
  [
    'You must cancel at least 7 days before your next billing date to avoid being charged.',
    /7 days before your next billing date/,
  ],
  [
    'You may cancel your subscription at any time by visiting your account settings.',
    /at any time through account settings/,
  ],
  ['Cancellation takes effect at the end of the current billing cycle.', /period ends/],
  ['Cancellations are not allowed.', /not allowed/],
  [
    'You can return items within 14 days of delivery, provided they are unopened and in their original packaging.',
    /unopened and in their original packaging/,
  ],
  [
    'You may return unused items within 30 days of purchase.',
    /unused items within 30 days of purchase/,
  ],
  [
    'Returns must be postmarked within 3 working days of delivery.',
    /postmarked within 3 working days of delivery/,
  ],
  ['Items must be returned unused and in their original packaging.', /unused and in their original/],
  ['Returns are accepted within 14 days.', /Check when the period starts/],
  ['You may not return opened items.', /can’t return opened/],
  ['No returns or exchanges.', /rules out both/],
  ['Final sale items are not eligible for return or exchange.', /can’t return or exchange/],
  [
    'A restocking fee of up to 15% may apply to opened items.',
    /may apply to opened items. The maximum is 15%/,
  ],
  ['Shipping costs are non-refundable.', /can’t get a refund for shipping costs/],
  ['No refunds except for defective items.', /except for defective items/],
  ['Refunds are processed within 5-7 business days.', /processed within 5-7 business days/],
  ['All disputes must be resolved through binding arbitration.', /arbitrator/],
  ['We may change these terms at any time without prior notice.', /without telling you first/],
  ['Das Abonnement verlängert sich nicht automatisch.', /doesn’t renew/],
  ['Die Kündigungsfrist beträgt 3 Monate.', /3 months/],
  ['Die Kosten der Rücksendung tragen Sie.', /pay to send/],
]
for (const [text, pattern] of pairs)
  test(text, () => {
    const f = rule(text)
    assert.equal(f.review, false)
    assert.equal(f.quote, text)
    assert.match(f.summary, pattern)
  })
test('exact offsets and whitespace, including repeated text, emoji, decimals and CRLF', () => {
  const s =
    '⚠️ Contract\r\n  No refunds. No refunds.   Your plan renews automatically for $3.50.\rNo returns.'
  const r = analyze(s)
  assert.deepEqual(
    r.findings.map((x) => x.line),
    [2, 2, 2, 3],
  )
  assert.equal(new Set(r.findings.map((f) => f.id)).size, 4)
  for (const x of r.findings)
    assert.equal(r.lines[x.line - 1].slice(x.start, x.start + x.quote.length), x.quote)
})
test('headings, adjacent condition scope, and actionable numbered clauses', () => {
  const r = analyze(sample.text)
  assert.equal(r.findings.length, 9)
  assert.deepEqual(
    r.findings.filter((x) => x.review).map((x) => x.line),
    [10, 11],
  )
  assert.equal(rule('1. Your subscription renews automatically').title, 'Automatic renewal')
})
test('exception remains in report, even when it has no separate match', () => {
  const text = 'Returns are accepted within 30 days of delivery. Except for sale items.'
  const f = rule(text)
  assert.ok(f.review)
  assert.equal(f.context.quote, 'Except for sale items.')
  assert.match(plainReport({ ...sample, text }, [f], 0), /Except for sale items/)
})
test('do not infer unconditional rights from an exception, a negation or unsupported terms', () => {
  for (const t of [
    'You cannot cancel until after six payments.',
    'We do not offer refunds unless required by law.',
    'Your plan does not automatically renew unless you opt in.',
    'Returns are accepted within 30 days, except for opened items.',
    'You will never have to pay a restocking fee.',
    'All sales are final.',
    'We do not require arbitration.',
  ]) {
    const f = rule(t)
    assert.ok(f.review, t)
    assert.doesNotMatch(f.summary, /you can return|renews on its own|the seller doesn’t/i)
  }
})
test('mixed or competing policy statements flag all relevant lines', () => {
  for (const t of [
    'Returns are accepted within 14 days.\nReturns are accepted within 30 days.',
    'No returns. You can return items within 7 days of delivery.',
    'Your subscription renews automatically.\nYour subscription does not renew automatically.',
    'No refunds. Refunds are processed within 3 days.',
  ]) {
    const all = analyze(t).findings
    assert.equal(all.length, 2)
    assert.ok(all.every((x) => x.review && x.note.includes('differ')))
  }
})
test('no supported text produces no guesses', () =>
  assert.deepEqual(analyze('We sell coffee.').findings, []))
test('reject oversize and unsupported input, expose finding cap', () => {
  for (const s of [' ', '\x00', 'x'.repeat(100001), 'x\n'.repeat(10000)])
    assert.throws(() => validate(s))
  const r = analyze('No refunds.\n'.repeat(252))
  assert.equal(r.findings.length, 250)
  assert.equal(r.skipped, 2)
})
test('DocuMind uses original lines, ambiguous date order and relative time', () => {
  const s = '  Please cancel by 03/04/2027.\n\nRespond within 14 days.\nDue 31.02.2027.'
  const { cues } = docuMind(s, 'DMY')
  assert.equal(cues[0].title, '2027-04-03')
  assert.equal(docuMind(s, 'MDY').cues[0].title, '2027-03-04')
  for (const phrase of ['Ambiguous', 'Relative time', 'Invalid date'])
    assert.ok(cues.some((x) => x.description.includes(phrase)))
  assert.ok(cues.some((x) => x.group === 'Actions' && x.title === 'Cancellation'))
  for (const c of cues)
    assert.equal(s.split('\n')[c.line - 1].slice(c.start, c.start + c.quote.length), c.quote)
  assert.throws(() => docuMind(s, 'YMD'))
})
test('DocuMind and TermsLens report evidence survives export', () => {
  const a = analyze(sample.text),
    d = docuMind(sample.text, 'DMY')
  const report = plainReport(sample, a.findings, 0, d.cues, 'DMY')
  for (const f of [...a.findings, ...d.cues]) assert.ok(report.includes('“' + f.quote + '”'))
  assert.match(report, /DocuMind/)
  assert.match(report, /No legal advice/)
})
test('a timing statement for delivery is not automatically a return deadline', () => {
  assert.equal(analyze('Items must be received within 7 days of purchase.').findings.length, 0)
})
test('a split negative is never converted into a positive claim', () => {
  const r = analyze('These terms do not apply to:\nYour plan renews automatically.')
  const last = r.findings.at(-1)
  assert.equal(last.title, 'Incomplete context')
  assert.ok(last.review)
  assert.doesNotMatch(last.summary, /renews on its own/)
})
test('uppercase required returns retain mandatory wording', () => {
  assert.match(rule('ITEMS MUST BE RETURNED WITHIN 15 DAYS OF PURCHASE.').summary, /^Return items/)
})
