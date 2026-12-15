import { useEffect, useRef, useState } from 'react'
import { Link, BRAND, GhostButton, Check, WindowBar, Container, SectionHead, appLink, Painting } from '../ui'
import { Glyph } from '../glyphs'
import { boxIn } from '../scene'
import { MoveBox } from './move'
import { ProofBand, Trust as TrustColumns, TrustLink } from '../proof'
import { ClientList } from './Priser'
import { BuildDiagram, type BuildItem } from '../builders'
import { ContactBand, Chevron } from './contact'
import { Overview } from './agency'
import { keepsPlace } from '../keepPlace'

/* ---------- small local helpers ---------- */

/** Dark button for internal routes (StartButton always goes to sign up). */
function DarkLink({ label, href }: { label: string; href: string }) {
  return (
    <Link
      href={href}
      className="press ring-ui inline-flex h-11 items-center gap-2 rounded-md bg-[rgb(28_24_18/0.88)] px-[18px] text-[14px] font-medium text-white transition hover:bg-[rgb(28_24_18/0.8)]"
    >
      {label}
      <Chevron />
    </Link>
  )
}

function Mark({ size = 16 }: { size?: number }) {
  return (
    <span className="grid shrink-0 place-items-center rounded-[4px] bg-ink font-semibold text-white" style={{ width: size, height: size, fontSize: size / 2 }}>
      b
    </span>
  )
}

/** Small source / target chip inside the mockups. */
function Chip({ mark, bg, fg = '#fff', title, sub }: { mark: string; bg: string; fg?: string; title: string; sub?: string }) {
  return (
    <div className="flex items-center gap-2.5 rounded-lg bg-white px-2.5 py-2 shadow-[0_0_0_0.5px_rgb(26_20_16/0.1),0_1px_2px_rgb(26_20_16/0.06)]">
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-[10px] font-semibold" style={{ background: bg, color: fg }}>
        {mark}
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block truncate text-[13px] font-medium">{title}</span>
        {sub && <span className="block truncate text-[12px] text-muted">{sub}</span>}
      </span>
    </div>
  )
}

function GroupLabel({ children }: { children: React.ReactNode }) {
  return <p className="mb-2 text-[12px] text-muted">{children}</p>
}

/* ---------- hero ---------- */

const ico = { width: 15, height: 15, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const
const NAV_ICONS: Record<string, React.ReactNode> = {
  Hem: <svg {...ico}><path d="M2.5 7.2 8 2.8l5.5 4.4V13a.5.5 0 0 1-.5.5H9.5V10h-3v3.5H3a.5.5 0 0 1-.5-.5z" /></svg>,
  Klienter: <svg {...ico}><path d="M1.8 4.2a1 1 0 0 1 1-1h3.4l1.4 1.5h5.6a1 1 0 0 1 1 1v6.6a1 1 0 0 1-1 1H2.8a1 1 0 0 1-1-1z" /></svg>,
  Nyckeltal: <svg {...ico}><path d="M2 11.5 6 7.5l2.5 2.5L14 4.5M10.5 4.5H14V8" /></svg>,
  Automationer: <svg {...ico}><path d="M9 1.8 3.5 9h4l-.5 5.2L12.5 7h-4z" /></svg>,
  Teamet: <svg {...ico}><circle cx="6" cy="5.5" r="2.3" /><path d="M2 13.2c.4-2.2 2-3.4 4-3.4s3.6 1.2 4 3.4M10.6 3.6a2.1 2.1 0 0 1 0 4M12 9.9c1.1.5 1.8 1.6 2 3.3" /></svg>,
  Varumärke: <svg {...ico}><rect x="2.5" y="2.5" width="5" height="11" rx="1" /><path d="M7.5 5.5 10.8 3l2.7 3.2-6 5.3" /></svg>,
  Registrering: <svg {...ico}><circle cx="6.5" cy="5.5" r="2.3" /><path d="M2.5 13.2c.4-2.2 2-3.4 4-3.4 1 0 1.9.3 2.6.8M12.5 9v4.4M10.3 11.2h4.4" /></svg>,
}

function Tile({ bg, fg = '#fff', children, ring = false }: { bg: string; fg?: string; children: React.ReactNode; ring?: boolean }) {
  return (
    <span className="grid h-8 w-8 flex-none place-items-center overflow-hidden rounded-lg text-[12px] font-bold" style={{ background: bg, color: fg, boxShadow: ring ? 'inset 0 0 0 1px rgb(26 20 16 / 0.1)' : 'inset 0 0 0 1px rgb(26 20 16 / 0.06)' }}>
      {children}
    </span>
  )
}

type ARow = { name: string; status: string; icon: React.ReactNode }
const A_LEFT: { label: string; rows: ARow[] }[] = [
  {
    label: 'Banker',
    rows: [
      { name: 'Swedbank', status: '23 klienter', icon: <Glyph name="swedbank" size={32} radius={8} /> },
      { name: 'Handelsbanken', status: '15 klienter', icon: <Glyph name="handelsbanken" size={32} radius={8} /> },
      { name: 'SEB', status: '8 klienter', icon: <Glyph name="seb" size={32} radius={8} /> },
      { name: 'Nordea', status: '6 klienter', icon: <Glyph name="nordea" size={32} radius={8} /> },
    ],
  },
  {
    label: 'Underlag',
    rows: [
      { name: 'Inkorgsadressen', status: '73 dokument sedan i går', icon: <Tile bg="#fff" fg="#3a322a" ring><svg {...ico}><rect x="1.8" y="3.5" width="12.4" height="9" rx="1.6" /><path d="M2.4 4.4 8 8.8l5.6-4.4" /></svg></Tile> },
      { name: 'WhatsApp', status: 'Kvitton från klienterna', icon: <Tile bg="#25d366"><svg {...ico} stroke="#fff" strokeWidth={1.5}><path d="M3.1 12.9 3.8 10.4A5.4 5.4 0 1 1 5.9 12.3z" /></svg></Tile> },
    ],
  },
]
const A_RIGHT: { label: string; rows: ARow[] }[] = [
  {
    label: 'Säkra träffar',
    rows: [{ name: 'Godkänns i ett svep', status: '1377 rader i natt', icon: <Tile bg="#fff" ring><span className="grid h-5 w-5 place-items-center rounded-full bg-[#2f7a55] text-white"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span></Tile> }],
  },
  {
    label: 'Till konsulterna',
    rows: [
      { name: 'Sara Lind', status: '17 förslag att titta på', icon: <span className="grid h-8 w-8 flex-none place-items-center rounded-full bg-[#1f4a3a] text-[11px] font-semibold text-white">SL</span> },
      { name: 'Johan Berg', status: '12 förslag att titta på', icon: <span className="grid h-8 w-8 flex-none place-items-center rounded-full bg-[#1f4a3a] text-[11px] font-semibold text-white">JB</span> },
    ],
  },
  {
    label: 'Till klienterna',
    rows: [{ name: 'Kvittojakt', status: '4 klienter saknar underlag', icon: <Tile bg="#25d366"><svg {...ico} stroke="#fff" strokeWidth={1.5}><path d="M3.1 12.9 3.8 10.4A5.4 5.4 0 1 1 5.9 12.3z" /></svg></Tile> }],
  },
]
const A_CARD: [string, string][] = [
  ['Alla 52 klienter', 'Bankrader och underlag hämtas'],
  ['Byråns regler', '118 regler'],
  ['Kontroller', 'Belopp, motpart och underlag'],
  ['I natt', '1406 rader på 7 minuter'],
]
const A_LEFT_N = A_LEFT.reduce((n, g) => n + g.rows.length, 0)
const A_RIGHT_N = A_RIGHT.reduce((n, g) => n + g.rows.length, 0)

type AState = { root: HTMLElement; svg: SVGSVGElement; left: HTMLElement; mid: HTMLElement; right: HTMLElement; lrows: HTMLElement[]; rrows: HTMLElement[] }

// The lines from the banks and inboxes to the agency's card, and from it to where the work goes. As
// theirs, they stand still: thin, in their blue-grey. Drawn again whenever the canvas changes size.
function useAgencyLines(ref: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const root = ref.current
    if (!root) return
    const s: AState = {
      root,
      svg: root.querySelector('svg[data-k="svg"]') as SVGSVGElement,
      left: root.querySelector('[data-k="left"]') as HTMLElement,
      mid: root.querySelector('[data-k="mid"]') as HTMLElement,
      right: root.querySelector('[data-k="right"]') as HTMLElement,
      lrows: Array.from(root.querySelectorAll('[data-k="lrow"]')) as HTMLElement[],
      rrows: Array.from(root.querySelectorAll('[data-k="rrow"]')) as HTMLElement[],
    }
    const draw = () => {
      s.svg.setAttribute('viewBox', `0 0 ${root.clientWidth} ${root.clientHeight}`)
      const m = boxIn(root, s.mid), r = boxIn(root, s.right)
      // Below 700 px the sources are hidden (as theirs below 1100 px); on a phone the groups sit under
      // the card and no lines are drawn.
      const lon = s.left.offsetWidth > 0
      const ron = r.l >= m.l + m.w - 2
      const set = (k: string, d: string) => root.querySelector(`[data-k="${k}"]`)?.setAttribute('d', d)
      for (let i = 0; i < A_LEFT_N; i++) {
        if (!lon) set(`al${i}`, 'M0 0')
        else { const b = boxIn(root, s.lrows[i]); set(`al${i}`, curve({ x: b.l + b.w, y: b.y }, { x: m.l, y: m.y })) }
      }
      for (let i = 0; i < A_RIGHT_N; i++) {
        if (!ron) set(`ar${i}`, 'M0 0')
        else { const b = boxIn(root, s.rrows[i]); set(`ar${i}`, curve({ x: m.l + m.w, y: m.y }, { x: b.l, y: b.y })) }
      }
    }
    let alive = true
    draw()
    document.fonts?.ready.then(() => alive && draw())
    const ro = new ResizeObserver(draw)
    ro.observe(root)
    return () => {
      alive = false
      ro.disconnect()
    }
  }, [ref])
}

