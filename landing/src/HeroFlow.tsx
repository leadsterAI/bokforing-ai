import { useRef, type ReactNode } from 'react'
import { Link, BRAND, PauseButton } from './ui'
import HeroPanel from './HeroPanel'
import { boxIn, clamp01, setOpacity, springEase, useScene, type Scene } from './scene'

// The hero picture: where the company's data comes from (left), the company
// in bokföring.ai (middle) and the AI that works in it (right). Blue lines join
// them, and one piece of work at a time travels along them.

const svg = { width: 16, height: 16, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const

const MailGlyph = () => (
  <svg {...svg}><rect x="1.8" y="3.5" width="12.4" height="9" rx="1.6" /><path d="M2.4 4.4 8 8.8l5.6-4.4" /></svg>
)
const AuthorityGlyph = () => (
  <svg {...svg}><path d="M2 6.2 8 2.6l6 3.6M3.4 6.6v5.4M6.4 6.6v5.4M9.6 6.6v5.4M12.6 6.6v5.4M1.8 13.6h12.4" /></svg>
)

/** A 32 px square with a mark in it. */
function IconBox({ children, bg, fg = '#fff', ring = false }: { children: ReactNode; bg?: string; fg?: string; ring?: boolean }) {
  return (
    <span
      className="grid h-8 w-8 flex-none place-items-center overflow-hidden rounded-lg text-[12px] font-semibold"
      style={{ background: bg ?? 'var(--color-bg-soft)', color: bg ? fg : 'var(--color-ink-2)', boxShadow: ring ? 'inset 0 0 0 1px rgb(26 20 16 / 0.1)' : bg ? 'inset 0 0 0 1px rgb(26 20 16 / 0.06)' : undefined }}
    >
      {children}
    </span>
  )
}

type Row = { group: number; name: string; status: string; icon: ReactNode }

const SOURCE_GROUPS = ['Bank', 'Myndigheter', 'Dokument', 'Försäljning']
const SOURCES: Row[] = [
  {
    group: 0,
    name: 'Banken',
    status: 'Konto ••• 2093 · synkad 06:40',
    icon: (
      <IconBox bg="#0f3d2e">
        <svg {...svg} stroke="#fff"><path d="M2.5 6.2 8 3l5.5 3.2M4 7v4.6M8 7v4.6M12 7v4.6M2.4 13.2h11.2" /></svg>
      </IconBox>
    ),
  },
  { group: 1, name: 'Skatteverket', status: 'Skattekonto · i går 22:14', icon: <IconBox><AuthorityGlyph /></IconBox> },
  {
    group: 1,
    name: 'Bolagsverket',
    status: 'Bolagsuppgifter · vid start',
    icon: (
      <IconBox bg="#fff" fg="#1d4f91" ring>
        <svg {...svg}><rect x="3.2" y="2" width="9.6" height="12" rx="1.4" /><path d="M5.6 5.4h4.8M5.6 8h4.8M5.6 10.6h2.6" /></svg>
      </IconBox>
    ),
  },
  { group: 2, name: 'Inkorgsadressen', status: '64 dokument i år', icon: <IconBox><MailGlyph /></IconBox> },
  {
    group: 2,
    name: 'Gmail',
    status: 'Fakturor och kvitton i mejlen',
    icon: (
      <IconBox bg="#fff" ring>
        <svg width="18" height="14" viewBox="0 0 18 14" aria-hidden>
          <path d="M1 3.2V12a1 1 0 0 0 1 1h2.6V6.4L9 9.6l4.4-3.2V13H16a1 1 0 0 0 1-1V3.2" fill="none" stroke="#ea4335" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M1 3.2 9 9l8-5.8" fill="none" stroke="#c5221f" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      </IconBox>
    ),
  },
  { group: 2, name: 'Kivra', status: 'Fakturor och brev till bolaget', icon: (
      // A letterbox with its flag up (drawn here, so the start page does not load every glyph).
      <IconBox bg="#70c42a">
        <svg viewBox="0 0 24 24" width="72%" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M3.2 20.4v-6.6a5 5 0 0 1 5-5h7.6a5 5 0 0 1 5 5v6.6z" />
          <path d="M8.2 8.8a5 5 0 0 1 5 5v6.6" />
          <path d="M16.4 13.6V3.4" />
          <path d="M16.4 3.4h3.6v3.2h-3.6z" fill="#fff" />
        </svg>
      </IconBox>
    ) },
  {
    group: 2,
    name: 'WhatsApp',
    status: 'Kvitton som bild',
    icon: (
      <IconBox bg="#25d366">
        <svg {...svg} stroke="#fff" strokeWidth={1.5}><path d="M3.1 12.9 3.8 10.4A5.4 5.4 0 1 1 5.9 12.3z" /></svg>
      </IconBox>
    ),
  },
  { group: 3, name: 'Stripe', status: 'Utbetalningar och avgifter', icon: (
      // A card with a stripe across it.
      <IconBox bg="#635bff">
        <svg viewBox="0 0 24 24" width="68%" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <rect x="2.8" y="5.6" width="18.4" height="12.8" rx="2.4" />
          <path d="M2.8 9.8h18.4" strokeWidth="2.4" />
          <path d="M6.4 14.6h4" />
        </svg>
      </IconBox>
    ) },
]

const AGENT_GROUPS = ['Din AI', BRAND.name]
const AGENTS: Row[] = [
  {
    group: 0,
    name: 'Claude',
    status: 'Kopplad',
    icon: (
      <IconBox bg="#d97757">
        <svg {...svg} stroke="#fff" strokeWidth={1.6}><path d="M8 2.2v11.6M2.2 8h11.6M3.9 3.9l8.2 8.2M12.1 3.9l-8.2 8.2" /></svg>
      </IconBox>
    ),
  },
  {
    group: 0,
    name: 'ChatGPT',
    status: 'Kopplad',
    icon: (
      <IconBox bg="#10a37f">
        <svg {...svg} stroke="#fff" strokeWidth={1.5}><circle cx="8" cy="8" r="2.4" /><path d="M8 2.4a3 3 0 0 1 3 3M13.6 8a3 3 0 0 1-3 3M8 13.6a3 3 0 0 1-3-3M2.4 8a3 3 0 0 1 3-3" /></svg>
      </IconBox>
    ),
  },
  { group: 1, name: 'Inbyggd agent', status: 'Frågar och förbereder', icon: <IconBox bg="#1a1410"><span className="text-[14px]">b</span></IconBox> },
]

// One piece of work at a time: from a source, through the company, to an agent.
const EVENTS: { from: number; to: number; doing: string }[] = [
  { from: 0, to: 0, doing: 'Läser bankraden' },
  { from: 1, to: 2, doing: 'Läser skattekontot' },
  { from: 4, to: 0, doing: 'Hittar kvittot till köpet' },
  { from: 5, to: 2, doing: 'Föreslår en kontering' },
  { from: 6, to: 0, doing: 'Frågar vad kvittot gällde' },
  { from: 3, to: 2, doing: 'Matchar fakturan mot banken' },
  { from: 7, to: 1, doing: 'Läser Stripe-utbetalningen' },
]
const STEP = 4600

type Pt = { x: number; y: number }
/** A soft S-curve between two points, sideways or (when stacked) downwards. */
function curve(a: Pt, b: Pt, down = false) {
  const f = (n: number) => n.toFixed(1)
  if (down) {
    const k = Math.max(24, 0.5 * Math.abs(b.y - a.y))
    return `M${f(a.x)} ${f(a.y)} C${f(a.x)} ${f(a.y + k)} ${f(b.x)} ${f(b.y - k)} ${f(b.x)} ${f(b.y)}`
  }
  const k = Math.max(36, 0.5 * Math.abs(b.x - a.x))
  return `M${f(a.x)} ${f(a.y)} C${f(a.x + k)} ${f(a.y)} ${f(b.x - k)} ${f(b.y)} ${f(b.x)} ${f(b.y)}`
}

type State = {
  root: HTMLElement
  svg: SVGSVGElement
  left: HTMLElement
  mid: HTMLElement
  right: HTMLElement
  leftRows: HTMLElement[]
  rightRows: HTMLElement[]
  rightStatus: HTMLElement[]
  kontext: HTMLElement | null
  pulse: SVGCircleElement
  leftPaths: SVGPathElement[]
  rightPaths: SVGPathElement[]
  leftLen: number[]
  rightLen: number[]
}

const q = (root: Element, k: string) => root.querySelector(`[data-k="${k}"]`) as HTMLElement
const qa = (root: Element, k: string) => Array.from(root.querySelectorAll(`[data-k="${k}"]`)) as HTMLElement[]
function setPath(root: Element, k: string, d: string) {
  root.querySelectorAll(`[data-k="${k}"], [data-k="${k}-glow"], [data-k="${k}-flow"]`).forEach((p) => p.setAttribute('d', d))
}

const FLOW: Scene<State> = {
  length: STEP * EVENTS.length,
  still: 4400,
  prepare: (root) => ({
    root,
    svg: root.querySelector('svg[data-k="svg"]') as SVGSVGElement,
    left: q(root, 'left'),
    mid: q(root, 'mid'),
    right: q(root, 'right'),
    leftRows: qa(root, 'lrow'),
    rightRows: qa(root, 'rrow'),
    rightStatus: qa(root, 'rstatus'),
    kontext: root.querySelector('[data-block="kontext"]') as HTMLElement | null,
    pulse: root.querySelector('[data-k="pulse"]') as SVGCircleElement,
    leftPaths: [],
    rightPaths: [],
    leftLen: [],
    rightLen: [],
  }),
  measure: (s) => {
    const { root } = s
    s.svg.setAttribute('viewBox', `0 0 ${root.clientWidth} ${root.clientHeight}`)
    const m = boxIn(root, s.mid)
    const l = boxIn(root, s.left)
    const r = boxIn(root, s.right)
    const stacked = m.t > l.t + l.h - 2
    if (stacked) {
      SOURCES.forEach((_, i) => {
        const o = (i - (SOURCES.length - 1) / 2) * 12
        setPath(root, `l${i}`, curve({ x: l.x + o, y: l.t + l.h + 2 }, { x: m.x + o, y: m.t }, true))
      })
      AGENTS.forEach((_, i) => {
        const o = (i - (AGENTS.length - 1) / 2) * 12
        setPath(root, `r${i}`, curve({ x: m.x + o, y: m.t + m.h }, { x: r.x + o, y: r.t - 2 }, true))
      })
    } else {
      SOURCES.forEach((_, i) => {
        const b = boxIn(root, s.leftRows[i])
        setPath(root, `l${i}`, curve({ x: b.l + b.w, y: b.y }, { x: m.l, y: m.y }))
      })
      AGENTS.forEach((_, i) => {
        const b = boxIn(root, s.rightRows[i])
        setPath(root, `r${i}`, curve({ x: m.l + m.w, y: m.y }, { x: b.l, y: b.y }))
      })
    }
    s.leftPaths = SOURCES.map((_, i) => root.querySelector(`[data-k="l${i}"]`) as SVGPathElement)
    s.rightPaths = AGENTS.map((_, i) => root.querySelector(`[data-k="r${i}"]`) as SVGPathElement)
    s.leftLen = s.leftPaths.map((p) => p.getTotalLength())
    s.rightLen = s.rightPaths.map((p) => p.getTotalLength())
  },
  draw: (s, t) => {
    const n = Math.floor(t / STEP) % EVENTS.length
    const e = t - n * STEP
    const { from, to, doing } = EVENTS[n]
    // The pulse: in from the source, over to the agent and back with the answer.
    let path: SVGPathElement | null = null
    let len = 0
    let p = -1
    let back = false
    if (e >= 300 && e < 1500) {
      path = s.leftPaths[from]; len = s.leftLen[from]; p = clamp01((e - 300) / 1200)
    } else if (e >= 1750 && e < 2600) {
      path = s.rightPaths[to]; len = s.rightLen[to]; p = clamp01((e - 1750) / 850); back = true
    } else if (e >= 2900 && e < 3800) {
      path = s.rightPaths[to]; len = s.rightLen[to]; p = clamp01((e - 2900) / 900)
    }
    if (path && p >= 0) {
      const k = springEase(p)
      const pt = path.getPointAtLength(len * (back ? 1 - k : k))
      s.pulse.setAttribute('cx', pt.x.toFixed(1))
      s.pulse.setAttribute('cy', pt.y.toFixed(1))
      setOpacity(s.pulse, Math.min(1, p * 5, (1 - p) * 5))
    } else setOpacity(s.pulse, 0)
    // The company's context lights up as something arrives and as the agent reads it.
    const lit = (e >= 1400 && e < 1950) || (e >= 2500 && e < 3050) ? '1' : ''
    if (s.kontext && s.kontext.dataset.new !== lit) s.kontext.dataset.new = lit
    s.rightRows.forEach((row, i) => {
      const v = i === to && e >= 3700 && e < 4450 ? '1' : ''
      if (row.dataset.new !== v) row.dataset.new = v
    })
    s.rightStatus.forEach((el, i) => {
      const busy = i === to && e >= 1600 && e < 4250
      const text = busy ? doing : AGENTS[i].status
      if (el.dataset.busy !== (busy ? '1' : '') || el.textContent !== text) {
        el.dataset.busy = busy ? '1' : ''
        el.textContent = text
      }
    })
  },
}

function Link3({ k }: { k: string }) {
  return (
    <g>
      <path data-k={`${k}-glow`} className="flow-glow" d="M0 0" />
      <path data-k={k} className="flow-line-base" d="M0 0" />
      <path data-k={`${k}-flow`} className="flow-dash" d="M0 0" />
    </g>
  )
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flow-group">
      <p className="flow-group-label">{label}</p>
      <ul className="flow-group-rows">{children}</ul>
    </div>
  )
}

