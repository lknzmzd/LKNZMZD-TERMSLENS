import { chromium } from 'playwright'
import { unzipSync } from 'fflate'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { VERSION, ORIGIN } from '../src/config.ts'
import { sample } from '../src/model.ts'
import { analyze } from '../src/engine.ts'

const prefix = 'dist/LKNZMZD-TermsLens-' + VERSION + '-'
const files = unzipSync(await readFile(prefix + 'Cloudflare.zip'))
const download = 'downloads/' + prefix.slice(5) + 'Chrome.zip'
const original = await readFile(prefix + 'Chrome.zip')
assert.deepEqual(Buffer.from(files[download]), original)
const csp = Buffer.from(files._headers)
  .toString()
  .match(/Content-Security-Policy: (.+)/)[1]
assert.match(csp, /connect-src 'none'/)
const chromeZip = unzipSync(original)
const manifest = JSON.parse(Buffer.from(chromeZip['manifest.json']).toString())
assert.deepEqual(manifest.externally_connectable, { matches: [ORIGIN + '/*'] })
assert.ok(
  files['404.html'] &&
    files['index.html'] &&
    files['privacy/index.html'] &&
    files['install/index.html'],
)
for (const name of Object.keys(files))
  assert.deepEqual(await readFile('dist/site/' + name), Buffer.from(files[name]))

// Test the generated worker with controlled Chrome event and storage adapters.
const id = 'abcdefghijklmnopabcdefghijklmnop',
  base = 'chrome-extension://' + id + '/'
let state = {},
  invite,
  external,
  removed,
  click,
  opened = [],
  now = Date.now(),
  tab = 10
const listeners = []
const fake = {
  action: { onClicked: { addListener: (fn) => (click = fn) } },
  runtime: {
    id,
    getURL: (s) => base + s,
    onMessage: { addListener: (fn) => listeners.push(fn) },
    onMessageExternal: { addListener: (fn) => (external = fn) },
  },
  storage: {
    session: {
      get: async () => structuredClone(state),
      set: async (v) => {
        state = structuredClone(v)
      },
      remove: async (k) => {
        delete state[k]
      },
    },
  },
  tabs: {
    create: async ({ url }) => {
      opened.push(url)
      return { id: ++tab }
    },
    update: async (id, { url }) => {
      invite = url
    },
    onRemoved: { addListener: (fn) => (removed = fn) },
  },
}
vm.runInNewContext(Buffer.from(chromeZip['worker.js']).toString(), {
  chrome: fake,
  URL,
  crypto,
  Date: { now: () => now },
  setTimeout: () => {},
})
function internal(type) {
  return new Promise((resolve) => {
    for (const fn of listeners) fn({ type }, { url: base + 'review.html', id }, resolve)
  })
}
function send(msg, changes = {}) {
  const sender = {
    tab: { id: state.shortcut?.tab },
    frameId: 0,
    url: ORIGIN + '/',
    origin: ORIGIN,
    ...changes,
  }
  return new Promise((resolve) => external(msg, sender, resolve))
}
await click({ url: ORIGIN + '/', id: 1 })
assert.equal(opened.at(-1), base + 'review.html#website')
assert.ok((await internal('website-invite')).ok)
const code = state.shortcut.token
const approve = { action: 'approve', token: code }
assert.equal(invite, ORIGIN + '/#connect=' + id + '.' + code)
for (const changes of [
  { origin: 'https://test.pages.dev' },
  { tab: { id: 0 } },
  { frameId: 1 },
  { url: ORIGIN + '/install/' },
  { id: 'other' },
])
  assert.equal((await send(approve, changes)).ok, false)
assert.equal((await send({ action: 'empty', token: code })).ok, false)
assert.equal((await send({ ...approve, body: 'terms' })).ok, false)
const attempts = await Promise.all([send(approve), send(approve)])
assert.equal(attempts.filter((x) => x.ok).length, 1)
const token = attempts[0].token
assert.notEqual(token, code)
assert.equal((await send({ action: 'empty', token: code })).ok, false)
for (const action of ['read', 'scan', 'open_url', 'constructor'])
  assert.equal((await send({ action, token })).ok, false)
