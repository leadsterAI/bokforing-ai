// Draws the link previews (og:image) the pages name: 1200 × 630 JPEGs in dist/og/, laid out as
// theirs. On the left our wordmark, a blue line naming the kind of page, the title in our serif, a
// short grey line and the address; on the right the painting (Prins Eugen, Molnet, 1895) in a
// rounded frame, with an approval card on the start page's picture and the plans on /priser's.
//
// vite.config.ts decides which page gets which picture and writes the list to
// node_modules/.og-specs.json; this only draws it. A picture already drawn from the same spec and
// this same file is copied from node_modules/.cache/og/ instead of drawn again.
//
// Needs playwright-core and a Chromium, like prerender.mjs (on this box: .tools/node_modules and
// PLAYWRIGHT_BROWSERS_PATH=/opt/playwright-browsers). Without them it fails, since the pages
// already name the pictures.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')
const dist = path.join(root, 'dist')
const specsFile = path.join(root, 'node_modules/.og-specs.json')
const cacheDir = path.join(root, 'node_modules/.cache/og')
process.env.PLAYWRIGHT_BROWSERS_PATH ??= '/opt/playwright-browsers'

if (!fs.existsSync(specsFile)) {
  console.error('og: no node_modules/.og-specs.json; run vite build first')
  process.exit(1)
}
const specs = JSON.parse(fs.readFileSync(specsFile, 'utf8'))
fs.mkdirSync(cacheDir, { recursive: true })

