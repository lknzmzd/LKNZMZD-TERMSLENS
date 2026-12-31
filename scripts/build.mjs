import { ORIGIN, VERSION } from '../src/config.ts'
import { build } from 'esbuild'
import { mkdir, readFile, writeFile, rm, copyFile, readdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { zipSync } from 'fflate'
import sharp from 'sharp'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const dir = 'dist/chrome/'
const manifest = JSON.parse(await readFile('public/manifest.json', 'utf8'))
if (
  VERSION !== manifest.version ||
  VERSION !== JSON.parse(await readFile('package.json', 'utf8')).version
)
  throw Error('Release versions must agree')
if (!/^https:\/\/[a-z0-9][a-z0-9.-]+$/.test(ORIGIN) || new URL(ORIGIN).origin !== ORIGIN)
  throw Error('A fixed HTTPS hostname is required')
manifest.externally_connectable = { matches: [ORIGIN + '/*'] }
const prefix = 'dist/LKNZMZD-TermsLens-' + manifest.version + '-'
await rm('dist', { recursive: true, force: true })
await mkdir(dir, { recursive: true })
for (const [file, sha] of Object.entries({
  'analyze.mjs': 'afe6f2ff082a3d042a9bcc25e82d87a19579384e',
  'document.mjs': '380662dca4f2c7960f0ca1e7db6bc8cfd4c40ce5',
})) {
  const body = await readFile('documind/' + file)
  if (
    createHash('sha1')
      .update('blob ' + body.length + '\0')
      .update(body)
      .digest('hex') !== sha
  )
    throw Error('Local DocuMind snapshot changed. Verify source hashes before building.')
}
const opts = {
  bundle: true,
  format: 'iife',
  target: 'chrome120',
  minify: true,
  legalComments: 'none',
  define: { 'process.env.NODE_ENV': '"production"' },
}
await build({ ...opts, entryPoints: ['src/app.tsx'], outfile: dir + 'app.js' })
await build({
  ...opts,
  entryPoints: ['src/worker.ts'],
  format: 'esm',
  minify: false,
  outfile: dir + 'worker.js',
})
const css = await readFile('src/style.css', 'utf8')
const font = await readFile(
  'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
)
const logo = await readFile('public/logo.svg')
for (const n of [16, 32, 48, 128])
  await sharp(logo)
    .resize(n, n)
    .png()
    .toFile(dir + 'icon' + n + '.png')
let licenses =
  'LKNZMZD TermsLens\nLocal review engine from LKNZMZD DocuMind 0.2.0\nhttps://github.com/lknzmzd/LKNZMZD-DOCUMIND/tree/25b601a367b1f25dd0dc51d2785c8618627828d1\n'
for (const lib of ['react', 'react-dom', 'scheduler', 'lucide-react', '@fontsource-variable/inter']) {
  licenses += '\n\n' + lib + '\n' + (await readFile('node_modules/' + lib + '/LICENSE', 'utf8'))
}
await writeFile(dir + 'NOTICES.txt', licenses)
await writeFile(dir + 'manifest.json', JSON.stringify(manifest, null, 2))
await writeFile(dir + 'inter.woff2', font)
await writeFile(dir + 'style.css', css)
const html =
  '<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="referrer" content="no-referrer"><title>TermsLens · LKNZMZD</title>'
const body =
  '</head><body><div id="root"></div><noscript>Enable JavaScript to review policy text locally.</noscript>'
await writeFile(
  dir + 'review.html',
  html +
    '<link rel="icon" href="icon32.png"><link rel="stylesheet" href="style.css">' +
    body +
    '<script src="app.js"></script></body></html>',
)
const js = (await readFile(dir + 'app.js', 'utf8')).replace(/<\/script/gi, '<\\/script')
const csp =
  "default-src 'none'; script-src 'sha256-" +
  createHash('sha256').update(js).digest('base64') +
  "'; style-src 'unsafe-inline'; font-src data:; img-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'"
const demo =
  html +
  '<meta http-equiv="Content-Security-Policy" content="' +
  csp +
  '"><link rel="icon" href="data:image/svg+xml;base64,' +
  logo.toString('base64') +
  '"><style>' +
  css.replace('inter.woff2', 'data:font/woff2;base64,' + font.toString('base64')) +
  '</style>' +
  body +
  '<script>' +
  js +
  '</script><!--\n' +
  licenses.replaceAll('--', '- -') +
  '\n--></body></html>'
await writeFile(prefix + 'Demo.html', demo)
const files = {}
for (const item of (await readdir(dir)).sort()) files[item] = new Uint8Array(await readFile(dir + item))
await writeFile(prefix + 'Chrome.zip', zipSync(files, { level: 9, mtime: new Date(2026, 0, 1) }))
console.log('Built unpacked extension, Chrome ZIP and offline demo in dist/')
const site = 'dist/site/'
const download = '/downloads/LKNZMZD-TermsLens-' + VERSION + '-Chrome.zip'
const chromeBytes = await readFile(prefix + 'Chrome.zip')
const digest = createHash('sha256').update(chromeBytes).digest('hex')
const siteCss = css + '\n' + (await readFile('src/site.css', 'utf8'))
const metadata =
  '<meta name="description" content="Read terms, renewals, cancellations and return conditions in plain language. Check every explanation against the original text."><meta name="theme-color" content="#0b6855">'
async function compileSite(href) {
  const built = await build({
    ...opts,
    entryPoints: ['src/site.tsx'],
    write: false,
    define: { ...opts.define, CHROME_DOWNLOAD: JSON.stringify(href), CHECKSUM: JSON.stringify(digest) },
  })
  return built.outputFiles[0].text
}
const siteHtml =
  html +
  metadata +
  '<link rel="icon" href="/icon.png"><link rel="stylesheet" href="/site.css">' +
  body +
  '<script src="/site.js"></script></body></html>'
const siteFiles = {
  'index.html': lknzmzdPublicSeo(siteHtml),
  'sitemap.xml': "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n  <url><loc>https://termslens.lknzmzd.com/</loc></url>\n</urlset>\n",
  'privacy/index.html': siteHtml.replace('<title>TermsLens · LKNZMZD', '<title>Privacy · TermsLens'),
  'install/index.html': siteHtml.replace('<title>TermsLens · LKNZMZD', '<title>Install · TermsLens'),
  'site.css': siteCss,
  'site.js': await compileSite(download),
  'inter.woff2': font,
  'icon.png': await readFile(dir + 'icon128.png'),
  'NOTICES.txt': licenses,
  _headers: await readFile('public/_headers', 'utf8'),
  '404.html':
    html +
    '<link rel="stylesheet" href="/site.css"></head><body><main class="starter"><h2>Page not found</h2><p>Check the address or go back to <a href="/">TermsLens home</a>.</p></main></body></html>',
  [download.slice(1)]: chromeBytes,
  'checksums.txt': digest + '  ' + download.slice(1) + '\n',
  'robots.txt': "User-agent: *\nAllow: /\nDisallow: /downloads/\nSitemap: https://termslens.lknzmzd.com/sitemap.xml\n",
}
const packed = {}
for (const [file, value] of Object.entries(siteFiles)) {
  await mkdir(site + file.split('/').slice(0, -1).join('/'), { recursive: true })
  await writeFile(site + file, value)
  packed[file] = new Uint8Array(Buffer.from(value))
}
await writeFile(prefix + 'Cloudflare.zip', zipSync(packed, { level: 9, mtime: new Date(2026, 0, 1) }))
const previewJS = (
  await compileSite('data:application/zip;base64,' + chromeBytes.toString('base64'))
).replace(/<\/script/gi, '<\\/script')
const preview =
  html +
  metadata +
  '<meta http-equiv="Content-Security-Policy" content="' +
  csp.replace(
    createHash('sha256').update(js).digest('base64'),
    createHash('sha256').update(previewJS).digest('base64'),
  ) +
  '"><link rel="icon" href="data:image/svg+xml;base64,' +
  logo.toString('base64') +
  '"><style>' +
  siteCss.replace('inter.woff2', 'data:font/woff2;base64,' + font.toString('base64')) +
  '</style>' +
  body +
  '<script>' +
  previewJS +
  '</script><!--\n' +
  licenses.replaceAll('--', '- -') +
  '\n--></body></html>'
await writeFile(prefix + 'Website.html', preview)
console.log('Cloudflare website ready in dist/site. Generated upload ZIP and single-file preview.')


// Public homepage metadata; never applied to demo, private, or workspace routes.
function lknzmzdPublicSeo(html) {
  const head = html.split(/<\/head>/i)[0];
  const tags = [["name","author","Ilkin Azimzade"],["name","description","Review policy excerpts alongside plain-language notes. A LKNZMZD project by Ilkin Azimzade."],["property","og:type","website"],["property","og:site_name","LKNZMZD"],["property","og:title","LKNZMZD TermsLens"],["property","og:description","Review policy excerpts alongside plain-language notes. A LKNZMZD project by Ilkin Azimzade."],["property","og:url","https://termslens.lknzmzd.com/"],["name","twitter:card","summary"],["name","twitter:title","LKNZMZD TermsLens"],["name","twitter:description","Review policy excerpts alongside plain-language notes. A LKNZMZD project by Ilkin Azimzade."]];
  const additions = tags.filter(([key, name]) => !new RegExp('\\b' + key + '\\s*=\\s*["\\\']' + name + '["\\\']', 'i').test(head)).map(([key, name, value]) => '<meta ' + key + '="' + name + '" content="' + value + '">');
  if (!/\brel\s*=\s*["']canonical["']/i.test(head)) additions.push("<link rel=\"canonical\" href=\"https://termslens.lknzmzd.com/\">");
  return html.replace(/<\/head>/i, () => additions.join('\n') + '\n</head>');
}
