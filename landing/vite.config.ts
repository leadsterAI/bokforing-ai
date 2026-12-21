import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import fs from 'node:fs'
import path from 'node:path'
import type { Plugin } from 'vite'
import type { OutputChunk } from 'rollup'
import { PAGES, NOT_FOUND, SITE_ORIGIN, type PageMeta } from './src/seo'
import { COMPANY, LAUNCH_API_HOST } from './src/brand-core'
import { postBySlug } from './src/pages/blogPosts'
import { FAQS } from './src/pages/blogFaqs'
import { switchQuestions, SWITCH_PAGES } from './src/pages/switchQuestions'
import { GUIDES } from './src/pages/lathundGuides'
import { BODIES as GUIDE_BODIES } from './src/pages/lathundBodies'
import { knowledgeBySlug } from './src/pages/instruktioner/catalog'
import { AUTHORS, entryBySlug, KINDS } from './src/pages/registry/entries'
import type { EntryBody } from './src/pages/registry/types'
import { pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'

// The app runs on whatever free port npm run local:up picked; read it so the
// landing page's Logga in and Kom igång buttons always reach it.
function appUrl(): string {
  try {
    const state = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../.local/state.json'), 'utf8'))
    return state.appUrl
  } catch {
    // No local stack here (the aisetups box): the hosted preview app with its demo company.
    return 'https://app-bsxekktc.116-203-5-206.sslip.io'
  }
}

// The pages live at aisetups.ai/bokföring.ai (percent-encoded here, as browsers send it) until
// bokforing.ai is hosted, and since 16 Dec 2026 the server serves the files (scripts, styles, fonts,
// pictures) from the same path. The old hidden path, /bf-bsxekktc/, serves the same folder for old
// links (main.tsx moves such a visit to the page address). LANDING_FILE_BASE can still put the files
// elsewhere. LANDING_BASE=/ builds it for the root of its own domain.
const base = process.env.LANDING_BASE ?? '/bokf%C3%B6ring.ai/'
const fileBase = process.env.LANDING_FILE_BASE ?? base
const preview = base !== '/'

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

// Each registry entry's questions and answers, for its FAQPage: the text files the page fetches.
const REG_DIR = path.resolve(__dirname, 'src/pages/registry/bodies')
const REG_FAQ: Record<string, EntryBody['faq']> = Object.fromEntries(
  await Promise.all(
    (fs.existsSync(REG_DIR) ? fs.readdirSync(REG_DIR) : [])
      .filter((f) => f.endsWith('.ts'))
      .map(async (f) => [f.slice(0, -3), ((await import(pathToFileURL(path.join(REG_DIR, f)).href)).default as EntryBody).faq ?? []] as const),
  ),
)

// Short page names for the breadcrumb search engines show under a result.
const CRUMBS: Record<string, string> = {
  '/priser': 'Priser',
  '/priskalkylator': 'Priskalkylator',
  '/faq': 'Frågor och svar',
  '/lathund': 'Lathundar',
  '/sakerhet': 'Säkerhet',
  '/byraer': 'Byråer',
  '/byraer/flytt': 'Flytt för byråer',
  '/hitta-byra': 'Hitta en byrå',
  '/byt/fortnox': 'Byt från Fortnox',
  '/byt/bokio': 'Byt från Bokio',
  '/byt/visma-eekonomi': 'Byt från Spiris',
  '/kopplingar': 'Kopplingar',
  '/inhouse': 'Inhouse',
  '/startups': 'Startups',
  '/konsulter': 'Konsulter',
  '/om': 'Om oss',
  '/starta-bolag': 'Starta aktiebolag',
  '/boka': 'Boka ett samtal',
  '/utvecklare': 'Utvecklare',
  '/docs/api': 'API',
  '/docs/api/reference': 'API-referens',
  '/ai-assistenter': 'AI-assistenter',
  '/community': 'Community',
  '/community/registry': 'Registry',
  '/blogg': 'Blogg',
  '/blog': 'Dev blog',
  '/bench': 'Bench',
}

/** Structured data: who runs the site, the site itself, and where the page sits. */
function jsonLd(route: string, m: PageMeta) {
  const org = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${SITE_ORIGIN}/#organization`,
    name: 'bokföring.ai',
    url: SITE_ORIGIN,
    logo: `${SITE_ORIGIN}/apple-touch-icon.png`,
    description: PAGES['/'].description,
    // The company behind it, once it is filled in (src/brand-core.ts).
    ...(COMPANY
      ? {
          legalName: COMPANY.name,
          taxID: COMPANY.orgNr,
          ...(COMPANY.vatNr ? { vatID: COMPANY.vatNr } : {}),
          address: { '@type': 'PostalAddress', streetAddress: COMPANY.street, postalCode: COMPANY.postalCode, addressLocality: COMPANY.city, addressCountry: 'SE' },
        }
      : {}),
  }
  const site = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_ORIGIN}/#website`,
    name: 'bokföring.ai',
    url: SITE_ORIGIN,
    inLanguage: 'sv-SE',
    publisher: { '@id': `${SITE_ORIGIN}/#organization` },
  }
  const blocks: object[] = [org, site]
  if (route !== '/' && route !== '/404') {
    const name = CRUMBS[route] ?? m.title.split(' · ')[0]
    // A page under other pages (a guide under Lathundar, an entry under Community and Registry) gets each
    // page above it that has a name in between (/docs/api/guider/x sits under /docs/api).
    const above: string[] = []
    for (let p = route.slice(0, route.lastIndexOf('/')); p; p = p.slice(0, p.lastIndexOf('/'))) if (CRUMBS[p]) above.unshift(p)
    const trail: [string, string][] = [['bokföring.ai', SITE_ORIGIN]]
    for (const p of above) trail.push([CRUMBS[p], SITE_ORIGIN + p])
    trail.push([name, SITE_ORIGIN + route])
    blocks.push({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: trail.map(([n, item], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item })),
    })
  }
  const faqPage = (faqs: [string, string][]) => ({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  })
  // A switch page: its "Innan du byter" questions, as theirs.
  if (SWITCH_PAGES[route]) blocks.push(faqPage(switchQuestions(SWITCH_PAGES[route])))
  // A guide: its numbered steps as a HowTo, as theirs.
  const guide = /^\/lathund\/([^/]+)$/.exec(route)
  const g = guide ? GUIDES.find((x) => x.id === guide[1]) : undefined
  if (g) {
    const steps = (GUIDE_BODIES[g.id]?.blocks ?? []).flatMap((b) => ('ol' in b ? b.ol : [])).map((t) => t.replace(/\*\*/g, ''))
    const minutes = /^(\d+) minuter$/.exec(g.time)
    if (steps.length) {
      blocks.push({
        '@context': 'https://schema.org',
        '@type': 'HowTo',
        name: g.title,
        description: g.text,
        inLanguage: 'sv-SE',
        ...(minutes ? { totalTime: `PT${minutes[1]}M` } : {}),
        step: steps.map((text, i) => ({ '@type': 'HowToStep', position: i + 1, text })),
        publisher: { '@id': `${SITE_ORIGIN}/#organization` },
      })
    }
  }
  // An article: what it is and when it was written, and its questions and answers, as theirs.
  const article = /^\/(blogg|blog)\/([^/]+)$/.exec(route)
  const post = article ? postBySlug(article[2]) : undefined
  if (post) {
    const url = SITE_ORIGIN + route
    blocks.push({
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: post.title,
      description: post.description,
      inLanguage: 'sv-SE',
      datePublished: post.date,
      dateModified: post.date,
      author: { '@type': 'Organization', name: 'bokföring.ai', url: SITE_ORIGIN },
      publisher: { '@id': `${SITE_ORIGIN}/#organization` },
      mainEntityOfPage: { '@type': 'WebPage', '@id': url },
      url,
      image: ogFor(route).url,
    })
    const faqs = FAQS[post.slug]
    if (faqs?.length) blocks.push(faqPage(faqs))
  }
  // A registry entry: what it is, who built it and that it costs nothing, and its questions, as theirs.
  const reg = /^\/community\/registry\/([^/]+)$/.exec(route)
  const entry = reg ? entryBySlug(reg[1]) : undefined
  if (entry) {
    const by = AUTHORS[entry.author]
    blocks.push({
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: entry.title,
      description: entry.desc,
      inLanguage: 'sv-SE',
      url: SITE_ORIGIN + route,
      image: ogFor(route).url,
      applicationCategory: 'DeveloperApplication',
      operatingSystem: 'Any',
      ...(entry.version ? { softwareVersion: entry.version } : {}),
      dateModified: entry.updated,
      creator: entry.author === 'bokforing' ? { '@id': `${SITE_ORIGIN}/#organization` } : { '@type': entry.author === 'alimpolat' ? 'Person' : 'Organization', name: by.name },
      publisher: { '@id': `${SITE_ORIGIN}/#organization` },
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'SEK' },
    })
    const faqs = REG_FAQ[entry.slug] ?? []
    if (faqs.length) blocks.push(faqPage(faqs.map(({ q, a }) => [q.replace(/`/g, ''), a.replace(/`/g, '')] as [string, string])))
  }
  return blocks.map((b) => `<script type="application/ld+json">${JSON.stringify(b).replace(/</g, '\\u003c')}</script>`).join('\n    ')
}