const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const fileUrl = (p) => pathToFileURL(p).href
// The site's own font faces, pointed at the built files.
const fontsCss = fs.readFileSync(path.join(root, 'src/fonts.css'), 'utf8').replace(/url\('\/fonts\//g, `url('${fileUrl(path.join(dist, 'fonts'))}/`)
const painting = fileUrl(path.join(dist, 'konst/molnet-1920.webp'))

// The two cards that sit on the painting. Our own demo company and plans, as the site shows them.
const CARDS = {
  start: `
    <div class="card">
      <div class="head"><span><b>Ditt Bolag AB</b><i>/</i>Att göra</span><span class="quiet">3 förslag väntar</span></div>
      <div class="row"><div><b>Kortköp V-1043</b><small>5410 Förbrukningsinventarier</small></div><span class="amt">−2340 kr</span></div>
      <div class="row"><div><b>Molnbacka Trädgård AB</b><small>Kundfaktura 1052 är betald</small></div><span class="amt in">18,750 kr</span></div>
      <div class="row"><div><b>Molnverket Norden AB</b><small>6540 IT-tjänster</small></div><span class="amt">−1420 kr</span></div>
      <div class="foot"><span class="quiet">Förslag från Claude</span><span class="btn">Godkänn alla</span></div>
    </div>`,
  priser: `
    <div class="card">
      <div class="row"><div><b>Open</b><small>För er som bokför själva</small></div><span class="amt">0 kr</span></div>
      <div class="row tint"><div><b>Auto<em>Vårt förslag</em></b><small>Kopplingar och AI som konterar</small></div><span class="amt">199 kr/mån<small>249 kr månadsvis</small></span></div>
      <div class="row"><div><b>Bolag</b><small>För större bolag och koncerner</small></div><span class="amt">Offert</span></div>
      <div class="row"><div><b>Byrå</b><small>Pris per klient</small></div><span class="amt">199 kr/klient</span></div>
      <div class="foot"><span class="quiet">Priser utan moms</span><span class="btn">30 dagar gratis</span></div>
    </div>`,
}

function html(spec) {
  const wide = spec.layout !== 'page'
  return `<!doctype html><html lang="sv"><head><meta charset="utf-8"><style>
${fontsCss}
html,body{margin:0}
body{width:1200px;height:630px;overflow:hidden;position:relative;background:#f6f5f3;color:#1a1410;font-family:Geist,sans-serif;-webkit-font-smoothing:antialiased}
.word{position:absolute;left:72px;top:60px;font-family:'Hedvig Letters Serif',serif;font-weight:700;font-size:40px;line-height:1;letter-spacing:-.02em}
.text{position:absolute;left:72px;top:0;bottom:0;width:${wide ? 456 : 690}px;display:flex;flex-direction:column;justify-content:center}
.eyebrow{margin:0 0 16px;font-size:23px;color:#3b6fe0}
h1{margin:0;font-family:Petrona,serif;font-weight:600;font-size:${wide ? 58 : 62}px;line-height:1.04;letter-spacing:-.02em;text-wrap:balance}
.sub{margin:22px 0 0;font-size:23px;line-height:1.35;color:#6e6254}
.url{position:absolute;left:72px;bottom:54px;font-size:22px;color:#6e6254}
.art{position:absolute;right:36px;top:36px;bottom:36px;width:${wide ? 596 : 376}px;border-radius:24px;overflow:hidden;
  background:url('${painting}') ${wide ? '72% 50%' : '96% 50%'}/cover;display:grid;place-items:center}
.card{width:476px;background:#fff;border-radius:16px;box-shadow:0 0 0 1px rgb(26 20 16/.08),0 24px 48px -16px rgb(26 20 16/.35);overflow:hidden}
.card .head,.card .row,.card .foot{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:0 22px}
.card .head{height:58px;font-size:17px;border-bottom:1px solid rgb(26 20 16/.09)}
.card .head b{font-weight:500}.card .head i{font-style:normal;color:#b8b0a4;margin:0 8px}
.card .row{height:74px;border-bottom:1px solid rgb(26 20 16/.09)}
.card .row b{display:flex;align-items:center;gap:10px;font-size:19px;font-weight:500;line-height:1.2}
.card .row small{display:block;margin-top:4px;font-size:15px;color:#6e6254}
.card .row em{font-style:normal;font-size:13px;font-weight:500;color:#3a322a;border:1px solid rgb(26 20 16/.14);border-radius:999px;padding:2px 9px}
.card .row.tint{background:rgb(59 111 224/.06)}
.card .amt{font-size:19px;font-weight:500;font-variant-numeric:tabular-nums;text-align:right;white-space:nowrap}
.card .amt small{font-weight:400}
.card .amt.in{color:#1f7a4d}
.card .foot{height:70px}
.card .quiet{font-size:15px;color:#6e6254}
.card .btn{height:38px;padding:0 16px;display:inline-flex;align-items:center;border-radius:8px;background:#1a1410;color:#fff;font-size:16px;font-weight:500}
</style></head><body>
<div class="word">bokföring.ai</div>
<div class="text">
  ${spec.eyebrow ? `<p class="eyebrow">${esc(spec.eyebrow)}</p>` : ''}
  <h1>${esc(spec.title)}</h1>
  <p class="sub">${esc(spec.sub)}</p>
</div>
<div class="url">${esc(spec.url)}</div>
<div class="art">${CARDS[spec.layout] ?? ''}</div>
</body></html>`
}

// Shrink a title that would take more than three lines (or run past the address) until it fits.
function fitTitle() {
  const h1 = document.querySelector('h1')
  const text = document.querySelector('.text')
  const url = document.querySelector('.url').getBoundingClientRect()
  const word = document.querySelector('.word').getBoundingClientRect()
  let size = parseFloat(getComputedStyle(h1).fontSize)
  const tooBig = () => {
    const lh = parseFloat(getComputedStyle(h1).lineHeight)
    const r = text.firstElementChild.getBoundingClientRect()
    const last = text.lastElementChild.getBoundingClientRect()
    return h1.getBoundingClientRect().height > lh * 3 + 1 || h1.scrollWidth > h1.clientWidth || r.top < word.bottom + 24 || last.bottom > url.top - 24
  }
  while (tooBig() && size > 40) {
    size -= 2
    h1.style.fontSize = size + 'px'
  }
  return size
}

let chromium
for (const p of ['playwright-core', path.resolve(root, '../.tools/node_modules/playwright-core/index.mjs')]) {
  try {
    ;({ chromium } = await import(p))
    break
  } catch {}
}

let drawn = 0
let copied = 0
let browser
try {
  for (const { file, hash, spec } of specs) {
    const out = path.join(dist, file)
    fs.mkdirSync(path.dirname(out), { recursive: true })
    const cached = path.join(cacheDir, `${hash}.jpg`)
    if (fs.existsSync(cached)) {
      fs.copyFileSync(cached, out)
      copied++
      continue
    }
    if (!chromium) throw new Error('no playwright-core here to draw ' + file)
    browser ??= await chromium.launch()
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })
    try {
      const tmp = path.join(cacheDir, `${hash}.html`)
      fs.writeFileSync(tmp, html(spec))
      await page.goto(fileUrl(tmp), { waitUntil: 'load' })
      await page.evaluate(() => document.fonts.ready)
      await page.evaluate(fitTitle)
      await page.screenshot({ path: cached, type: 'jpeg', quality: 86 })
      fs.rmSync(tmp)
      fs.copyFileSync(cached, out)
      drawn++
    } finally {
      await page.close()
    }
  }
} finally {
  await browser?.close()
}
console.log(`og: ${specs.length} pictures (${drawn} drawn, ${copied} from the cache)`)
