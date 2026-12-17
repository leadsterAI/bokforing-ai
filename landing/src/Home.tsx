import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, BRAND, appLink, StartButton, Check, Eyebrow, Card, num, FinalCta, MailIcon, Painting, Pil } from './ui'
import Scope, { SCOPE } from './Scope'
import HeroFlow from './HeroFlow'
import { BuildDiagram, type BuildItem } from './builders'
import { useProgress } from './pages/motion'
import { useKept, indexBelow } from './keepState'
import { inViewAsLeft } from './keepPlace'

function Hero() {
  return (
    <section className="pb-[72px] pt-[72px] lg:pt-[112px]">
      <div className="site-container">
        <div className="mx-auto max-w-[860px] text-center">
          <p className="mb-[22px] text-[14px] text-muted">
            <Link href="/faq#bokslut" className="tap transition-colors hover:text-ink hover:underline hover:underline-offset-[3px]">
              <span className="font-semibold tabular-nums text-ink">Nytt:</span> gratis årsredovisning <Pil />
            </Link>
          </p>
          <h1 id="hero-rubrik" className="h-manifesto mx-auto max-w-[22ch] text-balance text-ink">Bokföringen för AI-drivna bolag.</h1>
          <p className="mx-auto mt-6 max-w-[54ch] text-[18px] leading-[1.55] text-ink-2 max-sm:text-[16.5px]">
            Ett ekonomisystem med öppen källkod där agenter sköter bokföringen säkert och spårbart, med er som godkänner.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <StartButton label="Kom igång gratis" big icon={<MailIcon />} />
          </div>
          <ul aria-label={`Om ${BRAND.name}`} className="mt-[26px] flex flex-wrap justify-center gap-x-[22px] gap-y-2 text-[14px] text-ink-2">
            <li className="inline-flex items-center gap-[7px]"><Check color="#1f8a4c" /> Öppen källkod</li>
            <li className="inline-flex items-center gap-[7px]"><Check color="#1f8a4c" /> Låst bokföring</li>
            <li className="inline-flex items-center gap-[7px]"><Check color="#1f8a4c" /> Ingen inlåsning</li>
          </ul>
        </div>
        <figure className="hero-frame sky">
          <Painting crop="sky" top />
          <div className="hero-window">
            <HeroFlow />
          </div>
        </figure>
      </div>
    </section>
  )
}

/** The grey picture area that fills the rest of a card: the window sits in the middle, with the same space on every side. */
function Picture({ children, wide = false, className = '' }: { children: React.ReactNode; wide?: boolean; className?: string }) {
  return (
    <div className={`flex flex-1 items-center justify-center rounded-xl bg-bg-soft px-7 py-9 max-sm:px-2.5 max-sm:py-5 ${className}`}>
      <div className={`w-full ${wide ? 'max-w-[540px]' : 'max-w-[480px]'}`}>{children}</div>
    </div>
  )
}


/** Our app in a small window: a light frame, a label line (mark, name / page) and a white card inside. */
function AppFrame({ page, big = false, className = '', children }: { page: string; big?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <div className={`border border-line bg-white/45 ${big ? 'rounded-2xl p-[9px] max-sm:p-[7px]' : 'rounded-[15px] p-2'} ${className}`}>
      <p className={`mx-1 mt-0.5 flex items-center gap-[7px] text-[12px] font-medium leading-[1.2] text-muted ${big ? 'mb-[9px]' : 'mb-2'}`}>
        <span aria-hidden className="grid h-4 w-4 shrink-0 place-items-center rounded-[4px] bg-ink text-[8px] font-semibold text-white">b</span>
        {BRAND.displayName}
        <span className="before:mr-[7px] before:text-ink/25 before:content-['/']">{page}</span>
      </p>
      <div
        className={`border border-line bg-white shadow-[0_1px_2px_rgb(26_20_16/0.04),0_18px_40px_-26px_rgb(26_20_16/0.28)] ${
          big ? 'rounded-xl px-3 pb-1.5 pt-3 max-sm:px-2.5 max-sm:pb-1 max-sm:pt-2.5' : 'rounded-[11px] p-3'
        }`}
      >
        {children}
      </div>
    </div>
  )
}

