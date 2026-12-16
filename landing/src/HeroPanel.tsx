import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { BRAND } from './ui'
import { useKept, indexBelow } from './keepState'

// The hero's company card. Each row opens a window, as theirs: over the card at
// its own row while the picture is stacked, beside the card where there is room.
// Kontext is a graph to click through, Kontroller and Minne are short lists, and
// Kunskap holds folders that each open into their area.

const COMPANY = 'Ditt Bolag AB'

type RowKey = 'kontext' | 'kontroller' | 'minne' | 'kunskap'

const ROWS: { key: RowKey; title: string; text: string; wide: boolean }[] = [
  { key: 'kontext', title: 'Kontext', text: '4912 verifikat, 1311 bankrader, 86 dokument, 14 leverantörer', wide: true },
  { key: 'kontroller', title: 'Kontroller', text: '1 att titta på: leverantörsskulder. 6 stämmer.', wide: true },
  { key: 'minne', title: 'Minne', text: '23 saker sparade', wide: false },
  { key: 'kunskap', title: 'Kunskap', text: '21 kunskapsområden', wide: true },
]

/** A line's place in the order its window's lines come in. */
const at = (i: number) => ({ '--i': i }) as CSSProperties

function Chevron() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="acc-chevron h-3.5 w-3.5 flex-none text-muted transition-colors">
      <path d="M9 6l6 6-6 6" />
    </svg>
  )
}

function MemoryDots() {
  return (
    <span aria-hidden className="mt-[7px] grid w-fit grid-cols-[repeat(14,6px)] gap-[5px] max-sm:gap-1">
      {Array.from({ length: 42 }).map((_, k) => (
        <span
          key={k}
          className={`mem-dot h-[6px] w-[6px] rounded-full ${k < 23 ? 'bg-[#2563eb]' : 'bg-[rgb(26_20_16/0.1)]'}`}
          style={{ animationDelay: `${k * 40}ms` }}
        />
      ))}
    </span>
  )
}

function WinHead({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div className="win-head">
      <div className="min-w-0">
        <p className="win-kicker">{COMPANY}</p>
        <p className="win-title">{title}</p>
      </div>
      <button type="button" className="win-close" onClick={onClose} aria-label="Stäng" data-close="">
        <svg viewBox="0 0 16 16" aria-hidden>
          <path d="M4.5 4.5l7 7m0-7l-7 7" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  )
}

/* ---------- Kontext: what the agent sees around the company, as a graph ---------- */

type Kind = 'agent' | 'memory' | 'books' | 'waiting' | 'knowledge'
type GNode = {
  id: string
  x: number
  y: number
  kind: Kind
  /** Its label on the graph; a point without one shows `short` while it is chosen. */
  name?: string
  short: string
  /** What kind of thing it is, and what it says, read out when it is chosen. */
  what: string
  text: string
  below?: boolean
  account?: boolean
}

