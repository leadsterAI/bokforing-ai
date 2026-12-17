import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, BRAND, appLink, StartButton, Check, Eyebrow, Card, num, FinalCta, MailIcon, Painting, Pil } from './ui'
import Graph from './Graph'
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
          <h1 id="hero-rubrik" className="h-manifesto mx-auto max-w-[22ch] text-balance text-ink">Ekonomisystemet som AI-agenter kan jobba i.</h1>
          <p className="mx-auto mt-6 max-w-[54ch] text-[18px] leading-[1.55] text-ink-2 max-sm:text-[16.5px]">
            Låt Claude, ChatGPT eller er egen agent sköta bokföringen. Allt de gör blir förslag som ni godkänner, och allt går att följa i efterhand.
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

const MODULES = [
  'Bokföring', 'Kvitton och underlag', 'Bankavstämning', 'Fakturor och offerter', 'Leverantörsfakturor och attest', 'Betalningar',
  'Lön och AGI', 'Moms', 'Bokslut och årsredovisning', 'Rapporter', 'Aktiebok, styrelse och stämmor', 'Koncern', 'K10 och 3:12',
]

/** The grey picture area that fills the rest of a card: the window sits in the middle, with the same space on every side. */
function Picture({ children, wide = false, className = '' }: { children: React.ReactNode; wide?: boolean; className?: string }) {
  return (
    <div className={`flex flex-1 items-center justify-center rounded-xl bg-bg-soft px-7 py-9 max-sm:px-2.5 max-sm:py-5 ${className}`}>
      <div className={`w-full ${wide ? 'max-w-[540px]' : 'max-w-[480px]'}`}>{children}</div>
    </div>
  )
}

// A card in the grid of four (two columns from 900 px, as theirs, so the windows never get too narrow):
// its text and its picture line up with the card beside it.
const CARD = 'flex flex-col min-[900px]:row-span-2 min-[900px]:grid min-[900px]:grid-rows-subgrid min-[900px]:gap-y-0'
// Where the picture sits in a card: 22 px under the text (the card's text block ends with 24), 14 px from the edges.
const CARD_PICTURE = '-mt-0.5 mx-[14px] mb-[14px] max-sm:-mt-1.5 max-sm:mx-2 max-sm:mb-2'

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

const CHIP: Record<JobState, string> = {
  Klart: 'bg-[#1f8a4c]/[0.09] text-[#1a7a42]',
  'Väntar på er': 'bg-[#2563eb]/[0.08] text-[#2563eb]',
  Pågår: 'bg-ink/[0.05] text-muted',
}

// The agent's day. A new line comes in on top every few seconds and the oldest leaves.
// gap: minutes since the line before (the first line's gap counts from the last line of the round before).
type JobState = 'Klart' | 'Väntar på er' | 'Pågår'
const TODAY_FEED: { area: string; what: string; state: JobState; gap: number }[] = [
  { area: 'Bokslut', what: '3 punkter återstår före årsskiftet', state: 'Pågår', gap: 68 },
  { area: 'Moms', what: 'Fjärde kvartalet klart att granska', state: 'Väntar på er', gap: 147 },
  { area: 'Lön', what: 'Novemberlönen uträknad för 3 anställda', state: 'Väntar på er', gap: 38 },
  { area: 'Fakturor', what: 'Faktura 1052 sparad som pdf', state: 'Klart', gap: 31 },
  { area: 'Bokföring', what: '14 banktransaktioner bokförda', state: 'Klart', gap: 33 },
  { area: 'Kvitton', what: '6 kvitton kopplade till bankrader', state: 'Klart', gap: 23 },
  { area: 'Leverantörer', what: '2 fakturor redo att betalas', state: 'Väntar på er', gap: 31 },
  { area: 'Bank', what: 'December avstämd mot kontoutdraget', state: 'Klart', gap: 44 },
  { area: 'Rapporter', what: 'Resultatrapporten för november tas fram', state: 'Pågår', gap: 38 },
  { area: 'Kunder', what: 'Påminnelse för faktura 1039 sparad som pdf', state: 'Klart', gap: 27 },
]
const FEED_ROWS = 5
const FEED_MS = 2600
const FEED_ROUND = TODAY_FEED.reduce((sum, j) => sum + j.gap, 0)

