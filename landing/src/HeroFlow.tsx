import { useCallback, useRef, type ReactNode } from 'react'
import { Link, BRAND, PauseButton, num } from './ui'
import HeroCard, { type CardJob } from './HeroPanel'
import { boxIn, clamp01, useScene, type Scene } from './scene'

// The hero picture, as theirs since 17 Dec: what comes in (left, or a row on top when the
// picture is stacked), the agents and the company card where the work is prepared and
// approved (middle), and where the result goes (right, or a row at the bottom). One job at
// a time: its sources light, the agent prepares it row by row, a person approves it, and
// it reaches its place. Only what works in bokföring.ai today is shown: files and photos
// come in, and what goes out is a report or a file the company takes on itself (the
// connections to Skatteverket, Bolagsverket and the banks are not here yet).

const svg = { width: 16, height: 16, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const

/** A square with a mark in it: a colour of its own, or a quiet one drawn in lines. */
function Tile({ children, bg, ring = false }: { children: ReactNode; bg?: string; ring?: boolean }) {
  return (
    <span className="flow-tile" data-line={bg ? undefined : '1'} data-ring={ring ? '1' : undefined} style={bg ? { background: bg } : undefined}>
      {children}
    </span>
  )
}

const BankGlyph = () => <svg {...svg} stroke="#fff"><path d="M2.5 6.2 8 3l5.5 3.2M4 7v4.6M8 7v4.6M12 7v4.6M2.4 13.2h11.2" /></svg>
const AuthorityGlyph = () => <svg {...svg}><path d="M2 6.2 8 2.6l6 3.6M3.4 6.6v5.4M6.4 6.6v5.4M9.6 6.6v5.4M12.6 6.6v5.4M1.8 13.6h12.4" /></svg>
const PersonGlyph = () => <svg {...svg}><circle cx="8" cy="5.4" r="2.6" /><path d="M2.8 13.8c.6-2.7 2.7-4.2 5.2-4.2s4.6 1.5 5.2 4.2" /></svg>

type Source = { name: string; what: string; icon: ReactNode }
const SOURCES: Source[] = [
  { name: 'Bankfil', what: 'Transaktioner', icon: <Tile bg="#0f3d2e"><BankGlyph /></Tile> },
  {
    name: 'PDF',
    what: 'Kvitton och fakturor',
    icon: (
      <Tile bg="#c8402f">
        <svg {...svg} stroke="#fff"><path d="M4 1.8h5.2L12 4.6v9.6H4zM9 1.8v3h3M5.9 8.2h4.2M5.9 10.6h4.2" /></svg>
      </Tile>
    ),
  },
  {
    // A card's own export (Mynt) is read as a bank file; the card connection is not here yet.
    name: 'Kortfil',
    what: 'Kortköp',
    icon: (
      <Tile bg="#1c1c1e">
        <svg {...svg} stroke="#fff"><path d="M4.6 2.6h8.2a1.5 1.5 0 0 1 1.5 1.5v6" /><rect x="1.8" y="5.2" width="10.6" height="7.8" rx="1.5" /><rect x="3.7" y="7.4" width="2.8" height="2.2" rx=".55" /></svg>
      </Tile>
    ),
  },
  {
    name: 'SIE-fil',
    what: 'Historik',
    icon: (
      <Tile bg="#e8b44c">
        <svg {...svg} stroke="#3a2608"><path d="M4 1.8h5.4L12 4.4v9.8H4zM9.2 1.8v2.8H12M8 7.2v4.4M6.2 9.8 8 11.6l1.8-1.8" /></svg>
      </Tile>
    ),
  },
  {
    name: 'Shopify',
    what: 'Försäljning',
    icon: (
      <Tile bg="#95bf47">
        <svg {...svg} stroke="#fff" strokeWidth={1.5}><path d="M3.4 5.4h9.2l-.8 8.2H4.2zM5.9 5.4V4.2a2.1 2.1 0 0 1 4.2 0v1.2" /></svg>
      </Tile>
    ),
  },
]

/** The marks on "Alla kopplingar": more that comes in by file or by its own keys (more banks first, as theirs). */
const MORE = [
  { bg: '#ee7023', glyph: <svg {...svg} stroke="#fff" strokeWidth={1.6}><path d="M2.5 6.2 8 3l5.5 3.2M4 7v4.6M8 7v4.6M12 7v4.6M2.4 13.2h11.2" /></svg> },
  { bg: '#1d6f42', glyph: <svg {...svg} stroke="#fff" strokeWidth={1.6}><rect x="3" y="2.6" width="10" height="10.8" rx="1.2" /><path d="M3 6.4h10M3 10h10M7.6 2.6v10.8" /></svg> },
  { bg: '#1a1410', glyph: <svg {...svg} stroke="#fff" strokeWidth={1.6}><path d="M6 4.6 2.6 8 6 11.4M10 4.6 13.4 8 10 11.4" /></svg> },
]

type Agent = { name: string; tile: ReactNode; link?: string }
const AGENTS: Agent[] = [
  {
    name: 'Claude',
    tile: (
      <span className="flow-agent-tile" style={{ background: '#d97757' }}>
        <svg {...svg} stroke="#fff" strokeWidth={1.7}><path d="M8 1.9v12.2M1.9 8h12.2M3.7 3.7l8.6 8.6M12.3 3.7l-8.6 8.6" /></svg>
      </span>
    ),
  },
  {
    name: 'ChatGPT',
    tile: (
      <span className="flow-agent-tile" style={{ background: '#10a37f' }}>
        <svg {...svg} stroke="#fff" strokeWidth={1.5}><circle cx="8" cy="8" r="2.3" /><path d="M8 2.3a3 3 0 0 1 3 3M13.7 8a3 3 0 0 1-3 3M8 13.7a3 3 0 0 1-3-3M2.3 8a3 3 0 0 1 3-3" /></svg>
      </span>
    ),
  },
  {
    name: 'Andra agenter',
    link: '/ai-assistenter',
    tile: (
      <span className="flow-agent-tile" data-more="1">
        <span className="flow-agent-four" aria-hidden>
          <svg viewBox="0 0 16 16"><path d="M8 1.5c.5 3.4 3.1 6 6.5 6.5-3.4.5-6 3.1-6.5 6.5-.5-3.4-3.1-6-6.5-6.5 3.4-.5 6-3.1 6.5-6.5z" fill="#4f7cf7" /></svg>
          <svg viewBox="0 0 16 16"><circle cx="8" cy="8" r="5.6" fill="none" stroke="#1a1410" strokeWidth="1.8" /><path d="M4.4 11.6 11.6 4.4" stroke="#1a1410" strokeWidth="1.8" strokeLinecap="round" /></svg>
          <svg viewBox="0 0 16 16"><path d="M8 1.8 13.4 5v6L8 14.2 2.6 11V5z" fill="#1a1410" /><path d="M2.6 5 8 8.2 13.4 5M8 8.2v6" fill="none" stroke="#fff" strokeWidth="1.1" /></svg>
          <svg viewBox="0 0 16 16"><path d="M8 2.2l1.6 4.2L14 8l-4.4 1.6L8 13.8 6.4 9.6 2 8l4.4-1.6z" fill="#8b5cf6" /></svg>
        </span>
      </span>
    ),
  },
]

type Job = CardJob & {
  /** Where the result goes, and what it is there. */
  to: string
  what: string
  icon: ReactNode
  /** On its way, and when it is there (the line under the picture, and the place's own line). */
  way: string
  there: string
  /** The sources it is made from, and the agent that prepares it. */
  from: number[]
  agent: number
  parts: [string, string, string, string]
  button: string
  pressed: string
}

const JOBS: Job[] = [
  {
    to: 'Skatteverket',
    what: 'Moms',
    icon: <Tile><AuthorityGlyph /></Tile>,
    way: 'Momsen för Skatteverket',
    there: 'Momsen klar att lämna in',
    from: [0, 2, 4],
    agent: 0,
    title: 'Moms',
    amount: `${num(48210)} kr`,
    doing: 'Claude förbereder',
    done: 'Förberedd av Claude',
    parts: ['Kvartalets alla köp', 'Moms per kvartal', 'Momsreglerna', 'Stämmer mot banken'],
    button: 'Godkänn',
    pressed: 'Godkänt',
  },
  {
    to: 'Bolagsverket',
    what: 'Årsredovisning',
    icon: (
      <Tile ring>
        <svg {...svg} stroke="#1d4f91"><rect x="3.2" y="2" width="9.6" height="12" rx="1.4" /><path d="M5.6 5.4h4.8M5.6 8h4.8M5.6 10.6h2.6" /></svg>
      </Tile>
    ),
    way: 'Årsredovisningen för Bolagsverket',
    there: 'Klar att skriva under',
    from: [0, 1, 2, 3, 4],
    agent: 1,
    title: 'Årsredovisning',
    doing: 'ChatGPT förbereder',
    done: 'Förberedd av ChatGPT',
    parts: ['Hela årets verifikat', 'Fjolårets bokslut', 'K2-reglerna', 'Balansen går ihop'],
    button: 'Godkänn',
    pressed: 'Godkänt',
  },
  {
    to: 'Banken',
    what: 'Betalfil',
    icon: <Tile bg="#0f3d2e"><BankGlyph /></Tile>,
    way: 'Betalfil till banken',
    there: 'Betalfilen klar',
    from: [1],
    agent: 0,
    title: 'Leverantörsfaktura',
    amount: `${num(12400)} kr`,
    doing: 'Claude förbereder',
    done: 'Förberedd av Claude',
    parts: ['Deras tidigare fakturor', `Fråga över ${num(10000)} kr`, 'Konto och moms', 'Inte betald förut'],
    button: 'Godkänn',
    pressed: 'Godkänt',
  },
  {
    to: 'Byrå eller revisor',
    what: 'Bokföring',
    icon: <Tile><PersonGlyph /></Tile>,
    way: 'Kvittot till bokföringen',
    there: 'Kvittot bokfört',
    from: [0, 1],
    agent: 2,
    title: 'Kvitto',
    amount: `${num(486)} kr`,
    doing: 'Er agent förbereder',
    done: 'Förberett av er agent',
    parts: ['Köpet på kontoutdraget', 'Kontot från förra gången', 'Vad kvittot ska visa', 'Beloppet stämmer'],
    button: 'Godkänn',
    pressed: 'Godkänt',
  },
]

// One job's time, as theirs: the sources light at once, the agent works from 1.05 s (each row
// read 0.56 s apart from 1.75 s), the press is ready at 3.99 s, held at 4.74 s and done at
// 4.99 s; the result travels from 5.24 s and is there at 6.33 s.
const JOB = 7600
const WORK_FROM = 1050
const READY = 3990
const PRESSING = 4740
const DONE = 4990
const OUT_FROM = 5240
const THERE = 6330

/** Smooth start and end, for a light along a line. */
const smooth = (a: number) => a * a * (3 - 2 * a)

type Line = { base: SVGPathElement; light: SVGPathElement }
type State = {
  root: HTMLElement
  svg: SVGSVGElement
  sources: HTMLElement
  mid: HTMLElement
  card: HTMLElement
  srcRows: HTMLElement[]
  agents: HTMLElement[]
  dests: HTMLElement[]
  destText: HTMLElement[]
  sheets: HTMLElement[]
  parts: HTMLElement[]
  partText: HTMLElement[]
  before: HTMLElement
  after: HTMLElement
  status: HTMLElement
  statusText: HTMLElement
  linesIn: Line[]
  linesAgent: Line[]
  linesOut: Line[]
}

const one = (root: Element, k: string) => root.querySelector(`[data-k="${k}"]`) as HTMLElement
const all = (root: Element, k: string) => Array.from(root.querySelectorAll(`[data-k="${k}"]`)) as HTMLElement[]
const lines = (root: Element, k: string): Line[] =>
  all(root, k).map((g) => ({ base: g.children[0] as SVGPathElement, light: g.children[1] as SVGPathElement }))

function setFlag(el: HTMLElement | undefined, name: string, on: boolean) {
  if (!el) return
  const v = on ? '1' : ''
  if (el.dataset[name] !== v) el.dataset[name] = v
}
function setText(el: HTMLElement | undefined, text: string) {
  if (el && el.textContent !== text) el.textContent = text
}
function setLine(line: Line | undefined, d: string) {
  if (!line) return
  line.base.setAttribute('d', d)
  line.light.setAttribute('d', d)
}
/** The light runs along its line from a = 0 to 1, and is gone before and after. */
function runLight(line: Line | undefined, a: number) {
  if (!line) return
  const on = a > 0 && a < 1
  const o = on ? '1' : '0'
  if (line.light.style.opacity !== o) line.light.style.opacity = o
  if (on) line.light.style.strokeDashoffset = (22 - 122 * smooth(a)).toFixed(2)
}

type Pt = { x: number; y: number }
const f = (n: number) => n.toFixed(1)
/** A soft S-curve downwards (stacked) or sideways (side by side). */
function down(a: Pt, b: Pt, bend = 0.6) {
  const k = (b.y - a.y) * bend
  return `M${f(a.x)} ${f(a.y)} C${f(a.x)} ${f(a.y + k)} ${f(b.x)} ${f(b.y - k)} ${f(b.x)} ${f(b.y)}`
}
function across(a: Pt, b: Pt) {
  const k = Math.max(20, (b.x - a.x) * 0.5)
  return `M${f(a.x)} ${f(a.y)} C${f(a.x + k)} ${f(a.y)} ${f(b.x - k)} ${f(b.y)} ${f(b.x)} ${f(b.y)}`
}

const FLOW: Scene<State> = {
  length: JOB * JOBS.length,
  still: 7300,
  prepare: (root) => ({
    root,
    svg: root.querySelector('svg[data-k="svg"]') as SVGSVGElement,
    sources: one(root, 'sources'),
    mid: one(root, 'mid'),
    card: one(root, 'card'),
    srcRows: all(root, 'src'),
    agents: all(root, 'agent'),
    dests: all(root, 'dest'),
    destText: all(root, 'dest-text'),
    sheets: all(root, 'sheet'),
    parts: all(root, 'part'),
    partText: all(root, 'part-text'),
    before: one(root, 'approve-before'),
    after: one(root, 'approve-after'),
    status: one(root, 'status'),
    statusText: one(root, 'status-text'),
    linesIn: lines(root, 'line-in'),
    linesAgent: lines(root, 'line-agent'),
    linesOut: lines(root, 'line-out'),
  }),
  measure: (s) => {
    const { root } = s
    s.svg.setAttribute('viewBox', `0 0 ${root.clientWidth} ${root.clientHeight}`)
    const src = boxIn(root, s.sources)
    const mid = boxIn(root, s.mid)
    const card = boxIn(root, s.card)
    const stacked = mid.t >= src.t + src.h - 2
    s.srcRows.forEach((row, i) => {
      const b = boxIn(root, row)
      setLine(
        s.linesIn[i],
        stacked
          ? down({ x: b.x, y: b.t + b.h + 5 }, { x: card.x + (i - 2) * 5, y: card.t })
          : across({ x: b.l + b.w, y: b.y }, { x: card.l, y: card.y }),
      )
    })
    s.agents.forEach((agent, i) => {
      if (stacked) return setLine(s.linesAgent[i], 'M0 0')
      const b = boxIn(root, agent.querySelector('.flow-agent-tile') ?? agent)
      const top = b.t + b.h + 6
      const x = card.x + (i - (s.agents.length - 1) / 2) * 14
      setLine(s.linesAgent[i], down({ x: b.x, y: top }, { x, y: card.t }, 0.55))
    })
    s.dests.forEach((dest, i) => {
      const b = boxIn(root, dest)
      setLine(
        s.linesOut[i],
        stacked
          ? down({ x: card.x + (i - 1.5) * 5, y: card.t + card.h }, { x: b.x, y: b.t - 6 })
          : across({ x: card.l + card.w, y: card.y }, { x: b.l, y: b.y }),
      )
    })
    // A window from the card docks beside it where there is room, over the column to its right.
    const frame = (root.parentElement ?? root).getBoundingClientRect()
    const c = s.card.getBoundingClientRect()
    const room = frame.right - 12 - (c.right + 16)
    const short = Math.max(0, 420 - room)
    const dock = !stacked && short <= 0.4 * c.width
    setFlag(s.card, 'dock', dock)
    if (dock) {
      s.card.style.setProperty('--dock-left', `${Math.round(c.width + 16 - short)}px`)
      s.card.style.setProperty('--dock-width', `${Math.round(Math.min(440, room + short))}px`)
    }
  },
  draw: (s, t, loops) => {
    const j = Math.min(JOBS.length - 1, Math.floor(t / JOB))
    const n = t - j * JOB
    const job = JOBS[j]
    // For the first moment of a job the last one stays as it ended (not before the very first).
    const carry = n < WORK_FROM && (j > 0 || loops > 0)
    const shown = carry ? (j + JOBS.length - 1) % JOBS.length : j
    const card = JOBS[shown]
    s.srcRows.forEach((row, i) => {
      const k = job.from.indexOf(i)
      runLight(s.linesIn[i], k < 0 ? 0 : clamp01((n - 200 - 90 * k) / 1200))
      setFlag(row, 'lit', k >= 0 && n < 1400)
      setFlag(row, 'now', k >= 0)
    })
    const working = n >= WORK_FROM && n < DONE
    setFlag(s.root, 'working', working)
    s.agents.forEach((agent, i) => {
      setFlag(agent, 'on', working && i === job.agent)
      runLight(s.linesAgent[i], i === job.agent ? clamp01((n - 1250) / 800) : 0)
    })
    s.sheets.forEach((sheet, i) => setFlag(sheet, 'on', i === shown))
    const state = carry || n >= DONE ? 'done' : n >= PRESSING ? 'pressing' : n >= READY ? 'ready' : 'working'
    if (s.card.dataset.state !== state) s.card.dataset.state = state
    setText(s.before, card.button)
    setText(s.after, card.pressed)
    s.parts.forEach((part, i) => {
      const from = 1750 + 560 * i
      const p = carry || n >= from + 560 ? 'done' : n >= from ? 'reading' : 'waiting'
      if (part.dataset.part !== p) part.dataset.part = p
      setText(s.partText[i], card.parts[i])
    })
    s.dests.forEach((dest, i) => {
      runLight(s.linesOut[i], i === j ? clamp01((n - OUT_FROM) / 1150) : 0)
      const there = i < j || (i === j && n >= THERE) || (j === 0 && loops > 0 && n < WORK_FROM)
      setFlag(dest, 'there', there)
      setFlag(dest, 'now', i === j)
      setFlag(dest, 'new', i === j && n >= THERE && n < THERE + 900)
      setText(s.destText[i], there ? JOBS[i].there : JOBS[i].what)
    })
    setFlag(s.status, 'done', carry || n >= THERE)
    setText(s.statusText, carry ? card.there : n >= THERE ? job.there : job.way)
  },
}

function Lines({ k, count }: { k: string; count: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <g key={k + i} data-k={k}>
          <path className="flow-path" d="M0 0" />
          <path className="flow-light" d="M0 0" pathLength={100} style={{ opacity: 0 }} />
        </g>
      ))}
    </>
  )
}