// Link previews, as theirs: one picture for most pages (the start page's: an approval card on the
// painting), and a picture of its own for /priser (the plans), each article and each knowledge
// skill (the title beside the painting). scripts/og.mjs draws them after the build from the list
// pagesPlugin writes; the address carries a hash of what the picture shows, so a changed picture
// gets a new address and link previews fetch it again.
const SITE_HOST = 'bokföring.ai'
type OgSpec = { layout: 'start' | 'priser' | 'page'; eyebrow?: string; title: string; sub: string; url: string }
const OG_DRAWER = fs.readFileSync(path.resolve(__dirname, 'scripts/og.mjs'), 'utf8')
function ogFor(route: string): { file: string; spec: OgSpec; alt: string; hash: string; url: string } {
  let file = 'og/start.jpg'
  let alt = `${SITE_HOST}: ett förslag från Claude som väntar på att godkännas`
  let spec: OgSpec = {
    layout: 'start',
    title: 'Gjord för AI. Öppen för alla.',
    sub: 'Ett ekonomisystem med öppen källkod, gjort för agenter.',
    url: SITE_HOST,
  }
  const article = /^\/(blogg|blog)\/([^/]+)$/.exec(route)
  const post = article ? postBySlug(article[2]) : undefined
  const skill = /^\/instruktioner\/([^/]+)$/.exec(route)
  const item = skill ? knowledgeBySlug(skill[1]) : undefined
  const regMatch = /^\/community\/registry\/([^/]+)$/.exec(route)
  const regEntry = regMatch ? entryBySlug(regMatch[1]) : undefined
  if (post && article) {
    file = `og/${article[1]}/${post.slug}.jpg`
    alt = post.title
    spec = { layout: 'page', eyebrow: article[1] === 'blog' ? 'Dev blog' : 'Blogg', title: post.title, sub: `${post.minutes} min läsning`, url: `${SITE_HOST}/${article[1]}` }
  } else if (item) {
    file = `og/instruktioner/${item.slug}.jpg`
    alt = `${item.title}: kunskap till din AI från ${SITE_HOST}`
    spec = { layout: 'page', eyebrow: 'Kunskap till din AI', title: item.title, sub: `Från ${SITE_HOST}`, url: `${SITE_HOST}/instruktioner` }
  } else if (regEntry) {
    file = `og/registry/${regEntry.slug}.jpg`
    alt = `${regEntry.title}: ${KINDS[regEntry.kind].one.toLowerCase()} i registret på ${SITE_HOST}`
    spec = { layout: 'page', eyebrow: `Registry · ${KINDS[regEntry.kind].one}`, title: regEntry.title, sub: `Byggt av ${AUTHORS[regEntry.author].name}`, url: `${SITE_HOST}/community/registry` }
  } else if (route === '/priser') {
    file = 'og/priser.jpg'
    alt = `${SITE_HOST}: planerna Open, Auto och Bolag, och priset per klient för byråer`
    spec = { layout: 'priser', eyebrow: 'Priser', title: 'Enkla priser.', sub: 'För bolag och för byråer.', url: `${SITE_HOST}/priser` }
  }
  const hash = createHash('sha1').update(JSON.stringify(spec)).update(OG_DRAWER).digest('hex').slice(0, 12)
  // The domain does not answer yet, so the preview's pictures come from where its files are served
  // (fileBase).
  return { file, spec, alt, hash, url: `${preview ? FILE_ORIGIN : SITE_ORIGIN}/${file}?v=${hash.slice(0, 8)}` }
}