const G_NODES: GNode[] = [
  { id: 'agent', x: 200, y: 100, kind: 'agent', name: 'Agenten', short: 'Agenten', below: true, what: 'Agenten', text: 'Er AI, genom kopplingen' },
  { id: 'bank', x: 200, y: 22, kind: 'books', name: 'Banken', short: 'Banken', what: 'Banken', text: 'Kontoutdraget lästes in i morse 06:40' },
  { id: 'skv', x: 268, y: 30, kind: 'books', name: 'Skatteverket', short: 'Skatteverket', what: 'Skatteverket', text: 'Skattekontot lästes in från fil i går 22:14' },
  { id: 'inkorg', x: 132, y: 30, kind: 'books', name: 'Inkorgen', short: 'Inkorgen', what: 'Inkorgen', text: 'Kvitton och fakturor som mejlats till bolagets adress' },
  { id: 'lev1', x: 318, y: 70, kind: 'books', name: 'Molnhallen AB', short: 'Molnhallen AB', what: 'Leverantör', text: 'Molnhallen AB bokförs på 5420 Programvaror' },
  { id: 'k5420', x: 398, y: 74, kind: 'books', name: '5420', short: '5420 Programvaror', account: true, what: 'Konto', text: '5420 Programvaror, där en leverantör bokförs' },
  { id: 'lev2', x: 330, y: 116, kind: 'books', name: 'Kontorshyran AB', short: 'Kontorshyran AB', below: true, what: 'Leverantör', text: 'Kontorshyran AB bokförs på 5010 Lokalhyra' },
  { id: 'k5010', x: 400, y: 112, kind: 'books', name: '5010', short: '5010 Lokalhyra', account: true, what: 'Konto', text: '5010 Lokalhyra, där en leverantör bokförs' },
  { id: 'kund', x: 290, y: 166, kind: 'books', name: 'Ljusgården AB', short: 'Ljusgården AB', below: true, what: 'Kund', text: 'Ljusgården AB bokförs på 3041 Försäljning av tjänster' },
  { id: 'k3041', x: 362, y: 178, kind: 'books', name: '3041', short: '3041 Försäljning', account: true, below: true, what: 'Konto', text: '3041 Försäljning av tjänster, där en kund bokförs' },
  { id: 'kontroll', x: 224, y: 176, kind: 'waiting', short: 'Kontroll', below: true, what: 'Kontroll', text: 'Leverantörsskulderna stämmer inte mot reskontran, 1240 kr skiljer' },
  { id: 'frist', x: 188, y: 182, kind: 'waiting', short: 'Frist', below: true, what: 'Frist', text: 'Momsen för oktober ska in senast 12 december' },
  { id: 'bokslut', x: 130, y: 168, kind: 'knowledge', name: 'Bokslut', short: 'Bokslut', below: true, what: 'Kunskap', text: 'Bokslut: periodiseringar, dispositioner, skatten och att stänga året' },
  { id: 'moms', x: 78, y: 144, kind: 'knowledge', name: 'Moms', short: 'Moms', below: true, what: 'Kunskap', text: 'Moms: momssatser, omvänd moms, handel inom EU och deklarationens rutor' },
  { id: 'lopande', x: 58, y: 100, kind: 'knowledge', name: 'Löpande bokföring', short: 'Löpande bokföring', below: true, what: 'Kunskap', text: 'Löpande bokföring: hur bankrader och kvitton konteras, med rätt moms' },
  { id: 'm1', x: 72, y: 58, kind: 'memory', short: 'Minne', what: 'Bolagets minne', text: 'Lokalhyran går på konto 5010.' },
  { id: 'm2', x: 104, y: 72, kind: 'memory', short: 'Minne', what: 'Bolagets minne', text: 'Molnhallen AB är vår serverhyra.' },
  { id: 'm3', x: 92, y: 40, kind: 'memory', short: 'Minne', what: 'Bolagets minne', text: 'Ljusgården AB betalar alltid på 30 dagar.' },
]

// From the agent to everything it reads, and from each supplier or customer to its account.
const G_SPOKES: [string, string][] = [
  ...G_NODES.filter((n) => n.id !== 'agent' && !n.account).map((n) => ['agent', n.id] as [string, string]),
  ['lev1', 'k5420'], ['lev2', 'k5010'], ['kund', 'k3041'],
]
// Drawn only while one of their ends is chosen.
const G_LINKS: [string, string][] = [['m2', 'lev1'], ['kontroll', 'lev1'], ['m1', 'lev2'], ['m3', 'kund'], ['frist', 'skv'], ['frist', 'moms']]
const G_BY_ID = new Map(G_NODES.map((n) => [n.id, n]))