function Tick() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden>
      <path d="M3.8 8.4l2.7 2.7 5.7-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function Arrow() {
  return (
    <svg className="flow-arrow" viewBox="0 0 16 16" aria-hidden>
      <path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export default function HeroFlow() {
  const ref = useRef<HTMLDivElement>(null)
  const { paused, toggle, jump, hold } = useScene(ref, FLOW, 'flöde')
  // The scene's hold reads a ref, so the first one stays good for the card's whole life.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const onHold = useCallback((on: boolean) => hold(on), [])
  return (
    <div ref={ref} className="flow-scene">
      <svg data-k="svg" className="flow-links" aria-hidden>
        <Lines k="line-in" count={SOURCES.length} />
        <Lines k="line-agent" count={AGENTS.length} />
        <Lines k="line-out" count={JOBS.length} />
      </svg>
      <div className="flow-in">
        <h2 className="sr-only">Det som kommer in</h2>
        <ul data-k="sources" className="flow-sources">
          {SOURCES.map((r) => (
            <li key={r.name} data-k="src" className="flow-item">
              {r.icon}
              <span className="flow-item-text">
                <span className="flow-item-name">{r.name}</span>
                <span className="flow-item-what">{r.what}</span>
              </span>
            </li>
          ))}
        </ul>
        <Link href="/kopplingar" className="flow-all press">
          <span className="flow-all-marks" aria-hidden>
            {MORE.map((m, i) => (
              <span key={i} style={{ background: m.bg }}>{m.glyph}</span>
            ))}
          </span>
          <span className="flow-all-long">Alla kopplingar</span>
          <span className="flow-all-short" aria-hidden>Alla</span>
          <Arrow />
        </Link>
      </div>
      <div className="flow-work">
        <h2 className="sr-only">Agenterna gör jobbet</h2>
        <p className="sr-only">Er AI förbereder, {BRAND.name} kontrollerar och en person godkänner innan något går vidare.</p>
        <div data-k="mid" className="flow-mid">
          <ul className="flow-agents">
            {AGENTS.map((a) => (
              <li key={a.name}>
                {a.link ? (
                  <Link href={a.link} data-k="agent" data-link="1" className="flow-agent press">
                    {a.tile}
                    <span className="flow-agent-link">
                      {a.name}
                      <Arrow />
                    </span>
                  </Link>
                ) : (
                  <span data-k="agent" className="flow-agent">
                    {a.tile}
                    <span className="flow-agent-name">{a.name}</span>
                  </span>
                )}
              </li>
            ))}
          </ul>
          <HeroCard jobs={JOBS} firstParts={JOBS[0].parts} button={JOBS[0].button} pressed={JOBS[0].pressed} onHold={onHold} />
        </div>
      </div>
      <div className="flow-out">
        <h2 className="sr-only">Det som går vidare</h2>
        <ul className="flow-dests">
          {JOBS.map((job, i) => (
            <li key={job.to}>
              <button
                type="button"
                data-k="dest"
                className="flow-item flow-dest"
                aria-label={`${job.to}: ${job.what}. Visa hur det går till.`}
                onClick={() => jump(JOB * i, (i + 1) * JOB - 300)}
              >
                {job.icon}
                <span className="flow-item-text">
                  <span className="flow-item-name">{job.to}</span>
                  <span data-k="dest-text" className="flow-item-what">{job.what}</span>
                </span>
                <span className="flow-dest-tick" aria-hidden><Tick /></span>
              </button>
            </li>
          ))}
        </ul>
        <p data-k="status" className="flow-status" aria-hidden>
          <span className="flow-status-tick"><Tick /></span>
          <span data-k="status-text">{JOBS[0].way}</span>
        </p>
      </div>
      <PauseButton paused={paused} onToggle={toggle} className="flow-pause" />
    </div>
  )
}