type MoveRow = { name: string; count: number; a: number; b: number }
const SYSTEM_ROWS: MoveRow[] = [
  { name: 'Verifikat sedan 2019', count: 4912, a: 0, b: 0.9 },
  { name: 'Kunder', count: 86, a: 0.12, b: 0.45 },
  { name: 'Leverantörer', count: 41, a: 0.28, b: 0.6 },
  { name: 'Fakturor', count: 602, a: 0.42, b: 0.96 },
]
const SIE_ROWS: MoveRow[] = [
  { name: 'Verifikat sedan 2019', count: 4912, a: 0.1, b: 0.94 },
  { name: 'Kontoplan', count: 312, a: 0, b: 0.36 },
  { name: 'Ingående balanser', count: 64, a: 0.22, b: 0.55 },
]
// `sie`: the move goes by SIE4 file. The direct move from Fortnox and Spiris is not here yet (the
// app says so too), so their tabs show the file being read; Bokio's runs on the customer's own key.
const MOVE_TABS: { name: string; href?: string; sie?: boolean; rows: MoveRow[] }[] = [
  { name: 'Fortnox', href: '/byt/fortnox', sie: true, rows: SIE_ROWS },
  { name: 'Bokio', href: '/byt/bokio', rows: SYSTEM_ROWS },
  { name: 'Spiris', href: '/byt/visma-eekonomi', sie: true, rows: SIE_ROWS },
  { name: 'SIE-fil', sie: true, rows: SIE_ROWS },
]
const MOVE_MS = 3200
const fmt = num

