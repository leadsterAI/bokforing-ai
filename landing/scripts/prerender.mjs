// Puts each page's words into its own HTML file, so search engines and link
// previews that do not run scripts still read the page. Runs after vite build:
// serves dist/, opens every page in headless Chromium (reduced motion, so
// counters show their last number), and writes what the page shows into the
// page's index.html as plain markup inside a hidden box in #root. React clears
// #root when it starts, so a visitor never sees it: the screen stays exactly as
// before. Kept: headings, paragraphs, lists, tables, links, ids and a line break
// wherever the page keeps two pieces of text apart. Dropped: classes, styles,
// drawings, images, scripts and anything not shown at 1280 px.
//
// Needs playwright-core and a Chromium (on this box: .tools/node_modules and
// PLAYWRIGHT_BROWSERS_PATH=/opt/playwright-browsers). Without them it says so
// and leaves dist/ as it is.
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const dist = path.resolve(here, '../dist')
const base = process.env.LANDING_BASE ?? '/bokf%C3%B6ring.ai/'
// The public address the pages are read at: the preview path's host (aisetups.ai), or on the site's
// own domain build (base '/') SITE_ORIGIN from brand-core.ts. The snapshot and llms-full.txt name it,
// never the local server the pages are drawn on.
const SITE_ORIGIN = fs.readFileSync(path.join(here, '../src/brand-core.ts'), 'utf8').match(/SITE_ORIGIN = '([^']+)'/)?.[1] ?? 'https://xn--bokfring-q4a.ai'
const publicOrigin = base !== '/' ? (process.env.LANDING_ORIGIN ?? 'https://aisetups.ai') : SITE_ORIGIN
// The files may be served from another path than the pages (see vite.config.ts); serve dist/ under both.
const fileBase = process.env.LANDING_FILE_BASE ?? base
const plainBases = [...new Set([decodeURIComponent(base), decodeURIComponent(fileBase)])]
process.env.PLAYWRIGHT_BROWSERS_PATH ??= '/opt/playwright-browsers'

let chromium
for (const p of ['playwright-core', path.resolve(here, '../../.tools/node_modules/playwright-core/index.mjs')]) {
  try {
    ;({ chromium } = await import(p))
    break
  } catch {}
}
if (!chromium) {
  console.warn('prerender: no playwright-core here, pages keep their empty #root')
  process.exit(0)
}

// Every page the build wrote: dist/<route>/index.html
const routes = []
;(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory() && e.name !== 'assets' && e.name !== 'fonts' && e.name !== 'konst' && !(dir === dist && e.name === 'app')) walk(p)
    else if (e.name === 'index.html') routes.push('/' + path.relative(dist, path.dirname(p)).split(path.sep).join('/'))
  }
})(dist)
routes.sort()

// The page as the build wrote it, without an earlier snapshot.
const SNAP = /<div id="root"><!--snap-->[\s\S]*?<!--\/snap--><\/div>/
const shellOf = (file) => fs.readFileSync(file, 'utf8').replace(SNAP, '<div id="root"></div>')
const fileOf = (route) => path.join(dist, route === '/' ? '' : route.slice(1), 'index.html')

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.webp': 'image/webp', '.woff2': 'font/woff2', '.json': 'application/json' }
const server = http.createServer((req, res) => {
  // The page base is percent-encoded (/bokf%C3%B6ring.ai/); compare both sides decoded.
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  const under = plainBases.find((b) => p.startsWith(b))
  if (!under) return res.writeHead(404).end()
  p = p.slice(under.length - 1)
  let file = path.join(dist, p)
  if (!file.startsWith(dist)) return res.writeHead(403).end()
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html')
  if (!fs.existsSync(file)) file = path.join(dist, 'index.html')
  const body = file.endsWith('index.html') ? shellOf(file) : fs.readFileSync(file)
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }).end(body)
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const origin = `http://127.0.0.1:${server.address().port}`

