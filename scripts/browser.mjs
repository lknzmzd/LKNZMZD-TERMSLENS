import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { strict as assert } from 'node:assert'
import { pageText } from '../src/capture.ts'
import { sample } from '../src/model.ts'
import { analyze } from '../src/engine.ts'
import { unzipSync } from 'fflate'
import vm from 'node:vm'
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })
const errors = [],
  requests = []
const demo = pathToFileURL(resolve('dist/LKNZMZD-TermsLens-1.1.0-Demo.html')).href
const fixture =
  '<!doctype html><meta charset="UTF-8"><title>Trial terms</title><article><h2>Trial terms</h2><p>Your plan <b>automatically renews</b> monthly.</p><div hidden>Secret one</div><div style="display:none">Secret two</div><p style="opacity:0">Secret three</p><p id="quote">Returns are accepted within 14 days of delivery.</p><form><input value="1234"><textarea>Secret four</textarea><select><option>Secret five</option></select></form><div contenteditable>Secret six</div><details><summary>More info</summary>Secret seven</details><div role="textbox">Secret eight</div><p>No refunds. No refunds.</p></article>'
try {
  const ctx = await browser.newContext({ acceptDownloads: true })
  ctx.setDefaultTimeout(5000)
  const p = await ctx.newPage()
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) requests.push(r.url())
  })
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const btn = (name) => p.getByRole('button', { name, exact: true })
  const mark = () => p.locator('aside mark').textContent()
  const count = () => p.locator('.card').count()
  await p.goto(demo)
  await p.locator('.card').first().waitFor()
  const actual = analyze(sample.text)
  assert.equal(await count(), actual.findings.length)
  for (const [i, f] of actual.findings.entries()) {
    await p.locator('.card').nth(i).click()
    assert.equal(await mark(), f.quote)
  }
  await btn('Previous passage').click()
  assert.equal(await mark(), actual.findings.at(-2).quote)
  await btn('2 to check').click()
  assert.equal(await count(), 2)
  await p.getByLabel('Filter results').selectOption({ value: 'Returns' })
  assert.equal(await count(), 2)
  await btn('Expand original text').click()
  assert.ok(await p.locator('dialog mark').isVisible())
  await p.keyboard.press('Escape')
  await btn('DocuMind').click()
  assert.equal(await count(), 3)
  await btn('Export').click()
  const download = p.waitForEvent('download')
  await p.locator('dialog .option').first().click()
  const d = await download
  const text = await readFile(await d.path(), 'utf8')
  assert.match(text, /DocuMind/)
  assert.match(text, /unless you cancel/)
  assert.match(text, /Related text/)
  await p.keyboard.press('Escape')
  await btn('New review').click()
  await btn('Review terms').click()
  assert.ok(await p.getByRole('alert').isVisible())
  const paste = 'Cancel by 03/04/2027.\nNo refunds.\n<img src=x onerror=alert(1)>'
  await p.locator('textarea').fill(paste)
  await btn('Review terms').click()
  assert.equal(await p.locator('img').count(), 0)
  assert.ok((await p.locator('.paper').textContent()).includes('<img'))
  await btn('DocuMind').click()
  assert.match(await p.locator('.card').first().innerText(), /2027-04-03/)
  await p.getByLabel('Slash dates').selectOption('MDY')
  assert.match(await p.locator('.card').first().innerText(), /2027-03-04/)
  await btn('New review').click()
  const file = (bytes) =>
    p
      .locator('input[type=file]')
      .setInputFiles({ name: 'policy.txt', mimeType: 'text/plain', buffer: Buffer.from(bytes) })
  await file([0xff, 0xff])
  await p.getByRole('alert').waitFor()
  assert.match(await p.getByRole('alert').textContent(), /UTF-8/)
  await file('a'.repeat(100001))
  await p.getByText(/This text exceeds/).waitFor()
  await file('Coffee is delicious.')
  await p.getByText('policy.txt').waitFor()
  await btn('Review terms').click()
  assert.ok(await p.getByText('No matching passages').isVisible())
  await btn('New review').click()
  await btn('Clear review').click()
  assert.equal(await p.locator('.paper').count(), 0)
  assert.equal(await p.locator('textarea').inputValue(), '')
  await btn('Try sample').click()
  for (const width of [320, 375, 390, 768, 801, 910, 1300]) {
    await p.setViewportSize({ width, height: 800 })
    assert.ok(
      await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'layout overflow ' + width,
    )
  }
  await p.setViewportSize({ width: 390, height: 844 })
  await p.getByText('Binding arbitration', { exact: true }).click()
  await p.locator('dialog mark').waitFor()
  await p.waitForFunction(() => {
    const r = document.querySelector('dialog .paper').getBoundingClientRect(),
      m = document.querySelector('dialog mark').getBoundingClientRect()
    return m.top >= r.top && m.bottom <= r.bottom
  })
  await p.keyboard.press('Escape')
  assert.deepEqual(errors, [])
  assert.deepEqual(requests, [])
  console.log(
    'Offline demo passed: all sample quotes, navigation, filters, DocuMind, export, paste, TXT, errors, clear, mobile, 7 widths and no external requests.',
  )
  const site = await ctx.newPage()
  await site.route('**/*', (r) => r.fulfill({ contentType: 'text/html', body: fixture }))
  await site.goto('https://shop.example/policy?secret=1234#token')
  const { source } = await site.evaluate(pageText)
  assert.equal(source.kind, 'Website')
  assert.equal(source.host, 'shop.example')
  assert.equal(
    source.text,
    'Trial terms\nYour plan automatically renews monthly.\nReturns are accepted within 14 days of delivery.\nMore info\nNo refunds. No refunds.',
  )
  assert.doesNotMatch(JSON.stringify(source), /Secret|1234|token/)
  for (const f of analyze(source.text).findings) {
    const target = { ...source, ...f }
    assert.ok((await site.evaluate(pageText, target)).ok)
    assert.equal(await site.evaluate(() => getSelection().toString()), f.quote)
  }
  await site.evaluate(() => {
    const s = getSelection(),
      r = document.createRange(),
      n = document.querySelector('#quote').firstChild
    r.setStart(n, 0)
    r.setEnd(n, 27)
    s.removeAllRanges()
    s.addRange(r)
  })
  const selected = (await site.evaluate(pageText)).source
  assert.equal(selected.kind, 'Selection')
  assert.equal(selected.text, 'Returns are accepted within')
  assert.ok(
    (await site.evaluate(pageText, { ...selected, line: 1, start: 0, quote: selected.text })).ok,
  )
  await site.locator('input').focus()
  assert.match((await site.evaluate(pageText)).error, /Form fields/)
  await site.evaluate(() => {
    document.activeElement.blur()
    getSelection().removeAllRanges()
    document.querySelector('#quote').textContent = 'Policy changed'
  })
  assert.match(
    (await site.evaluate(pageText, { ...source, ...analyze(source.text).findings[1] })).error,
    /changed/,
  )
  await site.evaluate(() => {
    document.body.textContent = 'x'.repeat(100001)
  })
  assert.match((await site.evaluate(pageText)).error, /large/)
  console.log(
    'Capture passed: inline markup, duplicates, partial selection, closed sections, forms, hidden elements, URL minimization, changed content and size limits.',
  )
  // Execute the actual packaged service worker against browser pages using a test Chrome API adapter.
  const files = unzipSync(await readFile('dist/LKNZMZD-TermsLens-1.1.0-Chrome.zip'))
  const manifest = JSON.parse(Buffer.from(files['manifest.json']).toString())
  assert.deepEqual(manifest.permissions, ['activeTab', 'scripting', 'storage'])
  assert.ok(!manifest.host_permissions && !manifest.content_scripts)
  for (const file of [
    'app.js',
    'style.css',
    'worker.js',
    'inter.woff2',
    'review.html',
    ...Object.values(manifest.icons),
  ])
    assert.ok(files[file]?.length)
  let onClick, onMessage, created
  const base = 'chrome-extension://fixture/'
  const chrome = {
    action: { onClicked: { addListener: (fn) => (onClick = fn) } },
    runtime: {
      id: 'fixture',
      getURL: (path) => base + path,
      onMessage: { addListener: (fn) => (onMessage = fn) },
      onMessageExternal: { addListener: () => {} },
    },
    scripting: {
      executeScript: async ({ target, func }) => {
        assert.equal(target.tabId, 10)
        return [{ documentId: 'doc-A', result: await site.evaluate(func) }]
      },
    },
    tabs: {
      onRemoved: { addListener: () => {} },
      create: async ({ url }) => {
        created = url
      },
    },
  }
  vm.runInNewContext(Buffer.from(files['worker.js']).toString(), {
    chrome,
    crypto,
    setTimeout: () => {},
  })
  await site.reload()
  await onClick({ id: 10, url: site.url() })
  assert.match(created, /review.html#[a-f0-9-]+$/)
  const token = created.split('#')[1]
  function claim(url) {
    let result
    onMessage({ type: 'claim', token }, { id: 'fixture', url }, (r) => (result = r))
    return result
  }
  assert.equal(claim(base + 'else.html'), undefined)
  const received = claim(created)
  assert.equal(received.source.documentId, 'doc-A')
  assert.equal(received.source.text, source.text)
  assert.match(claim(created).error, /expired/)
  await onClick({ id: 10, url: 'chrome://settings' })
  let fallback
  onMessage(
    { type: 'claim', token: created.split('#')[1] },
    { id: 'fixture', url: created },
    (r) => (fallback = r),
  )
  assert.match(fallback.error, /Paste/)
  console.log(
    'Package passed: manifest, assets, worker with simulated Chrome APIs, one-time handoff and restricted-page fallback.',
  )
} finally {
  await browser.close()
}
