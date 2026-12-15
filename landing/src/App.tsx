import { Suspense, useEffect, useLayoutEffect, useRef, useState, type ComponentType } from 'react'
import { Route, Switch, useLocation } from 'wouter'
import { BRAND, appLink, COMPANY } from './brand'
import { SITE_ORIGIN, SOURCE_REPO } from './brand-core'
import { GitHubMark, Link, StartButton } from './ui'
import { loadRef, refLoaded } from './pages/refData'
import { lazyPage, preloadPages } from './lazyPage'
import { keepsPlace, placeDone, rememberPlace, restorePlace } from './keepPlace'
import { useKept } from './keepState'
import { PageTrouble } from './PageTrouble'

// Every page loads as its own file, the start page too, so a visit to any page fetches only that
// page's code beside the main script (its HTML asks for both at once). They are all fetched in the
// background right after the first paint, the start page first, so moving between pages never waits.
const Home = lazyPage(() => import('./Home'))
const Priser = lazyPage(() => import('./pages/Priser'))
const Priskalkylator = lazyPage(() => import('./pages/Priskalkylator'))
const Faq = lazyPage(() => import('./pages/Faq'))
const Lathund = lazyPage(() => import('./pages/Lathund'))
const LathundGuide = lazyPage(() => import('./pages/LathundGuide'))
const Instruktioner = lazyPage(() => import('./pages/Instruktioner'))
const InstruktionerSkill = lazyPage(() => import('./pages/InstruktionerSkill'))
const Sakerhet = lazyPage(() => import('./pages/Sakerhet'))
const Byraer = lazyPage(() => import('./pages/Byraer'))
const ByraerFlytt = lazyPage(() => import('./pages/ByraerFlytt'))
const HittaByra = lazyPage(() => import('./pages/HittaByra'))
const BytFortnox = lazyPage(() => import('./pages/BytFortnox'))
const BytBokio = lazyPage(() => import('./pages/BytFortnox').then((m) => ({ default: m.BytBokio })))
const BytSpiris = lazyPage(() => import('./pages/BytFortnox').then((m) => ({ default: m.BytSpiris })))
const Kopplingar = lazyPage(() => import('./pages/Kopplingar'))
const Inhouse = lazyPage(() => import('./pages/Inhouse'))
const Startups = lazyPage(() => import('./pages/Startups'))
const Konsulter = lazyPage(() => import('./pages/Konsulter'))
const Om = lazyPage(() => import('./pages/Om'))
const StartaBolag = lazyPage(() => import('./pages/StartaBolag'))
const Boka = lazyPage(() => import('./pages/Boka'))
const Utvecklare = lazyPage(() => import('./pages/Utvecklare'))
const DocsApi = lazyPage(() => import('./pages/DocsApi'), { background: false })
const DocsConnectClaude = lazyPage(() => import('./pages/DocsConnectClaude'), { background: false })
const DocsErrors = lazyPage(() => import('./pages/DocsErrors'), { background: false })
const DocsWebhooks = lazyPage(() => import('./pages/DocsWebhooks'), { background: false })
const DocsVersioning = lazyPage(() => import('./pages/DocsVersioning'), { background: false })
const DocsChangelog = lazyPage(() => import('./pages/DocsChangelog'), { background: false })
const DocsReference = lazyPage(() => import('./pages/DocsApi').then((m) => ({ default: m.DocsReference })), { background: false })
const DocsResource = lazyPage(() => import('./pages/DocsApi').then((m) => ({ default: m.DocsResource })), { background: false })
const DocsGuide = lazyPage(() => import('./pages/DocsApi').then((m) => ({ default: m.DocsGuide })), { background: false })
const AiAssistenter = lazyPage(() => import('./pages/AiAssistenter'))
const Community = lazyPage(() => import('./pages/Community'))
const Registry = lazyPage(() => import('./pages/Registry'))
const RegistryItem = lazyPage(() => import('./pages/RegistryItem'))
const RegistryAuthor = lazyPage(() => import('./pages/RegistryAuthor'))
const Blogg = lazyPage(() => import('./pages/Blogg'))
const BlogPost = lazyPage(() => import('./pages/BlogPost'))
const DevBlog = lazyPage(() => import('./pages/DevBlog'))
const Bench = lazyPage(() => import('./pages/Bench'))
const Integritetspolicy = lazyPage(() => import('./pages/Legal').then((m) => ({ default: m.Integritetspolicy })))
const Villkor = lazyPage(() => import('./pages/Legal').then((m) => ({ default: m.Villkor })))
const Dpa = lazyPage(() => import('./pages/Legal').then((m) => ({ default: m.Dpa })))
// The stand-in for the app (signed in to a demo company), with its own shell and no site header.
// Its pages beside Hem are files of their own: the demo's file says which a demo address needs (loadAt,
// readyAt), so a first paint and a move wait for those too.
let portalFile: typeof import('./portal/Portal') | null = null
const Portal = lazyPage(() => import('./portal/Portal').then((m) => ((portalFile = m), m)), { background: false })
/** The demo's own address of a site address under /app ('/app/invoices' is '/invoices'). */
const demoPath = (path: string) => path.slice('/app'.length) || '/'