/** Head tags for one page: title, description, canonical address and link preview. */
function headFor(route: string, m: PageMeta) {
  const url = SITE_ORIGIN + (route === '/' ? '/' : route)
  const og = ogFor(route)
  return [
    `<title>${esc(m.title)}</title>`,
    `<meta name="description" content="${esc(m.description)}" />`,
    preview ? `<meta name="robots" content="noindex, nofollow" />` : '',
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="bokföring.ai" />`,
    `<meta property="og:locale" content="sv_SE" />`,
    `<meta property="og:title" content="${esc(m.title)}" />`,
    `<meta property="og:description" content="${esc(m.description)}" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:image" content="${og.url}" />`,
    `<meta property="og:image:type" content="image/jpeg" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${esc(og.alt)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    jsonLd(route, m),
  ].filter(Boolean).join('\n    ')
}

// Where the pages can be read today: the preview's address until the domain is live.
const READ_ORIGIN = preview ? (process.env.LANDING_ORIGIN ?? 'https://aisetups.ai') + base.replace(/\/$/, '') : SITE_ORIGIN
// Where the files (llms-full.txt) are served from, which can differ from the pages' path (see fileBase).
const FILE_ORIGIN = preview ? (process.env.LANDING_ORIGIN ?? 'https://aisetups.ai') + fileBase.replace(/\/$/, '') : SITE_ORIGIN

/** llms.txt: the site's pages for an agent, grouped, each with its description (llmstxt.org). */
function llmsTxt() {
  const groups: [string, (r: string) => boolean][] = [
    ['API-dokumentation', (r) => r.startsWith('/docs/')],
    ['Lathundar', (r) => r.startsWith('/lathund')],
    ['Blogg', (r) => r.startsWith('/blogg') || r === '/blog'],
    ['Registry', (r) => r.startsWith('/community/registry')],
    ['Sidor', () => true],
  ]
  const seen = new Set<string>()
  const parts = [`# ${PAGES['/'].title.split(' · ').pop()}`, '', `> ${PAGES['/'].description}`, '']
  parts.push(`Hela API-dokumentationen som text: ${FILE_ORIGIN}/llms-full.txt`, '')
  for (const [name, test] of groups) {
    const rows = Object.entries(PAGES).filter(([r]) => !seen.has(r) && r !== '/' && test(r))
    if (!rows.length) continue
    parts.push(`## ${name}`, '')
    for (const [r, m] of rows) {
      seen.add(r)
      parts.push(`- [${m.title.split(' · ')[0]}](${READ_ORIGIN}${r}): ${m.description}`)
    }
    parts.push('')
  }
  return parts.join('\n')
}

/**
 * After the build, every page gets its own index.html with its own head tags,
 * so search engines and link previews see the right title without running the
 * app. The production build also writes robots.txt, sitemap.xml and 404.html.
 */
function pagesPlugin(): Plugin {
  let outDir = 'dist'
  // Each page's own script file and the files it needs that the main script does not bring, by the
  // page's module (from App.tsx's lazyPage imports). A page's HTML asks for them at once, so they
  // arrive alongside the main script instead of after it has run.
  const pageFiles = new Map<string, { js: string[]; css: string[] }>()
  const routeModules: [RegExp, string][] = []
  {
    const app = fs.readFileSync(path.resolve(__dirname, 'src/App.tsx'), 'utf8')
    const modOf = new Map([...app.matchAll(/const (\w+) = lazyPage\(\(\) => import\('(\.\/[^']+)'\)/g)].map((m) => [m[1], path.resolve(__dirname, 'src', m[2])]))
    // The route table (ROUTES in App.tsx): one ['/path', Page] pair per address.
    const table = /const ROUTES\b[^=]*=\s*\[([\s\S]*?)\n\]/.exec(app)?.[1] ?? ''
    for (const [, pattern, name] of table.matchAll(/\[\s*'([^']+)',\s*(\w+)\s*\]/g)) {
      const mod = modOf.get(name)
      if (mod && !pattern.includes('*')) routeModules.push([new RegExp('^' + pattern.replace(/:\w+/g, '[^/]+') + '$'), mod])
    }
    // Every page but the start page has a file of its own; a build that finds none has lost the table.
    if (routeModules.length < 20) throw new Error(`vite.config.ts: found only ${routeModules.length} pages in App.tsx's ROUTES`)
  }
  const preloadsFor = (route: string) => {
    const mod = routeModules.find(([re]) => re.test(route))?.[1]
    const files = mod ? pageFiles.get(mod) : undefined
    if (!files) return ''
    // An article also needs its own text, which its page loads by name.
    const article = /^\/(?:blogg|blog)\/([^/]+)$/.exec(route)
    // So does a registry entry, and an API guide written out in full.
    const entry = /^\/community\/registry\/([^/]+)$/.exec(route)
    const guide = /^\/docs\/api\/guider\/([^/]+)$/.exec(route)
    // And an API resource's page its endpoints in full (pages/refData.ts).
    const ref = /^\/docs\/api\/reference\/([^/]+)$/.exec(route)
    const text = article
      ? pageFiles.get(path.resolve(__dirname, 'src/pages/articles', article[1]))
      : entry
        ? pageFiles.get(path.resolve(__dirname, 'src/pages/registry/bodies', entry[1]))
        : guide
          ? pageFiles.get(path.resolve(__dirname, 'src/pages/guides', guide[1]))
          : ref
            ? pageFiles.get(path.resolve(__dirname, 'src/pages/reference', ref[1] + '.json'))
            : undefined
    const js = [...new Set([...files.js, ...(text?.js ?? [])])]
    const css = [...new Set([...files.css, ...(text?.css ?? [])])]
    // Pages that set text in the mono face in their first screen (code, the registry's tags, reading
    // times; monofirst.mjs finds them) fetch it with the page, as theirs do on every page, so that text
    // does not change face a moment after the page is drawn.
    const MONO_FIRST = /^\/(docs(\/|$)|utvecklare$|community(\/|$)|blog$|lathund$|om$)/
    const mono = MONO_FIRST.test(route) ? [`<link rel="preload" href="${fileBase}fonts/geist-mono-latin.woff2" as="font" type="font/woff2" crossorigin />`] : []
    return [
      ...js.map((f) => `<link rel="modulepreload" crossorigin href="${fileBase}${f}" />`),
      ...css.map((f) => `<link rel="preload" as="style" crossorigin href="${fileBase}${f}" />`),
      ...mono,
    ].join('\n    ')
  }
  return {
    name: 'bokforing-pages',
    apply: 'build',
    configResolved(c) {
      outDir = path.resolve(c.root, c.build.outDir)
    },
    // After the files are written: Vite has by then dropped the script files that only carried CSS,
    // and moved their CSS to the files that imported them.
    writeBundle(_o, bundle) {
      const chunks = Object.values(bundle).filter((c): c is OutputChunk => c.type === 'chunk')
      const byFile = new Map(chunks.map((c) => [c.fileName, c]))
      const deps = (file: string, seen: Set<string>) => {
        if (seen.has(file)) return seen
        seen.add(file)
        for (const f of byFile.get(file)?.imports ?? []) deps(f, seen)
        return seen
      }
      const entry = chunks.find((c) => c.isEntry)
      const loaded = entry ? deps(entry.fileName, new Set()) : new Set<string>()
      for (const c of chunks) {
        if (!c.isDynamicEntry) continue
        const js = [...deps(c.fileName, new Set())].filter((f) => !loaded.has(f) && byFile.has(f))
        const css = [...new Set(js.flatMap((f) => [...(byFile.get(f)?.viteMetadata?.importedCss ?? [])]))]
        // By every module in the file: a file that more than one import() leads to (the demo's) has
        // no single facade module.
        for (const id of c.facadeModuleId ? [c.facadeModuleId] : c.moduleIds) pageFiles.set(id.replace(/\.tsx?$/, ''), { js, css })
      }
    },
    closeBundle() {
      const shell = fs.readFileSync(path.join(outDir, 'index.html'), 'utf8')
      // The app's sign-up and sign-in pages, fetched by the browser while a visitor's pointer rests on
      // a Kom igång or Logga in link (Chrome's speculation rules; others ignore the tag). Chrome fetches
      // another site's page ahead only for a visitor with no cookies there, a new one, so a returning
      // visitor's session is never touched. Saves the app's first answer on the way in.
      const app = (process.env.VITE_APP_URL ?? appUrl()).replace(/\/$/, '')
      const speculation = `<script type="speculationrules">${JSON.stringify({
        prefetch: [{ source: 'list', urls: [`${app}/register`, `${app}/login`], eagerness: 'moderate' }],
      })}</script>`
      const withHead = (route: string, m: PageMeta) =>
        shell.replace(/<title>[^<]*<\/title>/, () => [headFor(route, m), preloadsFor(route), speculation].filter(Boolean).join('\n    '))
      for (const [route, m] of Object.entries(PAGES)) {
        const file = route === '/' ? path.join(outDir, 'index.html') : path.join(outDir, route.slice(1), 'index.html')
        fs.mkdirSync(path.dirname(file), { recursive: true })
        fs.writeFileSync(file, withHead(route, m))
      }
      // The 404 page names no address of its own and is never indexed, also on the real domain.
      const notFound = withHead('/404', NOT_FOUND).replace('<link rel="canonical" href="' + SITE_ORIGIN + '/404" />', '')
      fs.writeFileSync(
        path.join(outDir, '404.html'),
        notFound.includes('name="robots"') ? notFound : notFound.replace('</title>', '</title>\n    <meta name="robots" content="noindex" />'),
      )
      // The old demo's addresses (/app and everything under it) get a page of their own, so a server
      // that answers each address with its own file says 200 there and the page sends the browser on
      // to the app's sign-in (AppRedirect in App.tsx). Never indexed.
      fs.mkdirSync(path.join(outDir, 'app'), { recursive: true })
      fs.writeFileSync(
        path.join(outDir, 'app', 'index.html'),
        shell.replace(/<title>[^<]*<\/title>/, () => `<title>${esc('bokföring.ai')}</title>\n    <meta name="robots" content="noindex, nofollow" />\n    ${preloadsFor('/app')}`),
      )
      fs.writeFileSync(path.join(outDir, 'llms.txt'), llmsTxt())
      // The link previews for scripts/og.mjs to draw: one entry per picture.
      const pictures = new Map<string, { file: string; hash: string; spec: OgSpec }>()
      for (const route of [...Object.keys(PAGES), '/404']) {
        const { file, hash, spec } = ogFor(route)
        pictures.set(file, { file, hash, spec })
      }
      fs.mkdirSync(path.resolve(__dirname, 'node_modules'), { recursive: true })
      fs.writeFileSync(path.resolve(__dirname, 'node_modules/.og-specs.json'), JSON.stringify([...pictures.values()], null, 1))
      if (!preview) {
        fs.writeFileSync(path.join(outDir, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`)
        const urls = Object.keys(PAGES).map((r) => `  <url><loc>${SITE_ORIGIN}${r === '/' ? '/' : r}</loc></url>`).join('\n')
        fs.writeFileSync(path.join(outDir, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`)
      }
    },
  }
}

export default defineConfig(({ command }) => ({
  // The dev server serves everything under one path.
  base: command === 'serve' ? base : fileBase,
  plugins: [react(), tailwindcss(), pagesPlugin()],
  define: {
    'import.meta.env.VITE_APP_URL': JSON.stringify(process.env.VITE_APP_URL ?? appUrl()),
    'import.meta.env.VITE_PAGE_BASE': JSON.stringify(base),
    'import.meta.env.VITE_API_LIVE': JSON.stringify(process.env.VITE_API_LIVE ?? ''),
    // The API and MCP address the pages show (src/brand-core.ts): the app's own until bokföring.ai answers.
    __BF_API_HOST__: JSON.stringify(
      process.env.VITE_API_LIVE === '1' ? LAUNCH_API_HOST : (process.env.VITE_APP_URL ?? appUrl()).replace(/\/$/, ''),
    ),
    'import.meta.env.VITE_BOOKING_URL': JSON.stringify(process.env.VITE_BOOKING_URL ?? ''),
    'import.meta.env.VITE_LEAD_URL': JSON.stringify(process.env.VITE_LEAD_URL ?? ''),
  },
}))