// Runs in the page: the shown content of #root as plain markup.
function snapshot() {
  const KEEP = new Set(['H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'P', 'UL', 'OL', 'LI', 'A', 'STRONG', 'EM', 'B', 'I', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD', 'DL', 'DT', 'DD', 'SECTION', 'ARTICLE', 'NAV', 'MAIN', 'HEADER', 'FOOTER', 'ASIDE', 'DETAILS', 'SUMMARY', 'BLOCKQUOTE', 'CODE', 'PRE', 'FIGURE', 'FIGCAPTION', 'TIME', 'BR'])
  const SKIP = new Set(['SCRIPT', 'STYLE', 'SVG', 'svg', 'CANVAS', 'NOSCRIPT', 'IFRAME', 'VIDEO', 'AUDIO', 'TEMPLATE', 'IMG', 'PICTURE', 'INPUT', 'TEXTAREA', 'SELECT'])
  const BLOCK = /^(block|flex|grid|list-item|table|table-row|table-cell|flow-root)$/
  const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const attr = (t) => esc(t).replace(/"/g, '&quot;')
  function ser(n, parentFlow) {
    if (n.nodeType === 3) return esc(n.data.replace(/\s+/g, ' '))
    if (n.nodeType !== 1 || SKIP.has(n.tagName)) return ''
    if (n.getAttribute('aria-hidden') === 'true') return ''
    const cs = getComputedStyle(n)
    if (cs.display === 'none' || cs.visibility === 'hidden') return ''
    const flow = cs.display.includes('flex') || cs.display.includes('grid')
    let inner = ''
    for (const c of n.childNodes) inner += ser(c, flow)
    const tag = n.tagName
    if (tag === 'BR') return '<br>'
    if (KEEP.has(tag)) {
      if (!inner.trim() && !n.id) return ''
      let a = ''
      if (n.id) a += ` id="${attr(n.id)}"`
      if (tag === 'A' && n.getAttribute('href')) a += ` href="${attr(n.getAttribute('href'))}"`
      if (tag === 'TIME' && n.getAttribute('datetime')) a += ` datetime="${attr(n.getAttribute('datetime'))}"`
      if ((tag === 'TD' || tag === 'TH') && n.colSpan > 1) a += ` colspan="${n.colSpan}"`
      const t = tag.toLowerCase()
      return `<${t}${a}>${inner.trim()}</${t}>`
    }
    // A box of its own on the page keeps its text apart from what is beside it.
    if (BLOCK.test(cs.display) || parentFlow) return inner.trim() ? `\n${inner.trim()}\n` : ''
    return inner
  }
  const root = document.getElementById('root')
  let out = ''
  for (const c of root.childNodes) out += ser(c, false)
  return out.replace(/\n\s*\n+/g, '\n').trim()
}

let browser
try {
  browser = await chromium.launch()
} catch (e) {
  console.warn('prerender: Chromium did not start, pages keep their empty #root\n' + String(e).split('\n')[0])
  server.close()
  process.exit(0)
}
const rows = []
// The API docs as plain text, for llms-full.txt.
const docs = []
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' })
  for (const route of routes) {
    const page = await ctx.newPage()
    const url = origin + base + (route === '/' ? '' : route.slice(1))
    await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 })
    // A busy machine can draw the page after the network is quiet: wait for its heading.
    await page.waitForSelector('#root h1', { timeout: 20000 }).catch(() => {})
    // A long list that comes in slices (/docs/api/errors) is snapshot whole.
    await page.waitForFunction(() => !document.querySelector('[data-filling]'), null, { timeout: 30000 }).catch(() => {})
    await page.waitForTimeout(250)
    // Links built from the page's own address (a share link) name the local server: give them the public one.
    let html = (await page.evaluate(snapshot))
      .split(encodeURIComponent(origin)).join(encodeURIComponent(publicOrigin))
      .split(origin).join(publicOrigin)
    if (route.startsWith('/docs/')) docs.push([route, await page.title(), html])
    await page.close()
    // A very long page (the error codes) keeps only its headings, so its HTML stays light.
    if (Buffer.byteLength(html) > 150 * 1024) html = `<main>${(html.match(/<h[1-4][^>]*>[\s\S]*?<\/h[1-4]>/g) ?? []).join('\n')}</main>`
    const file = fileOf(route)
    const doc = shellOf(file)
    if (!doc.includes('<div id="root"></div>')) throw new Error(`no empty #root in ${file}`)
    fs.writeFileSync(file, doc.replace('<div id="root"></div>', () => `<div id="root"><!--snap--><div hidden>${html}</div><!--/snap--></div>`))
    const words = html.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length
    rows.push([route, words, Buffer.byteLength(html)])
    if (words < 30) throw new Error(`${route} shows only ${words} words`)
  }
} finally {
  await browser.close()
  server.close()
}
// llms-full.txt: every API docs page as text, headings as Markdown, in the order of the pages.
{
  const text = (html) =>
    html
      .replace(/<h([1-4])[^>]*>/g, (_, n) => '\n\n' + '#'.repeat(Number(n)) + ' ')
      .replace(/<\/h[1-4]>/g, '\n')
      .replace(/<li[^>]*>/g, '\n- ')
      .replace(/<(br|\/p|\/tr|\/pre|\/ul|\/ol|\/table|\/dd)[^>]*>/g, '\n')
      .replace(/<\/t[dh]>/g, ' | ')
      .replace(/<[^>]+>/g, '')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  const origin = publicOrigin + base.replace(/\/$/, '')
  // Only the page's own article: the docs header and side menu are the same on every page.
  const own = (html) => html.match(/<article[^>]*>[\s\S]*<\/article>/)?.[0] ?? html
  const body = docs.map(([r, title, html]) => `<page url="${origin}${r}" title="${title}">\n${text(own(html))}\n</page>`).join('\n\n')
  fs.writeFileSync(path.join(dist, 'llms-full.txt'), body + '\n')
  console.log(`llms-full.txt: ${docs.length} docs pages, ${Math.round(Buffer.byteLength(body) / 1024)} kB`)
}
for (const [r, w, b] of rows) console.log(`${r.padEnd(44)} ${String(w).padStart(6)} words ${String(Math.round(b / 1024)).padStart(5)} kB`)
console.log(`prerender: ${rows.length} pages`)