function Wordmark({ className = '' }: { className?: string }) {
  return (
    <Link href="/" aria-label={BRAND.name} className={`tap wordmark inline-flex items-baseline text-[22px] leading-none ${className}`}>
      {BRAND.name}
    </Link>
  )
}

type L = [string, string]
// The five pages in the top bar (and in the phone menu).
const NAV: L[] = [
  ['Priser', '/priser'],
  ['Om oss', '/om'],
  ['Byråer', '/byraer'],
  ['Utvecklare', '/utvecklare'],
  ['Community', '/community'],
]
const FOOTER: { title: string; links: L[] }[] = [
  {
    title: 'Produkt',
    links: [
      ['Inhouse', '/inhouse'],
      ['För startups', '/startups'],
      ['För konsulter', '/konsulter'],
      ['Frågor och svar', '/faq'],
      ['Lathundar', '/lathund'],
      ['Migrera', '/#byt'],
      ['Priser & funktionalitet', '/priser'],
      ['Priskalkylator', '/priskalkylator'],
      ['Kopplingar och partner', '/kopplingar'],
    ],
  },
  {
    title: 'Byråer',
    links: [
      ['White-label', '/byraer'],
      ['Priser per klient', '/priser#byraer'],
      ['Migrering', '/byraer/flytt'],
      ['Hitta en byrå', '/hitta-byra'],
    ],
  },
  {
    title: 'Utvecklare',
    links: [
      ['API-docs', '/docs/api'],
      ['MCP-server', '/utvecklare#mcp'],
      ['Koppla Claude', '/docs/api/connect-claude'],
      ['AI-assistenter', '/ai-assistenter'],
      ['Webhooks', '/docs/api/webhooks'],
      ['Felkoder', '/docs/api/errors'],
      ['GitHub', SOURCE_REPO],
    ],
  },
  {
    title: 'Resurser',
    links: [
      ['Registry', '/community/registry'],
      ['Bench', '/bench'],
      ['Blogg', '/blogg'],
      ['Dev blog', '/blog'],
      ['Community', '/community'],
      ['Om oss', '/om'],
      ['Säkerhet', '/sakerhet'],
      ['Kontakt', '/faq'],
    ],
  },
  {
    title: 'Juridiskt',
    links: [
      ['Integritetspolicy', appLink('/privacy')],
      ['Villkor', appLink('/terms')],
      ['DPA', appLink('/dpa')],
    ],
  },
]