type Pt = { x: number; y: number }
function curve(a: Pt, b: Pt, down = false) {
  const f = (n: number) => n.toFixed(1)
  if (down) { const k = Math.max(20, 0.5 * Math.abs(b.y - a.y)); return `M${f(a.x)} ${f(a.y)} C${f(a.x)} ${f(a.y + k)} ${f(b.x)} ${f(b.y - k)} ${f(b.x)} ${f(b.y)}` }
  const k = Math.max(30, 0.5 * Math.abs(b.x - a.x))
  return `M${f(a.x)} ${f(a.y)} C${f(a.x + k)} ${f(a.y)} ${f(b.x - k)} ${f(b.y)} ${f(b.x)} ${f(b.y)}`
}

function AgencyGroup({ label, rows, k }: { label: string; rows: ARow[]; k: string }) {
  return (
    <div className="flow-group">
      <p className="flow-group-label">{label}</p>
      <ul className="flow-group-rows">
        {rows.map((r) => (
          <li key={r.name} data-k={k} className="flow-row">
            {r.icon}
            <span className="flex min-w-0 flex-col gap-px">
              <span className="flow-row-name !text-[13.5px]">{r.name}</span>
              <span className="flow-row-status !text-[12px]">{r.status}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function AgencyCanvas() {
  const ref = useRef<HTMLDivElement>(null)
  useAgencyLines(ref)
  return (
    <div ref={ref} className="agency-scene">
      <svg data-k="svg" className="flow-links" aria-hidden>
        {Array.from({ length: A_LEFT_N }, (_, i) => <path key={'l' + i} data-k={`al${i}`} className="agency-line" d="M0 0" />)}
        {Array.from({ length: A_RIGHT_N }, (_, i) => <path key={'r' + i} data-k={`ar${i}`} className="agency-line" d="M0 0" />)}
      </svg>
      <div data-k="left" className="agency-left">
        {A_LEFT.map((g) => <AgencyGroup key={g.label} label={g.label} rows={g.rows} k="lrow" />)}
      </div>
      <div data-k="mid" className="agency-mid overflow-hidden rounded-xl bg-white shadow-[0_0_0_0.5px_rgb(28_24_18/0.08),0_1px_1px_-1px_rgb(28_24_18/0.1),0_1px_2px_0_rgb(28_24_18/0.05)]">
        <p className="flex h-10 items-center gap-2 px-3 text-[13px] font-medium">
          <span className="grid h-4 w-4 place-items-center rounded-[4px] bg-[#1f4a3a] text-[8px] font-bold text-white">L</span>
          Linvik Redovisning
        </p>
        {A_CARD.map(([a, b]) => (
          <div key={a} className="flex items-center gap-2 border-t-[0.5px] border-[rgb(28_24_18/0.08)] px-3 pb-2.5 pt-[9px]">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-medium leading-5 text-[#17140f]">{a}</span>
              <span className="block truncate text-[12px] leading-4 text-[#6c6965]">{b}</span>
            </span>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="flex-none text-[#6c6965]"><path d="M9 6l6 6-6 6" /></svg>
          </div>
        ))}
      </div>
      <div data-k="right" className="agency-right">
        {A_RIGHT.map((g) => <AgencyGroup key={g.label} label={g.label} rows={g.rows} k="rrow" />)}
      </div>
    </div>
  )
}

function HeroWindow() {
  const nav = ['Hem', 'Klienter', 'Nyckeltal', 'Automationer']
  const todo: [string, string][] = [
    ['Hagby Bageri AB', '16'],
    ['Nordljus Förlag AB', '9'],
    ['Ekdal Event AB', '4'],
  ]
  const [on, setOn] = useState(true)
  return (
    <div className="overflow-hidden rounded-t-[15px] bg-[#f5f3ee] text-left max-sm:rounded-t-[13px]">
      {/* A fixed frame as theirs (620 px, 560 on a phone): the panel runs to its lower edge. */}
      <div className="grid h-[560px] sm:h-[620px] min-[900px]:grid-cols-[228px_1fr]">
        {/* As theirs: sections 16 px apart, 30 px rows 1 px apart, the open page on a warm wash. */}
        <aside className="hidden gap-4 py-3 pl-3.5 pr-3 text-[13px] min-[900px]:flex min-[900px]:flex-col">
          <p className="flex h-9 items-center gap-[9px] px-2 font-medium text-[#17140f]">
            <span className="grid h-4 w-4 place-items-center rounded-[4px] bg-[#1f4a3a] text-[8px] font-bold text-white">L</span>
            <span className="flex-1 truncate">Linvik Redovisning</span>
            <svg width="14" height="14" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" className="text-[#6c6965]"><path d="M3.5 4.5 6 2l2.5 2.5M3.5 7.5 6 10l2.5-2.5" /></svg>
          </p>
          <div>
            <p className="mb-1 px-2 text-[12px] font-medium leading-4 text-[#6c6965]">Byrå</p>
            <ul className="grid gap-px">
              {nav.map((t) => (
                <li key={t} className={`flex h-[30px] items-center gap-2 rounded-[6px] px-2 text-[#17140f] ${t === 'Automationer' ? 'bg-[rgb(120_96_56/0.1)] font-medium' : ''}`}>
                  <span className={t === 'Automationer' ? 'text-[#17140f]' : 'text-[#6c6965]'}>{NAV_ICONS[t]}</span>
                  <span className="flex-1 truncate">{t}</span>
                  {t === 'Klienter' && <small className="text-[12px] font-normal text-[#6c6965]">52</small>}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="mb-1 px-2 text-[12px] font-medium leading-4 text-[#6c6965]">Behöver åtgärd</p>
            <ul className="grid gap-px">
              {todo.map(([t, n]) => (
                <li key={t} className="flex h-[30px] items-center gap-2 rounded-[6px] px-2 text-[#17140f]">
                  <span className="grid h-4 w-4 flex-none place-items-center"><i className="h-[7px] w-[7px] rounded-full bg-[#d4930f]" /></span>
                  <span className="flex-1 truncate">{t}</span>
                  <small className="text-[12px] text-[#6c6965]">{n}</small>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="mb-1 px-2 text-[12px] font-medium leading-4 text-[#6c6965]">Inställningar</p>
            <ul className="grid gap-px text-[#17140f]">
              {['Teamet', 'Varumärke', 'Registrering'].map((t) => (
                <li key={t} className="flex h-[30px] items-center gap-2 rounded-[6px] px-2"><span className="text-[#6c6965]">{NAV_ICONS[t]}</span>{t}</li>
              ))}
            </ul>
          </div>
          <p className="mt-auto flex h-9 items-center gap-2 px-2 text-[13px] text-[#322e29]">
            <span className="grid h-6 w-6 place-items-center rounded-full bg-[#1f4d3a] text-[10px] font-semibold text-[#e9f2ea]">SL</span>
            Sara Lind
          </p>
        </aside>

        {/* As theirs: a white panel on a hairline ring, 10 px in from the frame beside the menu, filling it below 900 px. */}
        <div className="flex min-h-0 min-w-0 flex-col min-[900px]:pr-2.5 min-[900px]:pt-2.5">
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-t-[15px] bg-white shadow-[0_0_0_0.5px_rgb(28_24_18/0.07),0_1px_2px_rgb(28_24_18/0.04)] max-sm:rounded-t-[13px] min-[900px]:rounded-t-[12px]">
            <div className="flex flex-wrap items-center gap-2 border-b border-line bg-white px-4 py-3 text-[13px] md:px-6">
              <span className="text-muted">Automationer</span>
              <span className="text-muted opacity-50">/</span>
              <b className="font-medium">Bokföring efter byråns regler</b>
              <span className="ml-auto flex items-center gap-2 text-muted max-sm:hidden">
                Varje natt 03:00
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-label="Kör automationen varje natt"
                  onClick={() => setOn((v) => !v)}
                  className={`relative h-[18px] w-[30px] rounded-full transition-colors ${on ? 'bg-ink hover:bg-ink/85' : 'bg-black/15 hover:bg-black/25'}`}
                >
                  <span className={`absolute top-[2px] h-[14px] w-[14px] rounded-full bg-white transition-[left] ${on ? 'left-[14px]' : 'left-[2px]'}`} />
                </button>
              </span>
            </div>
            <div className="agency-canvas flex-1 px-4 py-10 max-sm:px-3 max-sm:pb-6 max-sm:pt-3.5 md:px-6">
              <AgencyCanvas />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function Hero() {
  return (
    <section className="pb-[72px] pt-[72px] lg:pt-[112px]">
      <div className="site-container">
        <div className="mx-auto max-w-[860px] text-center">
          <h1 id="byra-rubrik" className="h-display-xxl mx-auto max-w-[22ch] text-balance text-ink">
            Framtidens byrå{' '}<span className="block text-muted">byggs här.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-[56ch] text-[18px] leading-[1.55] text-ink-2 max-sm:text-[16.5px]">
            {BRAND.name} håller ihop allt om varje klient i ett och samma system. Agenterna tar grovjobbet säkert och snabbt. Konsulterna har sista ordet.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            <DarkLink label="Boka ett samtal" href="/boka?fran=byraer" />
            <GhostButton label="Se priset" href="#pris" big />
          </div>
          <ul className="mt-[26px] flex flex-wrap justify-center gap-x-[22px] gap-y-2 text-[14px] text-ink-2">
            <li className="inline-flex items-center gap-[7px]"><Check color="#1f8a4c" /> Öppen källkod</li>
            <li className="inline-flex items-center gap-[7px]"><Check color="#1f8a4c" /> Låst bokföring</li>
            <li className="inline-flex items-center gap-[7px]"><Check color="#1f8a4c" /> Flytten ingår</li>
          </ul>
          <p className="mt-[18px] text-[14px] text-muted">
            Behöver ert eget bolag en byrå?{' '}
            <Link href="/hitta-byra" className="whitespace-nowrap text-ink underline decoration-1 underline-offset-[3px] hover:opacity-70">Hitta en byrå</Link>
          </p>
        </div>

        <figure className="sky relative isolate mt-12 overflow-hidden px-3 pt-7 sm:mt-[72px] sm:rounded-[22px] sm:px-8 sm:pt-12 max-sm:-mx-4 min-[1101px]:px-6 min-[1101px]:pt-14">
          <Painting top />
          <div
            className="hero-window relative z-[1] !rounded-t-[24px] !rounded-b-none !border-0 !bg-white/[0.32] !p-2.5 !pb-0 !shadow-[inset_0_0_0_1px_rgb(255_255_255/0.55),0_40px_90px_-30px_rgb(16_24_48/0.5)] max-sm:!rounded-t-[18px] max-sm:!p-1.5 max-sm:!pb-0"
            role="group"
            aria-label="Byråns automationer: varje natt hämtas bankrader och underlag för alla klienter, byråns regler bokför det säkra och resten går till konsulterna."
          >
            <HeroWindow />
          </div>
        </figure>
      </div>
    </section>
  )
}

/* ---------- what the agency gains ---------- */

/** A field in the login picture: label above, value below. */
function LoginField({ label, value }: { label: string; value: string }) {
  return (
    <span className="flex flex-col gap-0.5 rounded-[7px] bg-white px-2.5 py-[7px] text-[12.5px] text-muted shadow-[inset_0_0_0_1px_rgb(26_20_16/0.12)]">
      <small className="text-[10.5px] text-muted">{label}</small>
      {value}
    </span>
  )
}

function LoginMock() {
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-white shadow-[0_18px_40px_-26px_rgb(26_20_16/0.28)]">
      <div className="flex items-center gap-[5px] border-b border-[rgb(26_20_16/0.07)] bg-paper px-3 py-2">
        <span className="h-2 w-2 rounded-full bg-[rgb(26_20_16/0.14)]" />
        <span className="h-2 w-2 rounded-full bg-[rgb(26_20_16/0.14)]" />
        <span className="h-2 w-2 rounded-full bg-[rgb(26_20_16/0.14)]" />
        <b className="mx-auto inline-flex items-center gap-[5px] rounded-md bg-white px-3 py-[3px] text-[11.5px] font-medium text-ink-2 shadow-[inset_0_0_0_1px_rgb(26_20_16/0.08)]">
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" className="text-muted">
            <rect x="5" y="11" width="14" height="9" rx="2" />
            <path d="M8 11V8a4 4 0 0 1 8 0v3" />
          </svg>
          app.erbyra.se
        </b>
      </div>
      {/* The form and, from 480 px, the agency's own colour with its logo beside it. */}
      <div className="grid min-h-[250px] grid-cols-1 min-[480px]:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="flex flex-col justify-center gap-2 px-5 pb-6 pt-[22px]">
          <p className="mb-2 flex items-center gap-[9px] text-[14px] font-semibold">
            <span className="grid h-5 w-5 place-items-center rounded-[5px] bg-[#2f5d4a] text-[10px] text-white">E</span>
            Er byrå
          </p>
          <p className="mb-0.5 text-[17px] font-semibold">Logga in</p>
          <LoginField label="E-postadress" value="namn@exempel.se" />
          <LoginField label="Lösenord" value="••••••••••" />
          <span className="inline-flex items-center justify-center rounded-[7px] bg-[#2f5d4a] px-3 py-2 text-[12.5px] font-medium text-white">Logga in</span>
          <span className="flex items-center gap-2.5 text-[11px] text-muted before:h-px before:flex-1 before:bg-[rgb(26_20_16/0.1)] after:h-px after:flex-1 after:bg-[rgb(26_20_16/0.1)]">eller</span>
          <span className="inline-flex items-center justify-center gap-[7px] rounded-[7px] bg-white px-3 py-2 text-[12.5px] font-medium shadow-[inset_0_0_0_1px_rgb(26_20_16/0.12)]">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <rect x="6.5" y="3" width="11" height="18" rx="2.5" />
              <path d="M10.5 17.5h3" />
            </svg>
            Logga in med BankID
          </span>
        </div>
        <div
          className="relative hidden flex-col items-center justify-center gap-1 overflow-hidden p-5 text-center text-[#e9f2ea] min-[480px]:flex"
          style={{ background: 'radial-gradient(120% 80% at 20% 0, rgb(233 242 234 / 0.16), transparent 60%), radial-gradient(90% 70% at 100% 100%, rgb(0 0 0 / 0.18), transparent 60%), #2f5d4a' }}
        >
          <span className="mb-2.5 grid h-14 w-14 place-items-center rounded-2xl bg-white/15 text-[22px] font-semibold shadow-[0_0_0_1px_rgb(233_242_234/0.22),0_12px_28px_-10px_rgb(0_0_0/0.5)]">E</span>
          <p className="text-[13.5px] font-semibold leading-[1.25]">Er byrå</p>
          <p className="text-[11.5px] opacity-70">Bokföring, lön och bokslut</p>
        </div>
      </div>
    </div>
  )
}

function InboxMock() {
  const msgs = [
    ['Nytt Bolag AB', '10:32', 'Vi har ekonomin i bokföring.ai och låter vår egen AI sköta den. Nu söker vi en byrå som går igenom månaden och tar bokslutet.'],
    ['Kodbolag AB', 'Tis', 'Hej! Vi vill ha en byrå som jobbar i samma system som vi och förstår hur vi använder AI.'],
  ]
  // As theirs: the agency's inbox in the app's frame, the new mail marked with a blue dot, each mail
  // with who found the agency where and the first two lines of what they wrote.
  return (
    <div className="overflow-hidden rounded-[14px] border border-ink/[0.08] bg-white shadow-[0_1px_2px_rgb(26_20_16/0.04),0_24px_48px_-28px_rgb(26_20_16/0.3)]">
      <p className="flex items-center gap-[7px] border-b border-ink/[0.06] bg-[#fbfaf8] px-4 py-[11px] text-[12.5px] font-medium leading-[1.2] text-ink-2">
        <span className="grid h-4 w-4 place-items-center rounded-[4px] bg-[#1f4a3a] text-[8px] font-bold text-white">E</span>
        Er byrå
        <span className="font-normal text-muted before:mr-[7px] before:text-ink/25 before:content-['/']">Inkorg</span>
      </p>
      <ul>
        {msgs.map(([from, time, text], i) => (
          <li key={from} className="relative grid gap-[3px] border-t border-ink/[0.06] py-3.5 pl-[30px] pr-[18px] first:border-t-0">
            {i === 0 && <span aria-hidden className="absolute left-[13px] top-5 h-[7px] w-[7px] rounded-full bg-[#2563eb]" />}
            <span className="flex items-baseline justify-between gap-3 text-[13.5px] text-ink">
              <b className={i === 0 ? 'font-semibold' : 'font-medium'}>{from}</b>
              <span className="flex-none text-[12px] text-muted">{time}</span>
            </span>
            <span className="text-[13px] text-ink">{from} hittade er via {BRAND.name}</span>
            <span className="line-clamp-2 text-[13px] leading-[1.45] text-muted">{text}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function ValueCard({
  title,
  text,
  children,
  link,
  mirror = false,
  dark = false,
}: {
  title: string
  text: string
  children: React.ReactNode
  link?: [string, string]
  /** Picture on the left, text on the right. */
  mirror?: boolean
  /** On the dark ground. */
  dark?: boolean
}) {
  return (
    <li
      className={`flex min-w-0 flex-col rounded-[18px] border min-[900px]:grid ${
        mirror ? 'min-[900px]:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]' : 'min-[900px]:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]'
      } ${dark ? 'border-transparent bg-ink' : 'border-line bg-[#fbfaf8]'}`}
    >
      <div className={`px-7 pt-[26px] max-[639px]:px-5 max-[639px]:pt-[22px] min-[900px]:self-center min-[900px]:px-11 min-[900px]:py-10 ${mirror ? 'min-[900px]:order-2' : ''}`}>
        <h3
          className={`serif text-[21px] leading-[1.25] tracking-[-0.01em] max-[639px]:text-[19px] min-[900px]:text-[clamp(1.75rem,1.6vw+0.9rem,2.4rem)] min-[900px]:leading-[1.12] min-[900px]:tracking-[-0.015em] ${
            dark ? 'text-paper' : 'text-ink'
          }`}
        >
          {title}
        </h3>
        <p className={`mt-1.5 max-w-[44ch] text-[16px] leading-[1.5] min-[900px]:mt-3 min-[900px]:max-w-[30ch] min-[900px]:text-[18px] ${dark ? 'text-panel-muted' : 'text-muted'}`}>{text}</p>
        {link && (
          <Link
            href={link[1]}
            className={`tap mt-3 inline-block text-[15px] font-medium underline underline-offset-[3px] transition-[text-decoration-color] hover:decoration-current ${
              dark ? 'text-[#f4f1ea] decoration-[#f4f1ea]/25' : 'text-ink decoration-ink/25'
            }`}
          >
            {link[0]} <span aria-hidden>→</span>
          </Link>
        )}
      </div>
      <div
        className={`mx-3 mb-3 mt-[22px] flex flex-1 items-center justify-center rounded-xl px-6 py-7 max-[639px]:mx-2 max-[639px]:mb-2 max-[639px]:mt-[18px] max-[639px]:px-3 max-[639px]:py-5 min-[900px]:m-3 min-[900px]:px-10 min-[900px]:py-9 ${
          dark ? '' : 'bg-bg-soft'
        }`}
      >
        <div className="w-full max-w-[500px] min-[900px]:max-w-[600px]">{children}</div>
      </div>
    </li>
  )
}

function Value() {
  return (
    <section className="pb-[72px] pt-[72px] lg:pb-24 lg:pt-20">
      <Container>
        <SectionHead
          eyebrow="Det byrån vinner"
          title="Kom närmare era klienter."
          side="Rutinarbetet sköter sig själv i allt högre grad. Konsulternas tid går då till råd och till relationen med klienten. Den relationen ska tillhöra byrån."
        />
        <ul className="mt-10 grid grid-cols-1 gap-3">
          <ValueCard title="Allt i ett system." text="Många byråer har ett program för varje del av jobbet. Här ligger allt i samma bas, från verifikatet till årsredovisningen. Saknas något bygger ni det via API och MCP.">
            <Overview />
          </ValueCard>
          <ValueCard mirror title="Er logga, er domän." text="Klienterna loggar in hos er, under byråns namn och i byråns färger. Ni sätter egen domän, logga och typsnitt.">
            <LoginMock />
          </ValueCard>
          <ValueCard dark title="Bli byrån som AI-bolagen hittar." text={`Allt fler bolag sköter ekonomin i ${BRAND.name} med egen AI. De söker en byrå som jobbar på samma sätt som de gör.`}>
            <InboxMock />
          </ValueCard>
          <ValueCard mirror title="Ta med hela portföljen." text="Varje klient flyttar med all sin historik. Flytten ingår i priset." link={['Så fungerar flytten', '/byraer/flytt']}>
            <MoveBox fill />
          </ValueCard>
        </ul>
      </Container>
    </section>
  )
}

/* ---------- program ---------- */

/** A small dark button for an internal page, without an arrow (their primary small button). */
function DarkSmall({ label, href }: { label: string; href: string }) {
  return (
    <Link
      href={href}
      className="press ring-ui inline-flex h-8 items-center rounded-md bg-[rgb(28_24_18/0.88)] px-3 text-[13px] font-medium tracking-[-0.003em] text-[#fcfcfc] transition hover:bg-[rgb(28_24_18/0.8)] pointer-coarse:min-h-10"
    >
      {label}
    </Link>
  )
}

/** Outlined blue tag: a plan with few places. */
function FewPlaces({ className = '' }: { className?: string }) {
  return <span className={`rounded-md border border-accent/35 px-[9px] py-0.5 text-[12px] font-medium leading-[18px] text-accent ${className}`}>Få platser</span>
}

type ListIconName = 'house' | 'mail' | 'calendar' | 'rows' | 'person' | 'chat' | 'cap' | 'swap' | 'pin' | 'spark' | 'tag'

/** 18 px line drawings for the programme's lists. */
function ListIcon({ name }: { name: ListIconName }) {
  const d: Record<ListIconName, React.ReactNode> = {
    house: <path d="M3.5 10.5 12 4l8.5 6.5M5.5 9v10.5h4.75v-5.5h3.5v5.5h4.75V9" />,
    mail: (
      <>
        <rect x="3" y="5.5" width="18" height="13" rx="2" />
        <path d="m3.8 7 8.2 6 8.2-6" />
      </>
    ),
    calendar: (
      <>
        <rect x="3.5" y="5" width="17" height="15" rx="2" />
        <path d="M3.5 9.5h17M8 3v4M16 3v4M8 13.5h2M14 13.5h2M8 16.5h2" />
      </>
    ),
    rows: <path d="M4 6.5h16M4 12h16M4 17.5h16" />,
    person: (
      <>
        <circle cx="12" cy="8" r="3.6" />
        <path d="M5 20c.7-3.6 3.5-5.6 7-5.6s6.3 2 7 5.6" />
      </>
    ),
    chat: <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 3.8V16A2.5 2.5 0 0 1 4 13.5v-7Z" />,
    cap: <path d="M2.5 9.5 12 5l9.5 4.5L12 14 2.5 9.5ZM6.5 11.5v4.2c1.4 1.5 3.4 2.3 5.5 2.3s4.1-.8 5.5-2.3v-4.2M21.5 9.5v5" />,
    swap: <path d="M4 8.5h14.5m0 0L15 5m3.5 3.5L15 12M20 15.5H5.5m0 0L9 12m-3.5 3.5L9 19" />,
    pin: (
      <>
        <path d="M12 20.5s6.5-5.6 6.5-10.6a6.5 6.5 0 0 0-13 0c0 5 6.5 10.6 6.5 10.6Z" />
        <circle cx="12" cy="10" r="2.3" />
      </>
    ),
    spark: <path d="M10 4.5l1.6 4.4 4.4 1.6-4.4 1.6L10 16.5l-1.6-4.4L4 10.5l4.4-1.6L10 4.5ZM17.5 14l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" />,
    tag: (
      <>
        <path d="M3.5 12.6V4.5a1 1 0 0 1 1-1h8.1l8 8a1.4 1.4 0 0 1 0 2l-7.1 7.1a1.4 1.4 0 0 1-2 0l-8-8Z" />
        <circle cx="8" cy="8" r="1.4" />
      </>
    ),
  }
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0 text-ink-2">
      {d[name]}
    </svg>
  )
}

function ProgramList({ items }: { items: [ListIconName, string][] }) {
  return (
    <ul className="mt-[26px] grid gap-[13px]">
      {items.map(([icon, s]) => (
        <li key={s} className="flex items-center gap-[11px] text-[15.5px] leading-[1.5]">
          <ListIcon name={icon} />
          {s}
        </li>
      ))}
    </ul>
  )
}

const cardName = 'serif text-[clamp(1.6rem,1.4vw+0.9rem,2.1rem)] leading-[1.1] tracking-[-0.02em]'

function Program() {
  const self: [ListIconName, string][] = [
    ['house', 'Gratis byråkonto'],
    ['mail', 'Support via e-post'],
    ['calendar', 'Gemensam AI-utbildning'],
    ['rows', 'Alla klienter i en översikt'],
  ]
  const native: [ListIconName, string][] = [
    ['person', 'En egen kontaktperson'],
    ['chat', 'En egen kanal till vårt team'],
    ['cap', 'AI-utbildning för hela byrån'],
    ['swap', 'Vi tar hand om flytten'],
    ['pin', 'Plats i Hitta en byrå'],
    ['spark', 'Nya funktioner först'],
    ['tag', 'Halva priset: 99 kr per klient'],
  ]
  return (
    <section id="program" className="scroll-mt-20 pb-24 pt-[72px]">
      <Container>
        <SectionHead
          eyebrow="AI-native byrå"
          title="Vi bygger AI-byrån tillsammans med er."
          side="Ett program för byråer som vill jobba med AI på riktigt. Vi sköter flytten och utbildar teamet, och vi stöttar er ända tills arbetssättet är vardag. Vi tar in några byråer åt gången."
        />
        {/* From 900 px the programme card lies over the edge of the do-it-yourself card. */}
        <div className="mt-10 grid gap-3.5 min-[900px]:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] min-[900px]:items-center min-[900px]:gap-0">
          <div className="flex flex-col rounded-[18px] border border-line bg-[#fbfaf8] px-[30px] pb-8 pt-[30px] min-[900px]:-mr-6 min-[900px]:min-h-[440px] min-[900px]:pr-[54px]">
            <h3 className={cardName}>Kom igång själv</h3>
            <p className="mt-1.5 text-[15px] text-muted">I er egen takt, på egen hand.</p>
            <ProgramList items={self} />
            <div className="mt-auto pt-[30px]">
              <GhostButton label="Kom igång" href={appLink('/register')} />
            </div>
          </div>

          <div className="flex flex-col rounded-[18px] border border-line bg-[#fbfaf8] px-[30px] pb-8 pt-[30px] min-[900px]:relative min-[900px]:z-[1] min-[900px]:grid min-[900px]:min-h-[500px] min-[900px]:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)] min-[900px]:gap-7 min-[900px]:bg-white min-[900px]:shadow-[0_30px_60px_-36px_rgb(26_20_16/0.35)]">
            <div className="flex flex-col">
              <h3 className={cardName}>AI-native byrå</h3>
              <p className="mt-1.5 text-[15px] text-muted">Personligt stöd i varje steg.</p>
              <FewPlaces className="mt-3.5 self-start" />
              <ProgramList items={native} />
              <div className="mt-auto pt-[30px]">
                <DarkSmall label="Ansök om en plats" href="/boka" />
              </div>
            </div>

            {/* How the agency shows in Hitta en byrå: a picture, from 900 px. */}
            <div aria-hidden className="hidden flex-col justify-center gap-3 rounded-[14px] bg-[#f4f3f0] p-[22px] min-[900px]:flex">
              <p className="text-[12px] font-medium text-muted">Hitta en byrå</p>
              <div className="rounded-xl bg-white p-4 shadow-[0_0_0_1px_rgb(26_20_16/0.06),0_10px_24px_-16px_rgb(26_20_16/0.3)]">
                <div className="flex items-center gap-2.5">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[9px] bg-[#2f5d4a] text-[13px] font-semibold text-white">E</span>
                  <span className="flex min-w-0 flex-col text-[12.5px] text-muted">
                    <b className="truncate text-[14px] font-medium text-ink">Er byrå</b>
                    Er ort · Hela Sverige
                  </span>
                </div>
                <span className="mt-2.5 inline-flex items-center gap-[5px] rounded-md bg-accent/[0.08] py-0.5 pl-1.5 pr-2 text-[12px] font-medium leading-[18px] text-[#3466d4]">
                  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M10 4.5l1.6 4.4 4.4 1.6-4.4 1.6L10 16.5l-1.6-4.4L4 10.5l4.4-1.6L10 4.5Z" />
                  </svg>
                  AI-native byrå
                </span>
                <p className="mt-2.5 text-[13px] leading-[1.45] text-ink-2">
                  Vi sköter ekonomin åt AI-drivna bolag, med bokföring, lön och bokslut, och går igenom allt agenterna har gjort.
                </p>
              </div>
              <div className="rounded-xl bg-white p-4 opacity-55 shadow-[0_0_0_1px_rgb(26_20_16/0.06),0_10px_24px_-16px_rgb(26_20_16/0.3)]">
                <div className="flex items-center gap-2.5">
                  <span className="h-8 w-8 shrink-0 rounded-[9px] bg-[rgb(26_20_16/0.08)]" />
                  <span className="flex min-w-0 flex-col text-[12.5px] text-muted">
                    <b className="truncate text-[14px] font-medium text-ink">En annan byrå</b>
                    Annan ort
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Container>
    </section>
  )
}

/* ---------- pricing ---------- */

type Plan = {
  name: string
  tag: string
  price: string
  unit?: string
  badge?: string
  note?: string
  cta: React.ReactNode
  size: string
  lead?: string
  items: string[]
  featured?: boolean
}

const PLANS: Plan[] = [
  {
    name: 'Start',
    tag: 'Börja i er egen takt.',
    price: '199',
    unit: 'kr i månaden per löpande klient',
    note: 'Inget minsta antal klienter.',
    cta: <GhostButton label="Kom igång" href={appLink('/register')} />,
    size: '1–19 klienter',
    items: ['Gratis byråkonto', 'Egen domän och white label', 'Flytten ingår', 'Årskunder utan kostnad'],
  },
  {
    name: 'AI-native byrå',
    tag: 'För byråer som satsar på AI.',
    price: '99',
    unit: 'kr i månaden per löpande klient',
    badge: '50 % rabatt',
    note: 'Första året, sedan 149 kr.',
    cta: <DarkSmall label="Ansök om en plats" href="/boka" />,
    size: '20+ klienter',
    lead: 'Allt från Start, plus',
    items: ['En egen kontaktperson', 'AI-utbildning för byrån', 'Vi tar hand om flytten', 'Plats i Hitta en byrå', 'Nya funktioner först'],
    featured: true,
  },
  {
    name: 'Enterprise',
    tag: 'För större byråer med många klienter.',
    price: 'Offert',
    cta: <GhostButton label="Boka ett samtal" href="/boka" />,
    size: '100+ klienter',
    lead: 'Allt från AI-native byrå, plus',
    items: ['Vi flyttar och utbildar hos er', 'Avtal efter era volymer', 'Utbildning av all personal'],
  },
  {
    name: 'Plattform',
    tag: `För byråer som bygger egen teknik på ${BRAND.name}.`,
    price: 'Offert',
    cta: <GhostButton label="Boka ett samtal" href="/boka" />,
    size: '100+ klienter',
    lead: 'Allt från Enterprise, plus',
    items: ['Moduler som ni bygger på API och MCP', 'Drift på egen server, i det land ni väljer'],
  },
]

/** The plans' check: blue, 15 px. */
function PlanCheck() {
  return (
    <svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="mt-0.5 shrink-0 text-accent">
      <path d="M3.4 8.4l3 3L12.6 4.6" />
    </svg>
  )
}

function Pricing() {
  return (
    <section id="pris" className="scroll-mt-20 pb-24 pt-[72px]">
      <Container>
        <SectionHead eyebrow="Priser" title="Ni betalar per klient." side="Fyra planer som följer byrån, från den första klienten till egna verktyg ovanpå systemet." />
        {/* Separate cards on a phone; from 900 px one table of four columns whose rows line up (subgrid). */}
        <div className="mt-10 grid gap-3 min-[900px]:grid-cols-4 min-[900px]:grid-rows-[repeat(5,auto)] min-[900px]:gap-0 min-[900px]:overflow-hidden min-[900px]:rounded-[18px] min-[900px]:border min-[900px]:border-line min-[900px]:bg-white">
          {PLANS.map((p, i) => (
            <article
              key={p.name}
              className={`flex flex-col gap-[18px] rounded-[18px] border bg-white px-6 pb-7 pt-[26px] min-[900px]:row-span-5 min-[900px]:grid min-[900px]:grid-rows-subgrid min-[900px]:gap-x-0 min-[900px]:gap-y-[18px] min-[900px]:rounded-none min-[900px]:border-0 min-[900px]:border-l ${
                p.featured
                  ? 'relative border-accent/45 shadow-[0_18px_40px_-30px_rgb(37_99_235/0.5)] min-[900px]:bg-[#fcfdff] min-[900px]:shadow-[inset_0_0_0_1.5px_rgb(37_99_235/0.55)]'
                  : 'border-line'
              } ${i === 0 || PLANS[i - 1].featured ? 'min-[900px]:border-l-transparent' : ''}`}
            >
              <div className="flex flex-col items-start gap-1">
                <h3 className="serif text-[19px] leading-[1.05] tracking-[-0.01em]">{p.name}</h3>
                <p className="max-w-[28ch] text-[14px] leading-[1.45] text-muted">{p.tag}</p>
                {p.featured && <FewPlaces className="mt-2" />}
              </div>
              <div>
                <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span className="text-[clamp(2rem,2.6vw,2.5rem)] font-medium leading-none tracking-[-0.025em] tabular-nums">{p.price}</span>
                  {p.unit && <span className="max-w-[14ch] text-[12.5px] leading-[1.3] text-muted">{p.unit}</span>}
                  {p.badge && <span className="self-center whitespace-nowrap rounded-md bg-accent/10 px-2 py-0.5 text-[12px] font-medium leading-[18px] text-[#3466d4]">{p.badge}</span>}
                </p>
                {p.note && <p className="mt-2 text-[13px] leading-[1.45] text-muted">{p.note}</p>}
              </div>
              <div>{p.cta}</div>
              <p className="border-t border-[rgb(26_20_16/0.06)] pt-3.5 text-[13.5px]">{p.size}</p>
              <div>
                {p.lead && <p className="mb-2.5 text-[13px] text-muted">{p.lead}</p>}
                <ul className="grid gap-[9px]">
                  {p.items.map((it) => (
                    <li key={it} className="flex items-start gap-2 text-[14px] leading-[1.45]">
                      <PlanCheck />
                      {it}
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>
        <p className="mt-4 text-[13px] leading-[1.5] text-muted">
          I alla planer är årskunder gratis, och klienten betalar aldrig något till oss. Priserna är utan moms.
        </p>
        <ClientList />
      </Container>
    </section>
  )
}

/* ---------- build on top ---------- */

function Build() {
  const own: BuildItem[] = [
    ['system', 'Byråns verktyg', 'Egna listor och rapporter'],
    ['agent', 'Byråns agenter', 'Jobbar hos alla klienter'],
    ['rapport', 'Byråns system', 'CRM, tid och fakturering'],
  ]
  const core: BuildItem[] = [
    ['oversikt', 'Klientöversikten', 'Hela portföljen i ett anrop'],
    ['bok', 'Huvudboken', 'Varje klients bokföring'],
    ['betal', 'Betalningar', 'Läggs upp via API, godkänns med BankID'],
    ['sign', 'Signering', 'Dokument till BankID'],
    ['dok', 'Dokument', 'Avlästa och kopplade kvitton och fakturor'],
    ['kontroll', 'Kontroller', 'Mot banken och Skatteverket'],
    ['minne', 'Minne', 'Per klient'],
    ['kunskap', 'Kunskap', 'Svensk lag och byråns arbetssätt'],
  ]
  const points: [string, string][] = [
    ['En nyckel, alla klienter.', 'Nyckeln når varje klient ni har tillgång till, eller bara de ni väljer ut.'],
    ['Samma rutiner överallt.', 'Byråns rutiner skrivs ned en gång och följs sedan av agenterna hos alla klienter.'],
    ['Konsulten har sista ordet.', 'Inget som en agent skriver via MCP bokförs innan en konsult har sagt ja.'],
  ]
  return (
    <section className="pb-24 pt-[72px]">
      <Container>
        <SectionHead
          eyebrow="För den tekniska byrån"
          title="Bygg era egna verktyg på vår grund."
          side="Vi sköter det tunga under ytan: huvudboken, kopplingarna och kontrollerna. Ni bygger det som klienterna möter, och era agenter arbetar hos alla klienter samtidigt."
          link={['Läs API-dokumentationen', '/docs/api']}
        />
        <BuildDiagram ownLabel="Byråns eget" own={own} core={core} points={points} />
      </Container>
    </section>
  )
}

/* ---------- big number, trust ---------- */

function BigNumber() {
  return <ProofBand number="0 kr" line="för att flytta in hela portföljen." />
}

function Trust() {
  return (
    <TrustColumns
      heading="Öppen kod, låsta böcker, er data"
      cols={[
        {
          label: 'Koden',
          title: 'Öppen källkod',
          text: (
            <>
              Hela systemet ligger öppet under <span className="whitespace-nowrap">AGPL-3.0</span>. Byrån kan läsa varje rad och köra det på egen server.
            </>
          ),
          more: <TrustLink href="/sakerhet">Läs om säkerheten</TrustLink>,
        },
        { label: 'Bokföringen', title: 'Låst när den är bokförd', text: 'Verifikat får löpande nummer och ändras aldrig utan spår. Varje rättelse loggas med vem och när, som lagen kräver.' },
        { label: 'Klienternas data', title: 'Ut när ni vill', text: 'SIE-fil och hela arkivet för varje klient, när som helst och utan avgift.' },
      ]}
    />
  )
}

/* ---------- contact ---------- */

export default function Byraer() {
  // Links such as /byraer#pris land here after the router has scrolled to the top.
  useEffect(() => {
    const id = window.location.hash.slice(1)
    if (!id || keepsPlace()) return
    const t = setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }), 60)
    return () => clearTimeout(t)
  }, [])

  return (
    <main>
      <Hero />
      <Value />
      <Program />
      <Pricing />
      <Build />
      <BigNumber />
      <Trust />
      <ContactBand
        title="Berätta om er portfölj."
        text="Skicka storlek och upplägg, så återkommer vi med ett förslag på pris och en plan för flytten."
        subject={`${BRAND.name} för byråer`}
        body={(email) => `Hej!\n\nVi är en byrå och vill veta mer om ${BRAND.name}.\nNi når mig på ${email}.\n\nAntal klienter:\nSystem i dag:\n`}
        from="byraer"
        fade
      />
    </main>
  )
}