for (const [action, path] of [
  ['empty', 'review.html'],
  ['sample', 'review.html#sample'],
  ['dates', 'review.html#dates'],
]) {
  now += 1600
  assert.ok((await send({ action, token })).ok)
  assert.equal(opened.at(-1), base + path)
  assert.ok((await send({ action, token })).busy)
}
now += 8 * 3600000
assert.equal((await send({ action: 'status', token })).ok, false)
await internal('website-invite')
const expired = state.shortcut.token
now += 301000
assert.equal((await send({ action: 'approve', token: expired })).ok, false)
await internal('website-invite')
removed(state.shortcut.tab)
assert.equal((await send({ action: 'approve', token: state.shortcut.token })).ok, false)
await internal('website-invite')
await internal('website-forget')
assert.deepEqual(state, {})
console.log(
  'ZIP, fixed origin, top-level tab, sender checks, invite rotation, replay, launch commands, expiry and revocation passed.',
)
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined })
const errors = []
const received = []
try {
  const ctx = await browser.newContext({ acceptDownloads: true })
  ctx.setDefaultTimeout(7500)
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const btn = (name) => page.getByRole('button', { name, exact: true })
  const link = (name) => page.getByRole('link', { name, exact: true })
  await page.route('https://**/*', (r) => {
    const u = new URL(r.request().url())
    received.push(u.href)
    if (
      ![ORIGIN, 'https://dev.pages.dev'].includes(u.origin) ||
      u.search ||
      u.hash ||
      r.request().method() !== 'GET'
    ) {
      errors.push(u.href)
      return r.abort()
    }
    const path = u.pathname.slice(1) + (u.pathname.endsWith('/') ? 'index.html' : '')
    if (!files[path]) {
      errors.push(path)
      return r.abort()
    }
    const contentType = {
      js: 'text/javascript',
      css: 'text/css',
      html: 'text/html',
      png: 'image/png',
      woff2: 'font/woff2',
      zip: 'application/zip',
    }[path.split('.').at(-1)]
    return r.fulfill({
      body: Buffer.from(files[path]),
      contentType,
      headers: {
        ...(path === download ? { 'Content-Disposition': 'attachment' } : {}),
        'Content-Security-Policy': csp,
        'X-Content-Type-Options': 'nosniff',
      },
    })
  })
  await page.goto('https://dev.pages.dev/')
  await page.locator('.policy').waitFor()
  const actual = analyze(sample.text).findings
  for (const [name, index] of [
    ['Cancellation', 1],
    ['Returns', 3],
    ['Renewal', 0],
  ]) {
    await btn(name).click()
    assert.equal(await page.locator('blockquote').textContent(), '“' + actual[index].quote + '”')
    await link('See full review').click()
    assert.equal(await page.locator('aside mark').textContent(), actual[index].quote)
    await btn('Website').click()
  }
  const n = received.length
  await link('Review terms').click()
  await page
    .locator('textarea')
    .fill('Your plan renews automatically.\nNo refunds.\nUnpublished policy private-marker.')
  await btn('Review terms').click()
  await page.locator('aside mark').waitFor()
  assert.equal(await page.locator('.card').count(), 2)
  assert.equal(received.length, n)
  await btn('Website').click()
  await link('Open DocuMind').click()
  await page.locator('textarea').fill('Cancel by 03/04/2027.')
  await btn('Review terms').click()
  await page.getByText('2027-04-03', { exact: true }).waitFor()
  await btn('Website').click()
  await btn('Connect Chrome').click()
  assert.ok(await page.locator('dialog .warning').isVisible())
  await page.locator('dialog .primary').click()
  async function checkDownload() {
    const [d] = await Promise.all([page.waitForEvent('download'), link('Download Chrome ZIP').click()])
    assert.deepEqual(await readFile(await d.path()), original)
  }
  await checkDownload()
  await page.goto('https://dev.pages.dev/privacy/')
  await page.getByRole('heading', { name: 'Privacy & limits' }).waitFor()
  await page.goto('https://dev.pages.dev/install/')
  await page.getByRole('heading', { name: 'Install TermsLens' }).waitFor()
  await page.goto(pathToFileURL(resolve(prefix + 'Website.html')).href)
  await page.locator('.policy').waitFor()
  for (const width of [320, 375, 390, 768, 880, 900, 1100, 1440]) {
    await page.setViewportSize({ width, height: 820 })
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      true,
      'viewport ' + width,
    )
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await btn('Returns').click()
  await link('See full review').click()
  await page.locator('dialog mark').waitFor()
  assert.equal(await page.locator('dialog mark').textContent(), actual[3].quote)
  await page.keyboard.press('Escape')
  await btn('Website').click()
  await page.setViewportSize({ width: 1280, height: 840 })
  await link('Get for Chrome').click()
  await checkDownload()
  console.log(
    'Website and preview passed at eight widths, examples, reader, DocuMind, preview-host restrictions, privacy and byte-identical downloads.',
  )
  // Simulate only the browser transport. The actual web client and shipped worker handle both ends.
  await page.exposeFunction('testSend', async (target, msg) => {
    assert.equal(target, id)
    assert.deepEqual(Object.keys(msg).sort(), ['action', 'token'])
    return await send(msg)
  })
  await page.addInitScript(() => {
    window.chrome = window.chrome || {}
    Object.defineProperty(window.chrome, 'runtime', {
      value: { sendMessage: (target, msg, done) => window.testSend(target, msg).then(done) },
    })
  })
  await internal('website-invite')
  await page.goto(invite)
  await btn('Connect TermsLens').waitFor()
  assert.equal(page.url(), ORIGIN + '/')
  await btn('Connect TermsLens').click()
  await btn('New extension review').click()
  await page.getByText('Opened in a new Chrome tab.').waitFor()
  assert.equal(opened.at(-1), base + 'review.html')
  await page.reload()
  await btn('Connected').click()
  await btn('Disconnect').click()
  await page.getByText('Disconnected.', { exact: true }).waitFor()
  assert.equal(state.shortcut, undefined)
  assert.deepEqual(errors, [])
  assert.ok(
    received.every(
      (url) => !url.includes('private-marker') && !url.includes('connect=') && !url.includes('token'),
    ),
  )
  console.log(
    'Browser-to-worker flow passed with simulated Chrome messaging. No policy text or invitation appeared in requests.',
  )
} finally {
  await browser.close()
}