function Move() {
  const [tab, setTab] = useKept('flytt', 0, { ok: indexBelow(MOVE_TABS.length) })
  const [f, setF] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const raf = useRef(0)
  const run = () => {
    cancelAnimationFrame(raf.current)
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return setF(1)
    setF(0)
    let t0: number | null = null
    const tick = (now: number) => {
      if (t0 === null) t0 = now
      const v = Math.min(1, (now - t0) / MOVE_MS)
      setF(v)
      if (v < 1) raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
  }
  // Start when the box is half in view; each new tab runs the move again. In the window when a reload
  // draws the page again, it is done at once, as it was left.
  const asLeft = useRef(false)
  useLayoutEffect(() => {
    if (!box.current || !inViewAsLeft(box.current)) return
    asLeft.current = true
    setF(1)
  }, [])
  useEffect(() => {
    const el = box.current
    if (!el || asLeft.current) return
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) {
        run()
        io.disconnect()
      }
    }, { threshold: 0.5 })
    io.observe(el)
    return () => {
      io.disconnect()
      cancelAnimationFrame(raf.current)
    }
  }, [])
  const t = MOVE_TABS[tab]
  const sie = Boolean(t.sie)
  const from = t.name === 'SIE-fil' ? '' : ` från ${t.name}`
  const done = f >= 1
  const going = f > 0
  return (
    <Picture wide className="m-[14px] max-[899px]:mt-[22px] max-sm:mx-2 max-sm:mb-2 max-sm:mt-[18px]">
      <div ref={box}>
        {/* The tabs as theirs (and /byraer's): a 3 px tray, 34 px tabs, the chosen one lifted on white. */}
        <div role="tablist" aria-label="System att flytta från" className="flex gap-0.5 rounded-[10px] bg-ink/[0.06] p-[3px]">
          {MOVE_TABS.map((m, i) => (
            <button
              key={m.name}
              type="button"
              role="tab"
              aria-selected={i === tab}
              onClick={() => {
                setTab(i)
                run()
              }}
              className={`tap press flex-1 rounded-lg px-2 py-[7px] text-[13px] font-medium transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink ${
                i === tab ? 'bg-white text-ink shadow-[0_1px_2px_rgb(26_20_16/0.08)]' : 'text-[#665a4c] hover:text-ink'
              }`}
            >
              {m.name}
            </button>
          ))}
        </div>
        <AppFrame page="Flytt" big className="mt-3.5">
          <div className="flex items-center justify-between gap-2.5 px-0.5">
            <div className="min-w-0">
              <p className="text-[14px] font-medium leading-[1.25]">Ditt Bolag AB</p>
              <p className="mt-0.5 text-[12.5px] leading-[1.3] text-muted">
                {done ? (sie ? `Allt i SIE-filen${from} är inläst` : `Allt är flyttat från ${t.name}`) : sie ? `Läser SIE-filen${from}` : `Hämtar från ${t.name}`}
              </p>
            </div>
            {done ? (
              <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-[#1f8a4c]/[0.09] px-[9px] py-1 text-[12px] font-medium text-[#1a7a42]">
                <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden><path d="M3.5 8.5 6.5 11.5 12.5 4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                Klart
              </span>
            ) : (
              <span className={`flex shrink-0 items-center gap-1.5 rounded-full px-[9px] py-1 text-[12px] font-medium ${going ? 'bg-[#2563eb]/[0.08] text-[#2563eb]' : 'bg-ink/[0.05] text-muted'}`}>
                <span className={`h-1.5 w-1.5 rounded-full bg-current ${going ? 'animate-pulse' : ''}`} />
                {going ? 'Flyttar' : 'Redo'}
              </span>
            )}
          </div>
          <div className="mx-0.5 mb-1.5 mt-3.5 h-[3px] overflow-hidden rounded-full bg-ink/[0.07]">
            <div className={`h-full origin-left rounded-full ${done ? 'bg-[#1f8a4c]' : 'bg-[#2563eb]'}`} style={{ transform: `scaleX(${f})` }} />
          </div>
          <ul>
            {t.rows.map((r) => {
              const p = Math.min(1, Math.max(0, (f - r.a) / (r.b - r.a)))
              const n = Math.round((1 - Math.pow(1 - p, 2)) * r.count)
              return (
                <li key={r.name} className="flex items-center gap-2.5 border-t border-ink/[0.05] px-0.5 py-[9px] first:border-t-0">
                  {p >= 1 ? (
                    <span className="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full bg-[#1f8a4c] text-white">
                      <svg width="11" height="11" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3.5 8.5 6.5 11.5 12.5 4.5" /></svg>
                    </span>
                  ) : p > 0 ? (
                    <span className="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full shadow-[inset_0_0_0_1.5px_rgb(37_99_235/0.35)]">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-[#2563eb]" />
                    </span>
                  ) : (
                    <span className="h-[18px] w-[18px] shrink-0 rounded-full shadow-[inset_0_0_0_1.5px_rgb(26_20_16/0.16)]" />
                  )}
                  <span className={`min-w-0 flex-1 text-[14px] font-medium leading-[1.25] ${p > 0 ? 'text-ink' : 'text-ink/60'}`}>{r.name}</span>
                  <span className={`shrink-0 text-[14px] font-medium tabular-nums ${p > 0 ? 'text-ink' : 'text-ink/25'}`}>{fmt(n)}</span>
                </li>
              )
            })}
          </ul>
        </AppFrame>
        <div className="mt-3.5 flex items-center justify-between gap-3 px-1 text-[13px]">
          {t.href ? (
            <Link href={t.href} className="tap inline-flex items-center gap-1.5 font-medium underline underline-offset-[3px]">
              Byt från {t.name}
              <svg viewBox="0 0 24 24" aria-hidden className="pil pil-hoger"><path d="M9 5.5 15.5 12 9 18.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </Link>
          ) : (
            <span className="text-muted">Briox, Björn Lundén, Wint och alla andra system.</span>
          )}
          <span className="shrink-0 text-muted">Flytten är gratis</span>
        </div>
      </div>
    </Picture>
  )
}

function Everything() {
  return (
    <section className="site-container pb-[86px] pt-[72px] lg:pb-32 lg:pt-20">
      <h2 className="serif h-headline">Allt i ekonomin på ett ställe.</h2>

      <div className="mt-10">
        <Scope />
      </div>

      <div id="byt" className="mt-3 grid scroll-mt-24 rounded-[18px] border border-line bg-[#fbfaf8] min-[1100px]:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="flex flex-col items-start justify-center px-5 pb-5 pt-6 min-[1100px]:py-7 min-[1100px]:pl-[52px] min-[1100px]:pr-7">
          <h3 className="serif text-[clamp(1.5rem,0.9vw+1rem,1.85rem)] font-medium leading-[1.15] tracking-[-0.012em]">Flytta utan att börja om.</h3>
          <p className="mt-3 max-w-[32ch] text-balance text-[16px] leading-[1.5] text-muted min-[1100px]:text-[18px]">
            Kunder, fakturor och underlag följer med från ert gamla system. Flytten kostar ingenting.
          </p>
          <p className="mt-5 flex items-baseline gap-3 text-[16px] text-muted min-[1100px]:mt-[30px]">
            <span className="serif text-[clamp(2.75rem,1.8rem+2.4vw,3.75rem)] font-medium leading-none tracking-[-0.03em] text-ink">1 fil</span>
            räcker för att börja
          </p>
          <ul className="mt-3.5 grid grid-cols-[repeat(2,max-content)] gap-x-6 text-[15px] min-[640px]:gap-x-8 min-[640px]:gap-y-0.5 min-[640px]:text-[16px] min-[1100px]:mt-[26px]">
            {MOVE_LINKS.map(([name, href]) => (
              <li key={href}>
                <Link href={href} className="inline-block py-[7px] text-ink underline decoration-ink/30 underline-offset-4 transition-colors hover:decoration-ink">
                  Byt från {name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="min-w-0 min-[1100px]:order-first">
          <Move />
        </div>
      </div>
    </section>
  )
}

const MOVE_LINKS: [string, string][] = [
  ['Fortnox', '/byt/fortnox'],
  ['Spiris', '/byt/visma-eekonomi'],
  ['Bokio', '/byt/bokio'],
  ['annat system', '/blogg/byta-bokforingsprogram'],
]

function Builders() {
  const own: BuildItem[] = [
    ['system', 'Era interna system', 'Projekt, kunder och ekonomi'],
    ['agent', 'Era agenter', 'Claude, ChatGPT eller egen'],
    ['rapport', 'Era rapporter', 'Kalkyler, budget och uppföljning'],
  ]
  const core: BuildItem[] = [
    ['bok', 'Huvudboken', 'Verifikat och rapporter'],
    ['faktura', 'Fakturor och lön', 'Skapa, skicka och räkna'],
    ['betal', 'Betalningar', 'Läggs upp via API, ut som betalfil'],
    ['moms', 'Moms och AGI', 'Räknas fram ur huvudboken'],
    ['dok', 'Dokument', 'Kvitton och fakturor, tolkade och kopplade'],
    ['kontroll', 'Kontroller', 'Mot banken och Skatteverket'],
    ['minne', 'Minne', 'Det ni har berättat'],
    ['kunskap', 'Kunskap', 'Svenska regler och er bransch'],
  ]
  return (
    <section className="site-container pb-[72px] pt-[72px] lg:pb-24 lg:pt-20">
      <div className="min-[900px]:grid min-[900px]:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] min-[900px]:items-end min-[900px]:gap-16">
        <h2 className="serif h-headline max-w-[20ch]">En grund att bygga på.</h2>
        <div className="mt-5 min-[900px]:mt-0">
          <Link href="/utvecklare" className="tap mt-3.5 inline-block text-[15.5px] font-medium underline decoration-ink/10 underline-offset-4 transition-[text-decoration-color] duration-150 hover:decoration-current">
            Mer för utvecklare <Pil />
          </Link>
        </div>
      </div>
      <BuildDiagram ownLabel="Ert eget" own={own} core={core} />
    </section>
  )
}

// The parts of the economy the tabs above name, so the number and the tabs never disagree.
function BigNumber() {
  return (
    <section className="sky relative overflow-hidden">
      <Painting position="50% 30%" />
      <div className="site-container relative z-10 flex min-h-[clamp(420px,52vw,640px)] flex-col items-center justify-center py-16 text-center">
        <p className="serif text-[clamp(5.5rem,3rem+11vw,12.5rem)] leading-[0.9] tracking-[-0.035em] [text-shadow:0_0_60px_rgb(255_255_255/0.7)]">{SCOPE.length}</p>
        <p className="serif mt-[18px] max-w-[20ch] text-balance text-[clamp(1.5rem,1rem+1.6vw,2.4rem)] leading-[1.15] tracking-[-0.015em] [text-shadow:0_0_40px_rgb(255_255_255/0.8)]">delar av ekonomin i ett och samma system.</p>
      </div>
    </section>
  )
}

function Trust() {
  const cols: [string, string, React.ReactNode, React.ReactNode?][] = [
    [
      'Koden',
      'Öppen källkod',
      <>Hela systemet är öppet under <span className="whitespace-nowrap">AGPL-3.0</span>. Ni kan läsa varje rad och köra det själva.</>,
      <Link href="/sakerhet" className="tap mt-3 inline-block text-[14px] text-ink underline underline-offset-4 transition-colors hover:text-muted">Läs om säkerheten</Link>,
    ],
    ['Bokföringen', 'Låst när den är bokförd', 'Verifikat får löpande nummer och ändras aldrig utan spår. Varje rättelse loggas med vem och när, som lagen kräver.'],
    ['Er data', 'Ut när ni vill', 'SIE-export och hela arkivet som en fil, när som helst och utan kostnad.'],
  ]
  return (
    <section className="site-container pb-20 md:pb-24" aria-labelledby="fortroende">
      <h2 id="fortroende" className="sr-only">Öppenhet, regler och er data</h2>
      <div className="grid grid-cols-1 gap-12 md:grid-cols-3">
        {cols.map(([k, a, b, more]) => (
          <div key={k}>
            <p className="text-[13px] font-medium text-muted">{k}</p>
            <p className="mt-4 text-[16px] leading-[1.4] text-ink">{a}</p>
            <p className="mt-3 break-words text-[14.5px] leading-[1.6] text-muted">{b}</p>
            {more}
          </div>
        ))}
      </div>
    </section>
  )
}

export default function Home() {
  return (
    <main>
      <Hero />
      <Everything />
      <BigNumber />
      <Builders />
      <Trust />
      <FinalCta />
    </main>
  )
}