function RowItem({ row, k, statusK }: { row: Row; k: string; statusK?: string }) {
  return (
    <li data-k={k} className="flow-row">
      {row.icon}
      <span className="flex min-w-0 flex-col gap-px">
        <span className="flow-row-name">{row.name}</span>
        <span data-k={statusK} className="flow-row-status">{row.status}</span>
      </span>
    </li>
  )
}

export default function HeroFlow() {
  const ref = useRef<HTMLDivElement>(null)
  const { paused, toggle } = useScene(ref, FLOW, 'flöde')
  return (
    <div ref={ref} className="flow-scene">
      <svg data-k="svg" className="flow-links" aria-hidden>
        {SOURCES.map((_, i) => <Link3 key={'l' + i} k={`l${i}`} />)}
        {AGENTS.map((_, i) => <Link3 key={'r' + i} k={`r${i}`} />)}
        <circle data-k="pulse" className="flow-pulse" r="3.5" cx="0" cy="0" style={{ opacity: 0 }} />
      </svg>
      <div data-k="left" className="flow-left">
        {SOURCE_GROUPS.map((g, gi) => (
          <Group key={g} label={g}>
            {SOURCES.filter((r) => r.group === gi).map((r) => <RowItem key={r.name} row={r} k="lrow" />)}
          </Group>
        ))}
        <Link href="/kopplingar" className="flow-all">
          Alla kopplingar <span aria-hidden>→</span>
        </Link>
      </div>
      <div data-k="mid" className="flow-mid">
        <HeroPanel />
      </div>
      <div data-k="right" className="flow-right">
        {AGENT_GROUPS.map((g, gi) => (
          <Group key={g} label={g}>
            {AGENTS.filter((r) => r.group === gi).map((r) => <RowItem key={r.name} row={r} k="rrow" statusK="rstatus" />)}
          </Group>
        ))}
      </div>
      <PauseButton paused={paused} onToggle={toggle} className="absolute bottom-0 right-0" />
    </div>
  )
}