function KontextView() {
  const [chosen, setChosen] = useKept('kontext-vald', 'lev1', { ok: (v) => typeof v === 'string' && G_BY_ID.has(v) })
  const [touched, setTouched] = useKept('kontext-rörd', false)
  const node = G_BY_ID.get(chosen)!
  const near = new Set([chosen, ...[...G_SPOKES, ...G_LINKS].flatMap(([a, b]) => (a === chosen ? [b] : b === chosen ? [a] : []))])
  const choose = (id: string) => {
    setChosen(id)
    setTouched(true)
  }
  const edge = ([a, b]: [string, string], i: number, onlyChosen: boolean) => {
    const on = a === chosen || b === chosen
    if (onlyChosen && !on) return null
    const p = G_BY_ID.get(a)!, q = G_BY_ID.get(b)!
    return <line key={a + b} className="kg-edge" data-on={on ? '1' : undefined} x1={p.x} y1={p.y} x2={q.x} y2={q.y} pathLength={1} style={at(i)} aria-hidden />
  }
  return (
    <>
      <ul className="win-chips">
        <li><span className="win-dot" data-kind="memory" />Minne</li>
        <li><span className="win-dot" data-kind="books" />Ur bokföringen</li>
        <li><span className="win-dot" data-kind="waiting" />Väntar</li>
        <li><span className="win-dot" data-kind="knowledge" />Kunskap</li>
      </ul>
      <svg className="kg" viewBox="0 0 420 204" role="group" aria-label="Det agenten ser om bolaget. Välj en punkt för att läsa vad den är." data-touched={touched ? '1' : undefined}>
        {G_SPOKES.map((e, i) => edge(e, i, false))}
        {G_LINKS.map((e, i) => edge(e, G_SPOKES.length + i, true))}
        {G_NODES.map((n, i) => (
          <g
            key={n.id}
            className="kg-node"
            data-kind={n.kind}
            data-on={n.id === chosen ? '1' : undefined}
            data-near={near.has(n.id) ? '1' : undefined}
            data-account={n.account ? '1' : undefined}
            style={{ ...at(i), transformOrigin: `${n.x}px ${n.y}px` }}
            role="button"
            tabIndex={0}
            aria-pressed={n.id === chosen}
            aria-label={n.what === n.name ? n.name : `${n.what}: ${n.name ?? n.text}`}
            onClick={() => choose(n.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                choose(n.id)
              }
            }}
          >
            <circle className="kg-hit" cx={n.x} cy={n.y} r={13} />
            <circle className="kg-ring" cx={n.x} cy={n.y} r={9} />
            <circle className="kg-dot" cx={n.x} cy={n.y} r={n.kind === 'agent' ? 6.5 : n.kind === 'memory' || n.account ? 3.4 : 4.2} />
            {(n.name || n.id === chosen) && (
              <text className="kg-name" x={n.x} y={n.below ? n.y + 15 : n.y - 9} textAnchor={n.x > 370 ? 'end' : n.x < 40 ? 'start' : 'middle'}>
                {n.name ?? n.short}
              </text>
            )}
          </g>
        ))}
      </svg>
      <p className="sr-only" aria-live="polite">{node.what}: {node.text}</p>
    </>
  )
}

/* ---------- Kontroller ---------- */

const CHECKS: { name: string; state: string; ok: boolean }[] = [
  { name: 'Leverantörsskulder', state: '1240 kr fel', ok: false },
  { name: 'Banksaldo', state: 'Stämmer', ok: true },
  { name: 'Skattekonto', state: 'Stämmer', ok: true },
  { name: 'Kundfordringar', state: 'Stämmer', ok: true },
]

function Glyph({ ok }: { ok: boolean }) {
  return (
    <svg className="win-glyph" data-tone={ok ? 'ok' : 'warn'} viewBox="0 0 16 16" aria-hidden>
      <circle cx="8" cy="8" r="6.5" />
      {ok ? (
        <path d="M5.2 8.3l1.9 1.9 3.7-3.9" fill="none" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <>
          <path d="M8 4.7v3.8" fill="none" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" />
          <circle cx="8" cy="11" r="0.8" fill="#fff" />
        </>
      )}
    </svg>
  )
}

function KontrollerView() {
  return (
    <>
      <ul className="win-list">
        {CHECKS.map((c, i) => (
          <li key={c.name} className="win-in win-check" data-tone={c.ok ? 'ok' : 'warn'} style={at(i)}>
            <Glyph ok={c.ok} />
            <span className="win-check-name">{c.name}</span>
            <span className="win-check-state">{c.state}</span>
          </li>
        ))}
      </ul>
      <p className="win-in win-foot" style={at(CHECKS.length)}>Plus 3 till som stämmer. Kollat i dag 06:12.</p>
    </>
  )
}

/* ---------- Minne ---------- */

const MEMORIES: { text: string; line: string; kept?: boolean }[] = [
  { text: 'Bokför inget över 10,000 kr utan att fråga.', line: 'Sparat av Alva · 11 nov', kept: true },
  { text: 'Molnhallen AB är vår serverhyra.', line: 'Claude, efter fråga till Alva · 3 nov' },
  { text: 'Lokalhyran går på konto 5010.', line: 'Mönster i bokföringen · 14 okt' },
]