/** The clock time of line n of the feed: the day starts 06:05, each line comes its gap later. */
function feedClock(n: number) {
  const k = n % TODAY_FEED.length
  let m = 6 * 60 + 5 + Math.floor(n / TODAY_FEED.length) * FEED_ROUND
  for (let i = 1; i <= k; i++) m += TODAY_FEED[i].gap
  return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

function Today() {
  const box = useRef<HTMLDivElement>(null)
  // Kept like a tab (keepState.ts): a reload shows the lines that were there, and goes on from them.
  const [count, setCount] = useKept('i-dag', FEED_ROWS, { ok: (v) => Number.isInteger(v) && (v as number) >= FEED_ROWS })
  // A new line every few seconds while the card is on screen; none for people who ask for less motion.
  useEffect(() => {
    const el = box.current
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let iv = 0
    const io = new IntersectionObserver(
      ([e]) => {
        window.clearInterval(iv)
        iv = e.isIntersecting ? window.setInterval(() => setCount((c) => c + 1), FEED_MS) : 0
      },
      { threshold: 0.35 },
    )
    io.observe(el)
    return () => {
      io.disconnect()
      window.clearInterval(iv)
    }
  }, [])
  // Newest first. One line more than shows: it is the one sliding out under the bottom edge.
  const rows = Array.from({ length: FEED_ROWS + 1 }, (_, k) => count - 1 - k)
    .filter((n) => n >= 0)
    .map((n) => ({ n, time: feedClock(n), ...TODAY_FEED[n % TODAY_FEED.length] }))
  const waiting = rows.slice(0, FEED_ROWS).filter((r) => r.state === 'Väntar på er').length
  return (
    <div ref={box}>
      <AppFrame page="I dag">
        <div className="flex items-baseline justify-between gap-2.5 border-b border-ink/[0.06] px-0.5 pb-2.5 text-[13px] font-semibold">
          <span>Ditt Bolag AB</span>
          <span className={`font-medium tabular-nums ${waiting ? 'text-[#2563eb]' : 'text-[#1a7a42]'}`}>{waiting ? `${waiting} väntar på er` : 'Inget väntar på er'}</span>
        </div>
        {/* Five lines show. Every line is one height (60.25 px; under 640 px 78.25, room for two lines of text, a
            one-line text sits in the middle), and the bottom 9 px of the fifth (its padding below 2 px and its rule)
            are cut, as their last line. */}
        <div className="h-[calc(var(--feed-row)_*_5_-_9px)] overflow-hidden [--feed-row:60.25px] max-sm:[--feed-row:78.25px]">
          <ul key={count} className={count > FEED_ROWS ? 'feed-slide' : undefined}>
            {rows.map((r) => (
              <li
                key={r.n}
                className="grid grid-cols-[40px_minmax(0,1fr)_auto] items-center gap-2.5 border-b border-ink/[0.06] px-0.5 py-2.5 max-sm:min-h-[78.25px] max-sm:grid-cols-[minmax(0,1fr)_auto]"
              >
                <span className="font-mono text-[11px] text-muted max-sm:hidden">{r.time}</span>
                <span className="flex min-w-0 flex-col gap-px">
                  <span className="text-[13.5px] font-semibold">{r.area}</span>
                  <span className="line-clamp-1 text-[12px] text-muted max-sm:line-clamp-2">{r.what}</span>
                </span>
                <span className={`whitespace-nowrap rounded-full px-2 py-[3px] text-[11.5px] font-medium ${CHIP[r.state]}`}>{r.state}</span>
              </li>
            ))}
          </ul>
        </div>
      </AppFrame>
    </div>
  )
}

function Connections() {
  const glyph = (d: React.ReactNode, size = 18) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{d}</svg>
  )
  const rows: [React.ReactNode, string, string, string][] = [
    [
      <span className="grid h-full w-full place-items-center bg-[#d97757] text-white">{glyph(<path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4" />, 13)}</span>,
      'Claude', 'Via MCP', 'Kopplad',
    ],
    [
      <span className="grid h-full w-full place-items-center bg-[#10a37f] text-white">{glyph(<circle cx="12" cy="12" r="6.5" />, 13)}</span>,
      'ChatGPT', 'Via MCP', 'Kopplad',
    ],
    [glyph(<><circle cx="8" cy="12" r="3.5" /><path d="M11.5 12H21M17.5 12v3.5M20.5 12v2.5" /></>), 'API-nyckel', 'Läsa och skriva · ••••7c2e', 'Aktiv'],
    [glyph(<><circle cx="12" cy="6" r="2.5" /><circle cx="6" cy="17" r="2.5" /><circle cx="18" cy="17" r="2.5" /><path d="M10.8 8.2L7.2 14.8M13.2 8.2l3.6 6.6M8.5 17h7" /></>), 'Webhooks', 'Händelser till era system', 'Aktiv'],
    [glyph(<path d="M8.5 7L3.5 12l5 5M15.5 7l5 5-5 5" />), 'Källkoden', 'Öppen, AGPL-3.0', 'Läs koden'],
  ]
  return (
    <AppFrame page="Kopplingar">
      <ul>
        {rows.map(([icon, a, b, c]) => (
          // Under 360 px the state goes under the name, so the name keeps more than 83 px.
          <li key={a} className="grid grid-cols-[22px_minmax(0,1fr)_auto] items-center gap-3 border-t border-ink/[0.06] px-0.5 py-2.5 first:border-t-0 first:pt-0.5 max-[359px]:grid-cols-[22px_minmax(0,1fr)] max-[359px]:gap-y-1">
            <span className="grid h-[22px] w-[22px] place-items-center overflow-hidden rounded-md text-ink">{icon}</span>
            <span className="flex min-w-0 flex-col gap-px text-[12px] text-muted">
              <span className="text-[13px] font-semibold text-ink">{a}</span>
              {b}
            </span>
            <span className={`whitespace-nowrap text-[12px] font-medium max-[359px]:col-start-2 ${c === 'Läs koden' ? 'text-ink-2' : 'text-[#1a7a42]'}`}>{c}</span>
          </li>
        ))}
      </ul>
    </AppFrame>
  )
}

// Each line is checked in turn: against the bank, the receipt and what is already booked.
// ref is the voucher number, kept on one line.
// Each check ends one of three ways: it passes, it is stopped, or a person has to look first.
type Outcome = 'ok' | 'stop' | 'warn'
const CONTROL_ROWS: { what: string; ref?: string; amount: string; who: string; outcome: Outcome; chip: string; result: string }[] = [
  { what: 'Kortköp', ref: 'V-1043', amount: '2340 kr', who: 'Claude', outcome: 'ok', chip: '4 av 4 stämmer', result: 'Beloppet stämmer med banken och kvittot.' },
  { what: 'Leverantörs\u00adfaktura 88412', amount: '1420 kr', who: 'Claude', outcome: 'stop', chip: 'Stoppad', result: 'Fakturan är redan betald. Ingen dubbelbetalning.' },
  { what: 'Hyra december', ref: 'V-1044', amount: '18,000 kr', who: 'Er agent', outcome: 'warn', chip: 'Bekräfta', result: 'Momsen på hyran avviker från förra månaden. Titta på den innan ni godkänner.' },
]
const OUTCOME: Record<Outcome, { dot: string; text: string; chip: string }> = {
  ok: { dot: 'bg-[#1f8a4c]', text: 'text-muted', chip: 'bg-[#1f8a4c]/10 text-[#1a7a42]' },
  stop: { dot: 'bg-[#c0392b]', text: 'text-[#c0392b]', chip: 'bg-[#c0392b]/10 text-[#c0392b]' },
  warn: { dot: 'bg-[#d97706]', text: 'text-[#b45309]', chip: 'bg-[#d97706]/12 text-[#b45309]' },
}

function Controls() {
  // As theirs: a quarter second after the card is half in view, the three lines are checked
  // one after another over 3 s, and stay checked.
  const { ref, p } = useProgress<HTMLDivElement>(3000, 250)
  const checked = Math.floor(p * CONTROL_ROWS.length + 1e-4)
  return (
    <div ref={ref}>
      <AppFrame page="Kontroller">
        <ul>
          {CONTROL_ROWS.map((r, i) => {
            const done = i < checked
            return (
              // The outcome text sits under the line's name; on a phone it also runs under the chip,
              // so it is not squeezed into the narrow column beside it.
              // The chip is there from the start, unseen, so the name does not move when it shows.
              // Under 360 px it sits under the name, which would otherwise have no room beside it.
              <li key={r.what} className="grid grid-cols-[22px_minmax(0,1fr)_104px] items-start gap-x-2.5 gap-y-0.5 border-b border-ink/[0.06] px-0.5 py-[11px] max-sm:grid-cols-[22px_minmax(0,1fr)_auto] max-[359px]:grid-cols-[22px_minmax(0,1fr)]">
                {done ? (
                  <span className={`tone-in col-start-1 row-[1/3] mt-px grid h-5 w-5 place-items-center rounded-full text-white ${OUTCOME[r.outcome].dot}`}>
                    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      {r.outcome === 'ok' ? <path d="M3.5 8.5 6.5 11.5 12.5 4.5" /> : r.outcome === 'stop' ? <path d="M5 5l6 6M11 5l-6 6" /> : <path d="M8 4.2v4.6M8 11.6v.2" />}
                    </svg>
                  </span>
                ) : (
                  <span className="col-start-1 row-[1/3] mt-px h-5 w-5 rounded-full shadow-[inset_0_0_0_1.5px_rgb(26_20_16/0.16)]" />
                )}
                <span className="col-start-2 row-start-1 flex min-w-0 justify-between gap-2 text-[13.5px] font-semibold max-sm:flex-col max-sm:gap-0.5">
                  <span className="[overflow-wrap:anywhere]">{r.ref ? <>{r.what} <span className="whitespace-nowrap">· {r.ref}</span></> : r.what}</span>
                  <span className="whitespace-nowrap font-mono text-[11.5px] font-medium text-muted">{r.amount}</span>
                </span>
                <span className={`col-start-2 row-start-2 min-w-0 text-[12px] leading-[1.4] max-sm:col-[2/4] max-[359px]:col-[2/3] max-[359px]:row-start-3 ${done ? OUTCOME[r.outcome].text : 'text-muted'}`}>{done ? r.result : `${r.who} föreslår. Kontrollerar…`}</span>
                <span className={`${done ? 'tone-in' : 'invisible'} col-start-3 row-start-1 justify-self-end whitespace-nowrap rounded-full sm:row-[1/3] max-[359px]:col-start-2 max-[359px]:row-start-2 max-[359px]:my-1 max-[359px]:justify-self-start px-2 py-[3px] text-[11.5px] font-medium ${OUTCOME[r.outcome].chip}`}>
                  {r.chip}
                </span>
              </li>
            )
          })}
        </ul>
        <p className="mx-0.5 mb-0.5 mt-2.5 flex items-center gap-[7px] text-[12px] text-muted">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0" aria-hidden>
            <rect x="5" y="10.5" width="14" height="10" rx="2" />
            <path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3" />
          </svg>
          Inget bokfört verifikat ändras i smyg. Rättelser loggas med vem, när och hur det såg ut innan.
        </p>
      </AppFrame>
    </div>
  )
}

function Pricing() {
  const rows = ['Användare, obegränsat antal', 'Revisorn', 'Egna agenter via API och MCP', 'Flytten från ert gamla system', 'Export av all data, när ni vill', 'Behandlingshistorik']
  return (
    <AppFrame page="Abonnemang" className="bob">
      {/* Under 360 px the price takes a line of its own under the plan, so it is not squeezed to 56 px. */}
      <div className="flex items-baseline justify-between gap-2.5 border-b border-ink/[0.06] px-0.5 pb-2.5 text-[13px] font-semibold max-[359px]:flex-wrap max-[359px]:gap-y-1.5">
        <span>
          Auto, ett bolag
          <span className="mt-0.5 block text-[11.5px] font-normal text-muted">Vid årsbetalning. Månadsvis <span className="tabular-nums">249</span>{'\u00a0'}kr, exklusive moms.</span>
        </span>
        <Link href="/priser" className="tap font-mono text-[12.5px] hover:underline hover:underline-offset-4 max-[359px]:whitespace-nowrap">
          <span className="tabular-nums">199</span> kr i månaden
        </Link>
      </div>
      <ul>
        {rows.map((r) => (
          <li key={r} className="flex justify-between gap-2.5 border-t border-ink/[0.05] px-0.5 py-2 text-[13px] text-ink-2 first:border-t-0">
            <span>{r}</span>
            <span className="shrink-0 font-mono text-[12px] tabular-nums text-[#1a7a42]">0 kr</span>
          </li>
        ))}
      </ul>
    </AppFrame>
  )
}

// What a move brings over. Each row counts up in its own part of the 3.2 seconds.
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
    <section className="site-container pb-[72px] pt-[72px] lg:pb-24 lg:pt-20">
      <Eyebrow>För bolag som redan kör på AI</Eyebrow>
      <h2 className="serif mt-3.5 h-headline">Bokföring i samma takt som resten av bolaget.</h2>

      <div className="cg-card mt-10">
        <div className="cg-grid">
          <div className="cg-text">
            <h3 className="serif cg-title">Allt på ett ställe.</h3>
            <p className="cg-lead">Banken, kvittona och det ni har sagt hänger ihop i samma system.</p>
            <div className="cg-scope">
              <p className="cg-scope-title">Ingår</p>
              <ul>
                {MODULES.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            </div>
          </div>
          <Graph />
        </div>
      </div>

      <div className="mt-3 grid gap-3 min-[900px]:grid-cols-2">
        <Card className={CARD} title="Bokföringen sköts åt er." text="Er AI bokför löpande, förbereder momsen och tar bokslutet åt er, allt enligt svenska regler.">
          <Picture className={CARD_PICTURE}><Today /></Picture>
        </Card>
        <Card className={CARD} title="Er data kostar inget extra." text="API och MCP ingår i varje abonnemang, även det gratis. Det kostar inget extra när era agenter och system läser bokföringen och underlagen. Koden är öppen.">
          <Picture className={CARD_PICTURE}><Connections /></Picture>
        </Card>
        <Card className={CARD} title="Fel stoppas innan de bokförs." text="Kontrollerna sitter i systemet. Det en agent bokför blir ett förslag som stäms av mot banken och underlaget först.">
          <Picture className={CARD_PICTURE}><Controls /></Picture>
        </Card>
        <Card className={CARD} title="Ett pris för bolaget." text="När agenterna gör jobbet blir det fel att ta betalt per person. Användare, revisor och agenter ingår, hur många ni än blir.">
          <Picture className={CARD_PICTURE}><Pricing /></Picture>
        </Card>
      </div>

      <div id="byt" className="mt-3 grid scroll-mt-24 rounded-[18px] border border-line bg-[#fbfaf8] min-[900px]:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="px-7 pt-[26px] max-sm:px-5 max-sm:pt-[22px] min-[900px]:p-7">
          <h3 className="serif text-[21px] leading-[1.25] tracking-[-0.01em] max-sm:text-[19px] min-[900px]:text-[clamp(1.5rem,0.9vw+1rem,1.85rem)] min-[900px]:leading-[1.15] min-[900px]:tracking-[-0.012em]">
            Flytta utan att börja om.
          </h3>
          <p className="mt-1.5 max-w-[44ch] text-[16px] leading-[1.5] text-muted min-[900px]:mt-3 min-[900px]:max-w-[30ch] min-[900px]:text-[18px]">
            Hela historiken följer med från ert gamla system, med kunder, fakturor och underlag. Flytten kostar ingenting.
          </p>
          <p className="mt-7 flex max-w-[26ch] flex-col gap-1.5 border-t border-line pt-[22px]">
            <span className="serif text-[clamp(2.75rem,1.8rem+2.4vw,4rem)] leading-none tracking-[-0.03em]">1 fil</span>
            <span className="text-[15px] leading-[1.45] text-muted">En SIE-fil från ert gamla program räcker för att komma igång.</span>
          </p>
        </div>
        <Move />
      </div>
    </section>
  )
}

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
  const points: [string, string][] = [
    ['Inget bokförs utan ert ja.', 'Allt era agenter skriver via MCP bokförs först när någon har godkänt det.'],
    ['Era system får besked direkt.', 'En signal när en faktura blir betald eller en period låses.'],
    ['Skriv reglerna en gång.', 'Berätta hur ni vill ha det, så följer alla agenter samma sätt.'],
  ]
  return (
    <section className="site-container pb-[72px] pt-[72px] lg:pb-24 lg:pt-20">
      <div className="min-[900px]:grid min-[900px]:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] min-[900px]:items-end min-[900px]:gap-16">
        <div>
          <Eyebrow>För team som bygger egna agenter</Eyebrow>
          <h2 className="serif h-headline mt-3.5 max-w-[20ch]">En grund att bygga på.</h2>
        </div>
        <div className="mt-5 min-[900px]:mt-0">
          <Link href="/utvecklare" className="tap mt-3.5 inline-block text-[15.5px] font-medium underline decoration-ink/10 underline-offset-4 transition-[text-decoration-color] duration-150 hover:decoration-current">
            Mer för utvecklare <Pil />
          </Link>
        </div>
      </div>
      <BuildDiagram ownLabel="Ert eget" own={own} core={core} points={points} />
    </section>
  )
}

// The parts of the economy the Ingår list above names, so the number and the list never disagree.
function BigNumber() {
  return (
    <section className="sky relative mb-[72px] overflow-hidden min-[900px]:mb-[88px]">
      <Painting position="50% 30%" />
      <div className="site-container relative z-10 flex min-h-[clamp(420px,52vw,640px)] flex-col items-center justify-center py-16 text-center">
        <p className="serif text-[clamp(5.5rem,3rem+11vw,12.5rem)] leading-[0.9] tracking-[-0.035em] [text-shadow:0_0_60px_rgb(255_255_255/0.7)]">{MODULES.length}</p>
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
      <Builders />
      <BigNumber />
      <Trust />
      <FinalCta />
    </main>
  )
}