function NavLink({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  return href.startsWith('/') ? (
    <Link href={href} className={className}>{children}</Link>
  ) : (
    <a href={href} className={className}>{children}</a>
  )
}

function ArrowRight() {
  return (
    <svg className="pil pil-hoger" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  )
}

function Header() {
  // The phone menu, kept like a tab (keepState.ts): open before a reload, open after it.
  const [open, setOpen] = useKept('meny', false)
  const [scrolled, setScrolled] = useState(false)
  // Dark while the bar sits over a dark section (data-section-theme="dark"), as theirs: the section
  // under the middle of the bar decides, once per frame while scrolling.
  const [dark, setDark] = useState(false)
  const bar = useRef<HTMLElement>(null)
  const [loc] = useLocation()
  // Another page closes it.
  const menuAt = useRef(loc)
  useEffect(() => {
    if (menuAt.current === loc) return
    menuAt.current = loc
    setOpen(false)
  }, [loc, setOpen])
  useEffect(() => {
    let frame = 0
    const look = () => {
      frame = 0
      setScrolled(window.scrollY > 4)
      const h = bar.current
      if (!h) return
      const under = document.elementsFromPoint(window.innerWidth / 2, h.offsetHeight / 2).find((el) => !h.contains(el))
      setDark(under?.closest('[data-section-theme]')?.getAttribute('data-section-theme') === 'dark')
    }
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(look) }
    look()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])
  // A new page can start under a dark section too.
  useEffect(() => {
    const t = setTimeout(() => window.dispatchEvent(new Event('resize')), 60)
    return () => clearTimeout(t)
  }, [loc])
  const tone = dark ? 'text-paper/85 hover:text-paper' : 'text-ink/85 hover:text-ink'
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])
  return (
    <header
      ref={bar}
      data-scrolled={scrolled}
      data-nav-theme={dark ? 'dark' : 'light'}
      className={`site-header sticky top-0 z-40 w-full backdrop-blur-[20px] backdrop-saturate-[1.8] transition-colors duration-300 ${dark ? 'bg-[rgb(26_20_16/0.76)]' : 'bg-[rgb(246_245_243/0.78)]'}`}
    >
      <div className="site-container relative flex h-[68px] items-center justify-between">
        <Wordmark className={`relative z-10 shrink-0 ${dark ? 'text-paper' : 'text-ink'}`} />
        <nav aria-label="Primär" className="absolute left-1/2 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 items-center gap-8 lg:flex">
          {NAV.map(([label, href]) => (
            <Link
              key={href}
              href={href}
              aria-current={loc === href || loc.startsWith(href + '/') ? 'page' : undefined}
              className={`text-[15px] font-medium transition-colors ${loc === href || loc.startsWith(href + '/') ? `${dark ? 'text-paper' : 'text-ink'} underline decoration-[#2563eb] decoration-[1.5px] underline-offset-[7px]` : tone}`}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="relative z-10 flex items-center gap-3">
          {/* As theirs: GitHub's mark before Kom igång, from sm up, to our public source. */}
          <a
            href={SOURCE_REPO}
            aria-label="GitHub"
            className={`tap hidden h-8 items-center rounded-md px-2 text-[13px] transition-colors sm:inline-flex ${
              dark ? 'text-paper/85 hover:bg-white/[0.08] hover:text-paper' : 'text-ink/85 hover:bg-bg-soft hover:text-ink'
            }`}
          >
            <GitHubMark />
          </a>
          <span className="hidden sm:inline-flex"><StartButton onPanel={dark} /></span>
          <a
            href={appLink('/login')}
            className={`press ring-ui inline-flex h-8 items-center justify-center rounded-md px-3 text-[13px] font-medium tracking-[-0.003em] transition pointer-coarse:min-h-10 ${
              dark
                ? 'bg-white/[0.08] text-paper hover:bg-white/[0.14]'
                : 'bg-white text-[#17140f] shadow-[0_0_0_0.5px_rgb(28_24_18/0.08),0_1px_1px_-1px_rgb(28_24_18/0.1),0_1px_2px_0_rgb(28_24_18/0.05)] hover:shadow-[0_0_0_0.5px_rgb(28_24_18/0.12),0_1px_1px_-1px_rgb(28_24_18/0.12),0_1px_3px_0_rgb(28_24_18/0.07)]'
            }`}
          >
            Logga in
          </a>
          <button
            type="button"
            aria-label={open ? 'Stäng meny' : 'Öppna meny'}
            aria-expanded={open}
            aria-controls="mobile-nav"
            onClick={() => setOpen((v) => !v)}
            className={`tap press inline-flex h-9 w-9 items-center justify-center rounded-md transition-colors lg:hidden ${dark ? 'text-paper/85 hover:bg-white/[0.06] hover:text-paper' : 'text-ink/85 hover:bg-bg-soft hover:text-ink'}`}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden>
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>
      {/* Phone and tablet menu: dims the page and drops a short list under the bar */}
      <div
        aria-hidden
        onClick={() => setOpen(false)}
        className={`absolute inset-x-0 top-full h-[100dvh] bg-ink/25 transition-opacity duration-200 ease-out lg:hidden ${open ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
      />
      <div
        id="mobile-nav"
        className={`absolute inset-x-0 top-full border-b border-line bg-paper transition-[opacity,translate] duration-200 ease-out motion-reduce:translate-y-0 lg:hidden ${open ? 'translate-y-0 opacity-100' : 'pointer-events-none -translate-y-2 opacity-0'}`}
      >
        <nav aria-label="Primär, mobil" className="site-container max-h-[calc(100dvh-68px)] overflow-y-auto py-4">
          <ul className="flex flex-col divide-y divide-line">
            {NAV.map(([label, href]) => {
              // As theirs: the page you are on ends in a blue dot, the others in a chevron.
              const here = loc === href || loc.startsWith(href + '/')
              return (
                <li key={href}>
                  <Link href={href} tabIndex={open ? 0 : -1} aria-current={here ? 'page' : undefined} className="flex items-center justify-between py-4 text-[17px] font-medium text-ink transition-colors duration-150 hover:text-ink/70">
                    <span>{label}</span>
                    {here ? (
                      <span aria-hidden className="text-accent">●</span>
                    ) : (
                      <span aria-hidden className="text-muted">
                        <svg viewBox="0 0 24 24" className="pil pil-hoger"><path d="M9 5.5 15.5 12 9 18.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                      </span>
                    )}
                  </Link>
                </li>
              )
            })}
          </ul>
          <div className="border-t border-line pb-2 pt-5 sm:hidden">
            {/* Plain, as theirs in the menu: no mark and no key hint. */}
            <StartButton label="Kom igång gratis" big kbd={false} />
          </div>
        </nav>
      </div>
    </header>
  )
}

function Footer() {
  return (
    <footer data-section-theme="dark" className="relative overflow-hidden bg-ink text-paper">
      <div className="site-container pb-8 pt-12">
        <div className="grid grid-cols-1 gap-x-10 gap-y-12 border-t border-panel-rule pt-14 lg:grid-cols-[1.6fr_1fr_1fr_1fr_1fr_1fr]">
          <div>
            <Wordmark className="text-paper" />
            <p className="mt-6 max-w-[34ch] text-[14.5px] leading-[1.6] text-panel-muted">Ekonomisystemet för bolag som jobbar med AI.</p>
            {/* As theirs, the source under the line (their LinkedIn and Instagram are theirs alone). */}
            <div className="mt-6 flex items-center gap-2">
              <a
                href={SOURCE_REPO}
                aria-label="GitHub"
                target="_blank"
                rel="noopener noreferrer"
                className="tap inline-flex h-9 w-9 items-center justify-center rounded-md border border-panel-rule text-panel-muted transition-colors hover:border-paper hover:text-paper"
              >
                <GitHubMark size={14} />
              </a>
            </div>
            <p className="mt-10 text-[13px] font-medium text-panel-muted">Kontakt</p>
            <address className="mt-5 text-[13.5px] not-italic leading-[1.7] text-paper/85">
              {/* Who runs the site, as the law asks and as theirs: only once COMPANY is filled in (brand-core.ts). */}
              {COMPANY && (
                <>
                  <span className="block">{COMPANY.name}</span>
                  <span className="block">Org.nr {COMPANY.orgNr}</span>
                  {COMPANY.vatNr && <span className="block">Momsreg.nr {COMPANY.vatNr}</span>}
                  <span className="block">{COMPANY.street}</span>
                  <span className="block">{COMPANY.postalCode} {COMPANY.city}</span>
                  <span className="block">Styrelsens säte: {COMPANY.seat}</span>
                </>
              )}
              <a href={`mailto:${BRAND.emailHref}`} className="tap block transition-colors hover:text-paper">{BRAND.email}</a>
            </address>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-5 lg:contents">
            {FOOTER.map((g) => (
              <div key={g.title}>
                <p className="text-[13px] font-medium text-panel-muted">{g.title}</p>
                <ul className="mt-5 space-y-3 text-[13.5px] pointer-coarse:space-y-5">
                  {g.links.map(([label, href]) => (
                    <li key={label + href}>
                      <NavLink href={href} className="tap text-paper/85 transition-colors hover:text-paper">{label}</NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <div aria-hidden className="wordmark mt-16 select-none whitespace-nowrap leading-[0.84] tracking-[-0.025em] text-paper" style={{ fontSize: 'clamp(3rem, 14.2vw, 11.6rem)' }}>
          {BRAND.name}
        </div>
        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-panel-rule pt-6 text-[12.5px] text-panel-muted">
          <span>© 2026 {BRAND.displayName}</span>
          <span className="flex items-center gap-4">
            <Link href="/boka?fran=sidfot" className="tap text-paper transition-colors hover:text-panel-muted">Boka ett samtal</Link>
          </span>
        </div>
        {/* The painted sky on the start page and a few others */}
        <p className="mt-4 text-[12px] text-panel-muted/70">
          Målningen{' '}
          <a href="https://commons.wikimedia.org/wiki/File:Prins_Eugen_-_The_Cloud_-_Gothenburg_Museum_of_Art_-_GKM_0360.tif" className="transition-colors hover:text-panel-muted">Molnet</a>{' '}
          av Prins Eugen, 1895. Foto: Göteborgs konstmuseum,{' '}
          <a href="https://creativecommons.org/licenses/by/4.0/deed.sv" className="transition-colors hover:text-panel-muted">CC BY 4.0</a>.
        </p>
      </div>
    </footer>
  )
}

/** A link to another page opens it at the top; a link with #part opens it at that part. */
function scrollToHash(smooth: boolean) {
  const id = decodeURIComponent(window.location.hash.slice(1))
  const el = id ? document.getElementById(id) : null
  if (el) el.scrollIntoView({ behavior: smooth ? 'smooth' : 'instant', block: 'start' })
  else window.scrollTo({ top: 0, behavior: 'instant' })
}
function useScrollOnNavigate() {
  useEffect(() => {
    let last = window.location.pathname
    let lastAddress = window.location.pathname + window.location.search
    const onPush = () => {
      // The page being left keeps its place, for a later reload or Back that loads the site anew.
      rememberPlace(lastAddress)
      const address = window.location.pathname + window.location.search
      const newPage = address !== lastAddress
      lastAddress = address
      placeDone(newPage)
      const samePage = window.location.pathname === last
      last = window.location.pathname
      // Wait for the new page to render before looking for the part.
      requestAnimationFrame(() => requestAnimationFrame(() => scrollToHash(samePage)))
    }
    window.addEventListener('pushState', onPush)
    // A #part in the address of a new visit; a reload opens where the visitor was instead.
    if (window.location.hash && !keepsPlace()) setTimeout(() => scrollToHash(false), 60)
    return () => window.removeEventListener('pushState', onPush)
  }, [])
}

/** Keeps the tab title, description, canonical address and link preview in step with the page. */
// Every page's title and description (seo.ts, which also names every article, guide and registry
// entry) is a file of its own, fetched beside the first page: a page's own HTML has its head right
// already, so only a move inside the site needs it.
let seoFile: Promise<typeof import('./seo')> | null = null
const loadSeo = () =>
  (seoFile ??= import('./seo').catch((err) => {
    seoFile = null // try again on the next move
    throw err
  }))

function useHead(loc: string) {
  useEffect(() => {
    // The app stand-in sets its own title and is never indexed.
    if (isAppPath(loc)) return
    let live = true
    loadSeo()
      .then(({ metaFor }) => live && setHead(loc, metaFor(loc)))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [loc])
}

function setHead(loc: string, m: { title: string; description: string }) {
  document.title = m.title
  const set = (sel: string, attr: string, value: string, make: () => HTMLElement) => {
    let el = document.head.querySelector(sel) as HTMLElement | null
    if (!el) {
      el = make()
      document.head.appendChild(el)
    }
    el.setAttribute(attr, value)
  }
  const meta = (key: string, prop = false) => () => {
    const el = document.createElement('meta')
    el.setAttribute(prop ? 'property' : 'name', key)
    return el
  }
  const url = SITE_ORIGIN + (loc === '/' ? '/' : loc)
  set('meta[name="description"]', 'content', m.description, meta('description'))
  set('meta[property="og:title"]', 'content', m.title, meta('og:title', true))
  set('meta[property="og:description"]', 'content', m.description, meta('og:description', true))
  set('meta[property="og:url"]', 'content', url, meta('og:url', true))
  set('link[rel="canonical"]', 'href', url, () => {
    const el = document.createElement('link')
    el.setAttribute('rel', 'canonical')
    return el
  })
}

/** The app stand-in's addresses: /app and everything under it. */
export const isAppPath = (loc: string) => loc === '/app' || loc.startsWith('/app/')

/** Shown for any address that is not a page. */
function NotFound() {
  const links: L[] = [
    ['Startsidan', '/'],
    ['Priser', '/priser'],
    ['Frågor och svar', '/faq'],
    ['API-dokumentationen', '/docs/api'],
  ]
  return (
    <main className="site-container pb-32 pt-24 md:pt-32">
      <p className="text-[14px] text-muted">404</p>
      <h1 className="h-display-xxl mt-4 max-w-[16ch] text-ink">Sidan finns inte.</h1>
      <p className="mt-6 max-w-[46ch] text-[18px] leading-[1.55] text-muted">
        Adressen kan vara fel, eller så har sidan flyttat. Här är några ställen att börja på.
      </p>
      <ul className="mt-10 max-w-[560px] border-t border-line">
        {links.map(([label, href]) => (
          <li key={href} className="border-b border-line">
            <Link href={href} className="flex items-center justify-between py-4 text-[17px] font-medium text-ink transition-colors duration-150 hover:text-ink/70">
              <span>{label}</span>
              <span className="text-muted"><ArrowRight /></span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  )
}

/**
 * A plain <a> to a page of this site (the app stand-in's links, links inside article texts) moves
 * inside the app like a wouter Link, instead of loading the whole site again.
 */
function useInPageAnchors() {
  const [, navigate] = useLocation()
  useEffect(() => {
    const base = (import.meta.env.VITE_PAGE_BASE as string).replace(/\/$/, '')
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return
      const url = new URL(a.href, location.href)
      if (url.origin !== location.origin || !(url.pathname === base || url.pathname.startsWith(base + '/'))) return
      const rest = url.pathname.slice(base.length) || '/'
      // A file the site serves (llms.txt, the OpenAPI spec) opens as a file.
      if (/\.[a-z0-9]+$/i.test(rest)) return
      e.preventDefault()
      navigate(rest + url.search + url.hash)
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [navigate])
}

/** Every address and its page, in the order the Switch tries them. */
const ROUTES: [string, ComponentType][] = [
  ['/', Home],
  ['/priser', Priser],
  ['/priskalkylator', Priskalkylator],
  ['/faq', Faq],
  ['/lathund', Lathund],
  ['/lathund/:id', LathundGuide],
  ['/instruktioner', Instruktioner],
  ['/instruktioner/:slug', InstruktionerSkill],
  ['/sakerhet', Sakerhet],
  ['/byraer', Byraer],
  ['/byraer/flytt', ByraerFlytt],
  ['/hitta-byra', HittaByra],
  ['/byt/fortnox', BytFortnox],
  ['/byt/bokio', BytBokio],
  ['/byt/visma-eekonomi', BytSpiris],
  ['/kopplingar', Kopplingar],
  ['/inhouse', Inhouse],
  ['/startups', Startups],
  ['/konsulter', Konsulter],
  ['/om', Om],
  ['/starta-bolag', StartaBolag],
  ['/boka', Boka],
  ['/utvecklare', Utvecklare],
  ['/docs/api', DocsApi],
  ['/docs/api/connect-claude', DocsConnectClaude],
  ['/docs/api/errors', DocsErrors],
  ['/docs/api/webhooks', DocsWebhooks],
  ['/docs/api/versionering', DocsVersioning],
  ['/docs/api/changelog', DocsChangelog],
  ['/docs/api/reference', DocsReference],
  ['/docs/api/reference/:slug', DocsResource],
  ['/docs/api/guider/:slug', DocsGuide],
  ['/ai-assistenter', AiAssistenter],
  ['/community', Community],
  ['/community/registry', Registry],
  ['/community/registry/byggt-av/:id', RegistryAuthor],
  ['/community/registry/:slug', RegistryItem],
  ['/blogg', Blogg],
  ['/blogg/:slug', BlogPost],
  ['/blog', DevBlog],
  ['/blog/:slug', BlogPost],
  ['/bench', Bench],
  ['/integritetspolicy', Integritetspolicy],
  ['/villkor', Villkor],
  ['/dpa', Dpa],
  ['/app', Portal],
  ['/app/*', Portal],
]

/** The page the Switch shows at an address (the patterns are plain, :name for one part, or /* for the rest). */
function pageAt(path: string): ComponentType | undefined {
  const have = path.split('/').filter(Boolean)
  return ROUTES.find(([pattern]) => {
    const want = pattern.split('/').filter(Boolean)
    if (want[want.length - 1] === '*') return have.length >= want.length && want.slice(0, -1).every((w, i) => w.startsWith(':') || w === have[i])
    return have.length === want.length && want.every((w, i) => w.startsWith(':') || w === have[i])
  })?.[1]
}

/** The page at an address can be drawn whole now: its file (and an API resource's detail) is in. */
export function pageReadyAt(path: string, search = ''): boolean {
  const page = pageAt(path) as (ComponentType & { loaded?: () => boolean }) | undefined
  const ref = /^\/docs\/api\/reference\/([a-z0-9-]+)\/?$/.exec(path)
  const demo = !isAppPath(path) || (portalFile?.readyAt(demoPath(path), search) ?? false)
  return (page?.loaded?.() ?? true) && demo && (!ref || refLoaded(ref[1]) !== undefined)
}

/**
 * Fetches the file of the page at an address (a page's HTML already asks for it, see vite.config.ts),
 * so main.tsx can draw the page whole at once instead of the header first and the page a moment later.
 */
export function loadPageAt(path: string, search = ''): Promise<unknown> {
  const page = pageAt(path) as (ComponentType & { preload?: () => Promise<unknown> }) | undefined
  // An API resource's page draws its endpoints in full from a file of its own: fetch it alongside.
  const ref = /^\/docs\/api\/reference\/([a-z0-9-]+)\/?$/.exec(path)
  const file = page?.preload?.()
  // A demo page also needs its own files beside the demo's first one.
  const demo = isAppPath(path) ? file?.then(() => portalFile?.loadAt(demoPath(path), search)) : undefined
  return Promise.all([file, demo, ref ? loadRef(ref[1]).catch(() => {}) : undefined])
}

export default function App() {
  const [loc] = useLocation()
  // After a reload, back where the visitor was, before the first paint.
  useLayoutEffect(() => restorePlace(), [])
  useScrollOnNavigate()
  useInPageAnchors()
  useHead(loc)
  useEffect(() => preloadPages(), [])
  // Docs have their own top bar, like a separate site; the app stand-in has its own shell; the
  // bench is a Labs page with its own header and footer, as theirs.
  const isDocs = loc.startsWith('/docs') || isAppPath(loc) || loc === '/bench'
  return (
    <>
      {!isDocs && <Header />}
      <Suspense fallback={<main className="min-h-[70vh]" />}>
      <PageTrouble resetKey={loc}>
      <Switch>
        {ROUTES.map(([path, page]) => (
          // /app and /app/* are one demo: one key keeps it drawn when a move crosses between them
          // (Hem and any other page), instead of drawing the whole demo anew.
          <Route key={path.replace(/\/\*$/, '')} path={path} component={page} />
        ))}
        <Route component={NotFound} />
      </Switch>
      </PageTrouble>
      {/* Inside the boundary: until a page's file is in, the window shows the header and an empty
          page, not the footer at the top of the screen that then jumps down. */}
      {!isDocs && <Footer />}
      </Suspense>
    </>
  )
}