function MinneView() {
  return (
    <>
      <ul className="win-list">
        {MEMORIES.map((m, i) => (
          <li key={m.text} className="win-in win-mem" style={at(i)}>
            <span className="win-mem-mark">
              {m.kept && (
                <svg className="win-bookmark" viewBox="0 0 16 16" aria-label="Sparat för gott">
                  <path d="M4.5 2.5h7v11L8 11l-3.5 2.5z" strokeLinejoin="round" />
                </svg>
              )}
            </span>
            <span className="win-mem-text">
              <span className="win-mem-head">{m.text}</span>
              <span className="win-mem-line">{m.line}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="win-in win-foot" style={at(MEMORIES.length)}>Claude, ChatGPT och er egen agent delar på samma minne.</p>
    </>
  )
}

/* ---------- Kunskap: folders that open into their area ---------- */

const AREAS: Record<string, string> = {
  'Reklam och marknadsföring': 'Annonser, byråarvoden och kostnader som faktureras vidare.',
  Fåmansbolag: '3:12, och om ägaren ska ta ut lön eller utdelning.',
  Moms: 'Momssatser, omvänd moms, handel inom EU och deklarationens rutor.',
  'Lön och AGI': 'Lön, avgifter, skatteavdrag, förmåner, semester och AGI.',
  Bokslut: 'Periodiseringar, dispositioner, skatten och att stänga året.',
  Bokföringslagen: 'Lagen, BFN:s råd, BAS-kontoplanen och vad en verifikation ska ha.',
}
const FOLDERS = Object.keys(AREAS)

// Each folder gets one of five warm tones from its name, so they differ but always the same way.
const HUES = [24, 29, 34, 39, 44]
const hueOf = (name: string) => HUES[[...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % HUES.length]

function FolderMark({ name, big = false }: { name: string; big?: boolean }) {
  return (
    <span className="fm" data-big={big ? '1' : undefined} style={{ '--h': hueOf(name) } as CSSProperties} aria-hidden>
      <span className="fm-back" />
      <span className="fm-paper fm-p1" />
      <span className="fm-paper fm-p2" />
      <span className="fm-paper fm-p3" />
      <span className="fm-front" />
    </span>
  )
}

function KunskapView() {
  const [area, setArea] = useKept<string | null>('kunskap-område', null, { ok: (v) => v === null || (typeof v === 'string' && v in AREAS) })
  const [touched, setTouched] = useKept('kunskap-rörd', false)
  if (area)
    return (
      <>
        <button type="button" className="win-back" onClick={() => setArea(null)}>
          <svg viewBox="0 0 16 16" aria-hidden>
            <path d="M12.5 8h-9m3.5-3.5L3.5 8 7 11.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Alla områden
        </button>
        <div className="win-area">
          <FolderMark name={area} big />
          <div>
            <p className="win-area-name">{area}</p>
            <p className="win-area-text">{AREAS[area]}</p>
            <p className="win-area-note">Er agent har det här området redan i dag.</p>
          </div>
        </div>
      </>
    )
  return (
    <div data-touched={touched ? '1' : undefined}>
      <ul className="win-folders">
        {FOLDERS.map((n, i) => (
          <li key={n} className="win-in min-w-0" style={at(i)}>
            <button
              type="button"
              className="win-folder"
              data-opening={!touched && n === 'Moms' ? '1' : undefined}
              title={AREAS[n]}
              onClick={() => {
                setArea(n)
                setTouched(true)
              }}
            >
              <FolderMark name={n} />
              <span className="win-folder-name">{n}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="win-in win-foot" style={at(FOLDERS.length)}>Och 15 områden till.</p>
    </div>
  )
}

const VIEWS: Record<RowKey, () => ReactNode> = {
  kontext: () => <KontextView />,
  kontroller: () => <KontrollerView />,
  minne: () => <MinneView />,
  kunskap: () => <KunskapView />,
}

/* ---------- Where the windows open ---------- */

type Side = 'mid' | 'left' | 'right' | 'low'
// Beside the card, where there is room: Kontroller to the left, Minne and Kunskap to the right.
const SIDES: Side[] = ['mid', 'left', 'right', 'low']

/** Places each window for the picture's current layout, as theirs does on every resize. */
function placeWindows(frame: HTMLElement, rows: HTMLElement[], wins: HTMLElement[]) {
  const scene = frame.closest<HTMLElement>('.flow-scene')
  const leftCol = scene?.querySelector<HTMLElement>('[data-k="left"]')
  const rightCol = scene?.querySelector<HTMLElement>('[data-k="right"]')
  if (!scene || !leftCol || !rightCol) return
  const f = frame.getBoundingClientRect()
  const s = scene.getBoundingClientRect()
  const l = leftCol.getBoundingClientRect()
  const r = rightCol.getBoundingClientRect()
  const stacked = f.top > l.bottom - 2
  const roomLeft = f.left - 20 - (l.left - 14)
  const roomRight = r.right + 14 - (f.right + 20)
  wins.forEach((win, i) => {
    const row = rows[i]?.getBoundingClientRect()
    if (!row) return
    const lo = s.top - f.top + 4
    const hi = s.bottom - f.top - win.offsetHeight - 4
    const fit = (y: number) => `${Math.round(Math.max(lo, Math.min(y, hi)))}px`
    let side: Side = stacked ? 'mid' : SIDES[i]
    if (side === 'left' && roomLeft < 300) side = 'mid'
    if ((side === 'right' || side === 'low') && roomRight < 300) side = 'mid'
    if (side === 'left') {
      win.style.setProperty('--win-left', `${Math.round(l.left - 14 - f.left)}px`)
      win.style.setProperty('--win-width', `${Math.round(Math.min(360, roomLeft))}px`)
      win.style.top = fit(l.top - f.top + 20)
      win.style.transformOrigin = '100% 30%'
    } else if (side === 'right' || side === 'low') {
      const w = Math.min(360, roomRight)
      win.style.setProperty('--win-left', `${Math.round(r.right + 14 - w - f.left)}px`)
      win.style.setProperty('--win-width', `${Math.round(w)}px`)
      win.style.top = fit(side === 'right' ? r.top - f.top - 24 : r.bottom - f.top - 56)
      win.style.transformOrigin = side === 'right' ? '0% 20%' : '0% 10%'
    } else {
      // Over the card: the top two rows open downwards from the row, the bottom two upwards to it.
      const y = row.top - f.top
      win.style.top = fit(i < 2 ? y - 6 : y + row.height + 6 - win.offsetHeight)
      win.style.transformOrigin = `50% ${i < 2 ? '0%' : '100%'}`
    }
    if (win.dataset.side !== side) win.dataset.side = side
  })
  // With room to the right of the card, the open window docks there, wherever its row is.
  const fig = (scene.closest('figure') ?? scene).getBoundingClientRect()
  const room = fig.right - 16 - (f.right + 16)
  const short = Math.max(0, 420 - room)
  const dock = !stacked && short <= 0.4 * f.width
  if (frame.dataset.dock !== (dock ? '1' : '')) frame.dataset.dock = dock ? '1' : ''
  if (dock) {
    frame.style.setProperty('--dock-left', `${Math.round(f.width + 16 - short)}px`)
    frame.style.setProperty('--dock-width', `${Math.round(Math.min(460, room + short))}px`)
    frame.style.setProperty('--dock-top', `${Math.round(Math.min(0, s.bottom - f.top - 8 - 560))}px`)
  }
}

/* ---------- The card ---------- */

export default function HeroPanel() {
  const [open, setOpen] = useKept<number | null>('ruta', null, { ok: (v) => v === null || indexBelow(ROWS.length)(v) })
  // A window open again after a reload is there at once, as it was left: no opening motion, and the
  // focus stays where the browser puts it. The next press opens and closes as usual.
  const [asLeft, setAsLeft] = useState(open !== null)
  const ref = useRef<HTMLDivElement>(null)
  const rowRefs = useRef<(HTMLButtonElement | null)[]>([])
  const winRefs = useRef<(HTMLDivElement | null)[]>([])
  const lastRow = useRef<HTMLButtonElement | null>(null)
  const place = useRef<() => void>(() => {})

  useLayoutEffect(() => {
    const frame = ref.current
    if (!frame) return
    place.current = () => placeWindows(frame, rowRefs.current.filter(Boolean) as HTMLElement[], winRefs.current.filter(Boolean) as HTMLElement[])
    place.current()
    const ro = new ResizeObserver(() => place.current())
    ro.observe(frame.closest('.flow-scene') ?? frame)
    winRefs.current.forEach((w) => w && ro.observe(w))
    return () => ro.disconnect()
  }, [])
  // Measured again as a window opens, so it sits at its row even if the fonts moved the rows since.
  useLayoutEffect(() => {
    if (open !== null) place.current()
  }, [open])

  // An open window takes the focus to its close button; Escape or a press outside it closes it.
  useEffect(() => {
    if (open === null) return
    const win = winRefs.current[open]
    if (!asLeft) win?.querySelector<HTMLElement>('[data-close]')?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setOpen(null)
      lastRow.current?.focus()
    }
    const onDown = (e: PointerEvent) => {
      const t = e.target as Element | null
      if (win?.contains(t) || t?.closest?.('[data-row]')) return
      setOpen(null)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onDown)
    }
    // asLeft is read only when a window shows: it decides the focus then, nothing after.
  }, [open])

  const close = () => {
    setAsLeft(false)
    setOpen(null)
    lastRow.current?.focus()
  }

  return (
    <div ref={ref} className="hero-card relative rounded-2xl border border-line bg-white/40 p-[9px]">
      <p className="mx-1 mb-[9px] mt-0.5 flex items-center gap-[7px] text-[12px] font-medium leading-[1.2] text-muted">
        <span className="logo-pop grid h-4 w-4 place-items-center rounded-[4px] bg-ink text-[9px] font-semibold text-white">b</span>
        {BRAND.displayName}
      </p>
      <div className="acc-card rounded-xl border border-line bg-white px-2.5 pb-2 pt-3 text-left shadow-[0_1px_2px_rgb(26_20_16/0.04),0_18px_40px_-26px_rgb(26_20_16/0.28)]">
        <div className="flex items-center gap-2.5 px-1 pb-2.5 max-sm:col-span-2">
          <span className="grid h-8 w-8 flex-none place-items-center rounded-lg bg-[#1f3550] text-[12px] font-semibold text-[#f3c66b]">DB</span>
          <span className="flex min-w-0 flex-col gap-px">
            <span className="text-[14px] font-semibold leading-[1.25]">{COMPANY}</span>
            <span className="text-[12.5px] leading-[1.35] text-muted">Uppdaterat i morse 06:12</span>
          </span>
        </div>
        {ROWS.map((r, i) => (
          <button
            key={r.key}
            ref={(el) => {
              rowRefs.current[i] = el
            }}
            type="button"
            data-block={r.key}
            data-row={r.title}
            aria-expanded={open === i}
            aria-controls={`ruta-${r.key}`}
            onClick={(e) => {
              lastRow.current = e.currentTarget
              setAsLeft(false)
              setOpen(open === i ? null : i)
            }}
            className="acc-block mt-0.5 flex w-full items-center gap-2.5 rounded-[10px] py-2.5 pl-1 pr-1.5 text-left max-sm:px-0.5 max-sm:py-2"
          >
            <span className="relative block min-w-0 flex-1">
              <span className="mb-[3px] block text-[14px] font-semibold text-ink">{r.title}</span>
              <span className="block text-[13px] leading-[1.45] text-muted">{r.text}</span>
              {r.key === 'minne' && <MemoryDots />}
            </span>
            <span className="relative max-sm:hidden"><Chevron /></span>
          </button>
        ))}
      </div>

      {ROWS.map((r, i) => (
        <div
          key={r.key}
          ref={(el) => {
            winRefs.current[i] = el
          }}
          id={`ruta-${r.key}`}
          className="hero-win"
          data-wide={r.wide ? '1' : undefined}
          data-open={open === i ? '1' : undefined}
          data-as-left={asLeft && open === i ? '' : undefined}
          role="dialog"
          aria-label={r.title}
          aria-hidden={open !== i}
          inert={open !== i}
        >
          <WinHead title={r.title} onClose={close} />
          {VIEWS[r.key]()}
        </div>
      ))}
    </div>
  )
}
