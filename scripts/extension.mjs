/**
 * Optional full Chromium check. Use CHROMIUM_PATH for a Chrome for Testing
 * executable, or install Playwright Chromium. A headless shell lacks extensions.
 */
import { ORIGIN } from '../src/config.ts'
import { chromium } from 'playwright'
import { resolve } from 'node:path'
import { strict as assert } from 'node:assert'
const path = resolve('dist/chrome')
const context = await chromium.launchPersistentContext('', {
  ...(process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH }
    : { channel: 'chromium' }),
  headless: true,
  ignoreDefaultArgs: ['--disable-extensions'],
  args: ['--disable-extensions-except=' + path, '--load-extension=' + path],
})
try {
  context.setDefaultTimeout(10000)
  const worker =
    context.serviceWorkers().find((w) => w.url().endsWith('/worker.js')) ||
    (await context.waitForEvent('serviceworker', { predicate: (w) => w.url().endsWith('/worker.js') }))
  const details = await worker.evaluate(async () => ({
    url: chrome.runtime.getURL('review.html'),
    name: chrome.runtime.getManifest().name,
    permissions: await chrome.permissions.getAll(),
  }))
  assert.equal(details.name, 'LKNZMZD TermsLens')
  assert.deepEqual(details.permissions.permissions.sort(), ['activeTab', 'scripting', 'storage'])
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.goto(details.url + '#expired-test')
  await page.getByText(/temporary review expired/).waitFor()
  await page.getByRole('button', { name: 'Try sample' }).click()
  assert.match(await page.locator('aside mark').textContent(), /12.99/)
  await page.getByRole('button', { name: 'DocuMind' }).click()
  await page.getByText('within 30 days', { exact: true }).waitFor()
  // Intercept the proposed production address in this test context only.
  // The actual Chrome runtime handles external messages and sender metadata.
  await context.route(ORIGIN + '/**', async (route) => {
    const url = new URL(route.request().url())
    const file = {
      '/': 'index.html',
      '/site.js': 'site.js',
      '/site.css': 'site.css',
      '/icon.png': 'icon.png',
      '/inter.woff2': 'inter.woff2',
    }[url.pathname]
    if (!file) return route.abort()
    return route.fulfill({ path: resolve('dist/site', file) })
  })
  await page.getByRole('button', { name: 'Website', exact: true }).click()
  const webReady = context.waitForEvent('page')
  await page.getByRole('button', { name: 'Connect shortcuts' }).click()
  const web = await webReady
  await web.getByRole('button', { name: 'Connect TermsLens' }).click()
  const opened = context.waitForEvent('page')
  await web.getByRole('button', { name: 'DocuMind example' }).click()
  const example = await opened
  await example.getByText('within 30 days', { exact: true }).waitFor()
  await example.close()
  await web.getByRole('button', { name: 'Disconnect', exact: true }).click()
  await web.getByText('Disconnected.', { exact: true }).waitFor()
  await web.close()
  await page.reload()
  await page.locator('textarea').waitFor()
  assert.equal(await page.locator('textarea').inputValue(), '')
  assert.deepEqual(errors, [])
  console.log(
    'Unpacked extension installed. Real service worker, permissions, messaging, sample review, DocuMind and reload passed.',
  )
} finally {
  await context.close()
}
