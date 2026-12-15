import { useEffect, useRef, useState } from 'react'
import { Link, BRAND } from '../ui'
import { useKept, indexBelow } from '../keepState'

// A benchmark of language models on Swedish bookkeeping work. Nothing has been
// run yet: the page shows the layout and the plan, and every result area says so.

const NAV: [string, string][] = [
  ['takeaways', 'Slutsatser'],
  ['background', 'Bakgrund'],
  ['board', 'Topplista'],
  ['examples', 'Exempel'],
  ['h2h', 'Jämför'],
  ['validity', 'Facit'],
  ['method', 'Metod'],
  ['limitations', 'Gränser'],
  ['roadmap', 'Nästa'],
]

type Suite = {
  id: string
  label: string
  what: string
  columns: string[]
  segments?: string[]
  example: { task: string; gold: string }
}

const SUITES: Suite[] = [
  {
    id: 'kontering',
    label: 'Kontering',
    what: 'Välj BAS-konto och momsbehandling för en utgående banktransaktion.',
    columns: ['Modell', 'Strikt', 'Godkänd', 'Kostnad per uppgift', 'Kostnad per rätt svar', 'Auto'],
    segments: ['Alla uppgifter', 'Med faktura', 'Bara bankraden'],
    example: {
      task: 'Utgående betalning på 1250 kr till en möbelleverantör. Fakturan är bifogad: en kontorsstol, 1000 kr plus 25 % moms. Svara med konto och momsbehandling.',
      gold: '5410 Förbrukningsinventarier, med avdrag för 250 kr ingående moms.',
    },
  },
  {
    id: 'regler',
    label: 'Regelfrågor',
    what: 'Frågor om momslagen och bokföringslagen som har ett enda rätt svar.',
    columns: ['Modell', 'Rätt', 'Kostnad per uppgift'],
    example: {
      task: 'Ett svenskt aktiebolag köper konsulttjänster från ett bolag i Tyskland. Vem redovisar momsen?',
      gold: 'Köparen, genom omvänd skattskyldighet.',
    },
  },
  {
    id: 'avlasning',
    label: 'Avläsning',
    what: 'Läs av fält från svenska underlag, till exempel fakturor och kvitton.',
    columns: ['Modell', 'Rätt fält', 'Kostnad per uppgift'],
    example: {
      task: 'Läs av fakturanummer, förfallodag, belopp utan moms och momsbelopp från en faktura i PDF.',
      gold: 'De fyra fälten, jämförda exakt mot fakturan.',
    },
  },
  {
    id: 'agent',
    label: 'Agent i huvudboken',
    what: 'Flera steg med verktyg mot en riktig huvudbok. Bedöms på bokföringens slutläge.',
    columns: ['Modell', 'Klarade', 'Lika varje gång', 'Kostnad per uppgift'],
    example: {
      task: 'Bokför tre bankrader och stäng månaden. Två av raderna har ett kvitto i inkorgen.',
      gold: 'Huvudboken efter körningen jämförs med det väntade slutläget.',
    },
  },
]

function Pill({ children }: { children: React.ReactNode }) {
  return <span className="inline-flex h-6 items-center rounded-full border border-line bg-white px-2.5 text-[12px] text-muted">{children}</span>
}

// Their Labs palette (light): page, panel, ink, soft and faint text, border and the pill grey.
const LB = { frame: '#f7f5f3', bg: '#fff', ink: '#1a1a1a', soft: '#616161', faint: '#737373', border: '#e8e6e3', pill: '#e6e4e0' }

function H2({ children, desc }: { children: React.ReactNode; desc?: string }) {
  return (
    <>
      <h2 className="mb-1 font-[family-name:var(--font-logo)] text-[24px] font-normal leading-[32px] tracking-[-0.005em] text-[#1a1a1a]">{children}</h2>
      {desc && <p className="mb-6 max-w-[64ch] text-pretty text-[14px] leading-[1.6] text-[#616161]">{desc}</p>}
    </>
  )
}

function Block({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-[76px] pb-2 pt-14">
      {children}
    </section>
  )
}

/**
 * The drawn strata behind the page, as theirs: bands of thin horizontal runs that drift slowly
 * sideways and move at a fifth of the scroll. Theirs grow out of the results; no model has been run
 * here, so ours come from a fixed seed and stand for nothing. Still under reduced motion.
 */
function Strata() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let seed = 0x2b6f9e31
    const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    // Smooth value noise on a grid, so the runs come in lengths that vary.
    const GX = 256, GY = 64
    const grid = Float32Array.from({ length: GX * GY }, rnd)
    const at = (i: number, j: number) => grid[(((j % GY) + GY) % GY) * GX + (((i % GX) + GX) % GX)]
    const noise = (x: number, y: number) => {
      const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j
      const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy)
      const top = at(i, j) + (at(i + 1, j) - at(i, j)) * sx
      const low = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * sx
      return top + (low - top) * sy
    }
    type Row = { y: number; runs: number[] }
    type Band = { y: number; h: number; grain: number; bar: number; density: number; alpha: number; drift: number; rising: boolean; plane: boolean; ny: number; rows: Row[] | null }
    const bands: Band[] = []
    let stack = 0
    for (let i = 0; i < 24; i++) {
      const q = rnd() ** 2.6
      const h = Math.round(24 + 1.9 * (30 + rnd() * 30))
      const grain = 3.1 + 2.6 * rnd()
      bands.push({ y: stack, h, grain, bar: Math.min(2.4, Math.max(1, grain - 1.6)), density: 0.14 + 0.74 * q, alpha: 0.045 + 0.095 * q, drift: (2 * rnd() - 1) * 5.5, rising: i % 2 === 1, plane: rnd() < 0.22, ny: rnd() * 40, rows: null })
      stack += h
    }
    const start = bands[2].y + 0.4 * bands[2].h
    let w = 0, h = 0, width = 0, cell = 40
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      w = window.innerWidth
      h = window.innerHeight
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      width = Math.max(320, w)
      cell = width / Math.max(8, Math.round(width / 110))
      for (const b of bands) b.rows = null
    }
    const rowsOf = (b: Band): Row[] => {
      const n = Math.max(2, Math.round(b.h / b.grain))
      const rows: Row[] = []
      for (let l = 0; l < n; l++) {
        const t = l / (n - 1)
        const lean = b.rising ? 0.55 + 0.9 * t : 1.45 - 0.9 * t
        const cut = 1 - Math.min(0.96, Math.max(0.04, b.density * lean))
        const runs: number[] = []
        let from = -1
        for (let x = 0; x <= width; x += 3) {
          const on = x < width && noise(x / cell, b.ny + 0.3 * l) > cut
          if (on && from < 0) from = x
          else if (!on && from >= 0) {
            runs.push(from, x - from)
            from = -1
          }
        }
        rows.push({ y: l * b.grain, runs })
      }
      return rows
    }
    const wrap = (v: number, m: number) => ((v % m) + m) % m
    let frame = 0
    const draw = (time: number) => {
      frame = 0
      ctx.clearRect(0, 0, w, h)
      ctx.fillStyle = LB.ink
      const top = wrap(0.2 * window.scrollY + start, stack)
      const secs = still ? 0 : time / 1000
      for (const b of bands) {
        let y = b.y - top
        if (y + b.h < 0) y += stack
        if (y > h || y + b.h < 0) continue
        b.rows ??= rowsOf(b)
        const off = wrap(b.drift * secs, width)
        ctx.globalAlpha = b.alpha
        for (const r of b.rows) {
          const ry = Math.round(y + r.y)
          for (let k = 0; k < r.runs.length; k += 2) {
            let x = r.runs[k] + off
            if (x >= width) x -= width
            ctx.fillRect(x, ry, r.runs[k + 1], b.bar)
            if (x + r.runs[k + 1] > width) ctx.fillRect(x - width, ry, r.runs[k + 1], b.bar)
          }
        }
        if (b.plane) {
          ctx.globalAlpha = 1.7 * b.alpha
          ctx.fillRect(0, Math.round(y), w, 1)
        }
      }
      ctx.globalAlpha = 1
      if (!still) frame = requestAnimationFrame(draw)
    }
    const redraw = () => { if (!frame) frame = requestAnimationFrame(draw) }
    resize()
    frame = requestAnimationFrame(draw)
    const onResize = () => { resize(); redraw() }
    window.addEventListener('resize', onResize)
    if (still) window.addEventListener('scroll', redraw, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('scroll', redraw)
    }
  }, [])
  return <canvas ref={ref} aria-hidden className="pointer-events-none fixed inset-0 z-0 h-full w-full" />
}

/** As theirs: its own small header (the wordmark and Labs), the name over the question, two pill buttons. */
function Hero() {
  return (
    <div className="relative flex min-h-[86vh] flex-col overflow-hidden max-[640px]:min-h-[72vh]">
      <div aria-hidden className="pointer-events-none absolute inset-0 z-[1] bg-[radial-gradient(ellipse_70%_55%_at_50%_46%,#fff_30%,transparent_78%)]" />
      <header className="relative z-[2] flex items-baseline justify-between px-[clamp(20px,4vw,56px)] pt-[22px] text-[12.5px]">
        <Link href="/" className="tap inline-flex items-baseline gap-[9px] text-[#1a1a1a] transition-opacity hover:opacity-70">
          <span className="wordmark text-[22px] leading-none">{BRAND.name}</span>
          <span className="text-[12.5px] text-[#737373]">Labs</span>
        </Link>
      </header>
      <div className="relative z-[2] mx-auto flex max-w-[760px] flex-1 flex-col items-center justify-center px-[clamp(20px,4vw,56px)] pb-[120px] pt-10 text-center">
        <h1 className="mb-4 text-balance font-[family-name:var(--font-logo)] text-[clamp(46px,7vw,86px)] font-normal leading-[1.02] tracking-[-0.012em] text-[#1a1a1a]">{BRAND.name} Bench</h1>
        <p className="mb-[26px] max-w-[44ch] text-pretty text-[clamp(15px,1.4vw,16.5px)] leading-[1.6] text-[#616161]">Hur bra är språkmodeller på riktigt bokföringsarbete?</p>
        <div className="flex flex-wrap justify-center gap-2.5">
          <a href="#board" className="tap press inline-flex items-center rounded-full border border-transparent bg-[#1a1a1a] px-4 py-[7px] text-[13px] font-medium leading-[1.6] text-white transition-colors hover:bg-[#616161]">
            Till topplistan
          </a>
          <a href="#method" className="tap press inline-flex items-center rounded-full border border-transparent bg-[#e6e4e0] px-4 py-[7px] text-[13px] font-medium leading-[1.6] text-[#1a1a1a] transition-colors hover:bg-[#e6e4e08c]">
            Metod
          </a>
        </div>
      </div>
    </div>
  )
}

function SectionNav() {
  const [active, setActive] = useState('takeaways')
  useEffect(() => {
    const els = NAV.map(([id]) => document.getElementById(id)).filter((e): e is HTMLElement => !!e)
    const io = new IntersectionObserver(
      (entries) => {
        const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
        if (hit) setActive(hit.target.id)
      },
      { rootMargin: '-150px 0px -60% 0px' },
    )
    els.forEach((e) => io.observe(e))
    return () => io.disconnect()
  }, [])
  // As theirs: a white pill in the middle of the panel, which stays 12 px under the top of the window.
  return (
    <nav aria-label="Avsnitt" className="pointer-events-none sticky top-3 z-40 flex justify-center px-3 pt-6">
      <div className="pointer-events-auto flex max-w-full gap-0.5 overflow-x-auto rounded-full border border-[#e8e6e3] bg-white p-1 [scrollbar-width:none]">
        {NAV.map(([id, label]) => (
          <a
            key={id}
            href={`#${id}`}
            aria-current={active === id ? 'true' : undefined}
            className={`shrink-0 whitespace-nowrap rounded-full px-[15px] py-1.5 text-[13px] transition-colors pointer-coarse:py-[11px] max-[640px]:px-2.5 max-[640px]:text-[12px] ${
              active === id ? 'bg-[#e6e4e0] font-semibold text-[#1a1a1a]' : 'font-medium text-[#616161] hover:bg-[#e6e4e08c] hover:text-[#1a1a1a]'
            }`}
          >
            {label}
          </a>
        ))}
      </div>
    </nav>
  )
}

function Takeaways() {
  return (
    <Block id="takeaways">
      <H2>Slutsatser</H2>
      <ol className="mt-6 rounded-2xl border border-dashed border-ink/20 bg-white/60 px-6 py-6">
        <li className="text-[15px] text-muted">Inga slutsatser än. De skrivs när den första körningen är gjord och granskad.</li>
      </ol>
    </Block>
  )
}

function Background() {
  return (
    <Block id="background">
      <H2 desc="Varför testet behövs, och vad det mäter som andra test inte gör." >Bakgrund</H2>
      <div className="mt-6 max-w-[68ch] space-y-[14px] text-[15px] leading-[1.6] text-[#616161]">
        <p>
          Svensk bokföring är inte en smaksak. Bokföringslagen säger vad ett verifikat ska innehålla, när en affärshändelse ska bokföras och hur ett fel får
          rättas. Momslagen avgör vilken momsbehandling som gäller.
        </p>
        <p>
          Därför går området att testa. Rätt slutläge för en bokföring går att avgöra. I {BRAND.name} sitter dessutom flera av reglerna i databasen: ett
          verifikat som inte balanserar, en ändring i ett bokfört verifikat eller en bokföring i en låst period stoppas.
        </p>
        <p>
          Det avgör också hur långt testet räcker. Kontoplanen och lagarna är svenska. En modell som klarar omvänd skattskyldighet här har inte visat att den
          kan norsk eller tysk moms.
        </p>
        <p>
          Andel rätt är inte hela svaret. En modell som har rätt nästan alltid går ändå inte att släppa fri, om den inte kan säga vilka svar den är osäker
          på. Därför ska varje uppgift också fråga efter modellens egen säkerhet.
        </p>
      </div>
    </Block>
  )
}

function ChartEmpty() {
  return (
    <svg viewBox="0 0 640 300" className="h-auto w-full" role="img" aria-label="Diagram över resultat mot kostnad, utan punkter än">
      <g stroke="rgb(26 20 16 / 0.1)">
        {[60, 120, 180, 240].map((y) => (
          <line key={y} x1="56" x2="620" y1={y} y2={y} />
        ))}
        {[150, 260, 370, 480, 590].map((x) => (
          <line key={x} x1={x} x2={x} y1="30" y2="260" />
        ))}
      </g>
      <line x1="56" x2="620" y1="260" y2="260" stroke="rgb(26 20 16 / 0.35)" />
      <line x1="56" x2="56" y1="30" y2="260" stroke="rgb(26 20 16 / 0.35)" />
      <text x="620" y="286" textAnchor="end" fontSize="12" fill="#6e6254">
        Kostnad per uppgift →
      </text>
      <text x="16" y="36" fontSize="12" fill="#6e6254" transform="rotate(-90 16 36)" textAnchor="end">
        Andel rätt →
      </text>
      <text x="338" y="150" textAnchor="middle" fontSize="15" fill="#3a322a">
        Inga punkter än
      </text>
      <text x="338" y="172" textAnchor="middle" fontSize="12" fill="#6e6254">
        Varje modell blir en punkt när den är körd
      </text>
    </svg>
  )
}

function Board() {
  const [suite, setSuite] = useKept('svit', 0, { ok: indexBelow(SUITES.length) })
  const [segment, setSegment] = useKept('del', 0, { ok: (v) => Number.isInteger(v) && (v as number) >= 0 && (v as number) < (SUITES[suite]?.segments?.length ?? 1) })
  const s = SUITES[suite]
  return (
    <Block id="board">
      <H2 desc="Fyra sviter och fyra separata listor, aldrig ihopblandade. En modell som läser kvitton bra men konterar omvänd moms fel ska synas som just det.">
        Topplista
      </H2>

      <div className="mt-6 flex flex-wrap items-center gap-3 text-[13px]">
        <span className="text-muted">Land</span>
        <span className="inline-flex h-8 items-center rounded-full border border-ink bg-ink px-3 text-white">Sverige</span>
        <span className="text-muted">Fler länder kan komma senare.</span>
      </div>

      <div className="mt-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div role="tablist" aria-label="Svit" className="grid grid-cols-2 rounded-lg bg-black/5 p-0.5 text-[13px] sm:inline-grid sm:grid-cols-4">
          {SUITES.map((x, i) => (
            <button
              key={x.id}
              type="button"
              role="tab"
              aria-selected={i === suite}
              onClick={() => {
                setSuite(i)
                setSegment(0)
              }}
              className={`tap press rounded-md px-3 py-1.5 ${i === suite ? 'bg-white font-medium shadow-sm' : 'text-ink-2 hover:text-ink'}`}
            >
              {x.label}
            </button>
          ))}
        </div>
        {s.segments && (
          <div className="flex flex-wrap gap-1.5" aria-label="Underlag">
            {s.segments.map((g, i) => (
              <button
                key={g}
                type="button"
                onClick={() => setSegment(i)}
                className={`tap press h-8 rounded-full border px-3 text-[13px] ${i === segment ? 'border-ink bg-white font-medium' : 'border-line text-ink-2 hover:border-ink/40'}`}
              >
                {g}
              </button>
            ))}
          </div>
        )}
      </div>
      <p className="mt-3 text-[14px] text-ink-2">{s.what}</p>

      <div className="card-float mt-6 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5 text-[12px] text-muted">
          <span>
            <b className="font-medium text-ink">Resultat mot kostnad</b> · {s.label}
            {s.segments ? ` · ${s.segments[segment]}` : ''}
          </span>
          <span>0 modeller</span>
        </div>
        <div className="px-2 py-3 md:px-6">
          <ChartEmpty />
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-[13px]">
        <div className="flex flex-wrap items-center gap-1.5" aria-label="Leverantör">
          <span className="inline-flex h-8 items-center rounded-full border border-ink bg-white px-3 font-medium">Alla leverantörer</span>
        </div>
        <span className="text-muted">Leverantörer går att välja när det finns resultat.</span>
      </div>

      <div className="mt-4 overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="w-full min-w-[640px] border-collapse text-left text-[13.5px]">
          <thead>
            <tr className="border-b border-line bg-[#fbfaf8] text-[12px] text-muted">
              <th className="w-10 px-4 py-3 font-medium">#</th>
              {s.columns.map((c) => (
                <th key={c} className="px-4 py-3 font-medium">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td colSpan={s.columns.length + 1} className="px-4 py-14 text-center">
                <p className="serif text-[22px]">Inga resultat än</p>
                <p className="mt-2 text-[14px] text-ink-2">Listan fylls när första körningen är gjord och granskad.</p>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      {suite === 0 && (
        <p className="mt-3 max-w-[80ch] text-[13px] leading-[1.6] text-muted">
          Strikt kräver exakt rätt konto och rätt moms. Godkänd tar också emot ett försvarbart alternativ. Auto visar hur stor del en modell kan sköta
          själv, när den bara får göra det den säger sig vara säker på.
        </p>
      )}
    </Block>
  )
}

function Examples() {
  const [tab, setTab] = useKept('exempel', 0, { ok: indexBelow(SUITES.length) })
  const s = SUITES[tab]
  return (
    <Block id="examples">
      <H2 desc="Så ser en uppgift ut i varje svit. Exemplen här är skrivna för sidan, de är inte uppgifter ur testet.">Exempel</H2>
      <div role="tablist" aria-label="Exempel" className="mt-6 flex flex-wrap gap-1.5">
        {SUITES.map((x, i) => (
          <button
            key={x.id}
            type="button"
            role="tab"
            aria-selected={i === tab}
            onClick={() => setTab(i)}
            className={`tap press h-8 rounded-full border px-3 text-[13px] ${i === tab ? 'border-ink bg-ink text-white' : 'border-line bg-white text-ink-2 hover:border-ink/40'}`}
          >
            {x.label}
          </button>
        ))}
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-[1.3fr_1fr]">
        <div className="rounded-2xl border border-line bg-white p-6">
          <p className="text-[12px] text-muted">Uppgift</p>
          <p className="mt-2 text-[16px] leading-[1.6]">{s.example.task}</p>
          <p className="mt-5 text-[12px] text-muted">Facit</p>
          <p className="mt-2 text-[15px] leading-[1.6] text-ink-2">{s.example.gold}</p>
        </div>
        <div className="rounded-2xl border border-dashed border-ink/20 bg-white/60 p-6">
          <p className="text-[12px] text-muted">Modellernas svar</p>
          <p className="mt-2 text-[15px] text-ink-2">Inga svar än.</p>
        </div>
      </div>
    </Block>
  )
}

function HeadToHead() {
  return (
    <Block id="h2h">
      <H2 desc="Välj två modeller och se resultat per svit, kostnad, vad bara den ena klarade och vad båda missade.">Jämför två modeller</H2>
      <div className="mt-6 space-y-2">
        {['A', 'B'].map((who) => (
          <div key={who} role="radiogroup" aria-label={`Modell ${who}`} className="flex items-center gap-3 rounded-xl border border-line bg-white px-4 py-3">
            <span className="grid h-7 w-7 place-items-center rounded-md bg-ink text-[12px] font-semibold text-white">{who}</span>
            <span className="text-[14px] text-muted">Inga modeller att välja än.</span>
          </div>
        ))}
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {['Bara A klarade', 'Bara B klarade', 'Ingen klarade'].map((t) => (
          <div key={t} className="rounded-xl border border-line bg-[#fbfaf8] px-4 py-4">
            <p className="text-[13px] font-medium">{t}</p>
            <p className="mt-1 font-mono text-[13px] text-muted">–</p>
          </div>
        ))}
      </div>
    </Block>
  )
}

function Validity() {
  const cards: [string, string][] = [
    [
      'Varje facit granskas av en annan leverantörs modell',
      'Facit skrivs med hjälp av en AI-modell. Därför ska varje svar granskas av en modell från en annan leverantör, och varje oenighet gås igenom för hand.',
    ],
    [
      'Gynnar urvalet den modell som skrev facit?',
      'Uppgifter som har justerats ska jämföras med uppgifter som inte har rörts. Skiljer sig resultaten åt för en modellfamilj syns det här.',
    ],
  ]
  return (
    <Block id="validity">
      <H2 desc="Den skarpaste invändningen mot ett test som det här: att facit är skrivet med samma sorts modell som sedan rankas. Så ska det kontrolleras.">
        Stämmer facit?
      </H2>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {cards.map(([t, d]) => (
          <div key={t} className="rounded-2xl border border-line bg-white p-6">
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-[16px] font-semibold leading-[1.35]">{t}</h3>
              <Pill>Inte gjort än</Pill>
            </div>
            <p className="mt-3 text-[14.5px] leading-[1.6] text-ink-2">{d}</p>
          </div>
        ))}
      </div>
      <p className="mt-8 text-[15px] font-semibold">Det granskningen ändrade</p>
      <p className="mt-2 text-[15px] text-ink-2">Ingen granskning är gjord än, så inget har ändrats.</p>
    </Block>
  )
}

const METHOD: [string, string][] = [
  ['Land', 'Sverige och bara Sverige. Kontoplanen är BAS, momsen följer momslagen och spärrarna i databasen följer bokföringslagen. Ett nytt land är inte en översättning, det är ett nytt facit.'],
  ['Vad', 'Fyra sviter: kontering, regelfrågor, avläsning och agent i huvudboken. Antal uppgifter per svit redovisas när testet publiceras.'],
  ['Facit', 'Ett rätt svar som går att kontrollera. Agentsviten bedöms på huvudbokens slutläge, med databasens spärrar påslagna, så att otillåtna ändringar stoppas.'],
  ['Rättvisa', 'Samma prompt och samma verktyg för alla modeller, leverantörens standardinställningar och ett försök per uppgift. Körningar som aldrig nådde modellen räknas inte som fel.'],
  ['Strikt och godkänd', 'Konteringen bedöms två gånger. Godkänd tar emot facit eller ett listat alternativ. Strikt kräver exakt facit och rätt moms.'],
  ['Underlag', 'Konteringen redovisas i två delar: med fakturan bifogad, som mäter läsning, och med bara bankraden, som mäter kunskap.'],
  ['Säkerhet', 'Varje modell får säga hur säker den är på sitt svar. Det visar hur stor del den kan göra själv utan att fel slinker igenom.'],
  ['Statistik', 'Osäkerhetsintervall på varje andel och parvisa test. Modeller som inte går att skilja åt visas som lika.'],
  ['Läckage', 'Varje uppgiftsfil får en kanariesträng, så att den kan filtreras bort ur framtida träningsdata.'],
  ['Kostnad', 'Uppmätta tokens gånger leverantörens listpris. Även kostnad per rätt svar, eftersom en billig modell som har fel inte är billig.'],
  ['Låst', 'Uppgifter och poängsättning hashas. En ändring i facit blir en ändring i koden som alla kan se.'],
  ['Öppenhet', `Uppgifter, körningar och poängsättning ska publiceras. ${BRAND.name} säljer det som mäts, och därför ska allt gå att granska.`],
]

function Method() {
  return (
    <Block id="method">
      <H2 desc="Planen för testet. Inget av det här är kört än.">Metod i korthet</H2>
      <dl className="mt-6 divide-y divide-line border-y border-line">
        {METHOD.map(([k, v]) => (
          <div key={k} className="grid gap-2 py-4 md:grid-cols-[180px_1fr] md:gap-6">
            <dt className="text-[14px] font-semibold">{k}</dt>
            <dd className="max-w-[72ch] text-[15px] leading-[1.65] text-ink-2">{v}</dd>
          </div>
        ))}
      </dl>
    </Block>
  )
}

const LIMITS: [string, string][] = [
  ['Det mäter ett land.', 'Allt är svenskt. Testet säger ingenting om norsk, dansk, finsk eller tysk moms.'],
  ['Underlagen blir för rena.', 'Dokument som tagits fram av ett program är rakare än riktiga kvitton, som är fotade, sneda och skrynkliga.'],
  ['Ett försök per uppgift.', 'Resultat kan flytta sig mellan två likadana körningar. Bara agentsviten körs flera gånger.'],
  ['En prompt och ett sätt att köra.', 'En annan prompt eller en annan ställning runt modellen kan ge en annan ordning.'],
  ['Facit kan vara fel.', 'Därför granskas det, och varje ändring redovisas öppet.'],
  ['Fler uppgifter krävs för att skilja de bästa åt.', 'Med få uppgifter blir toppen av listan ett statistiskt dödläge. Ordningen inom det är inget resultat.'],
  ['Vi är inte opartiska.', `${BRAND.name} säljer bokföring som agenter gör. Det är skälet till att allt ska vara öppet.`],
]

function Limitations() {
  return (
    <Block id="limitations">
      <H2 desc="De starkaste invändningarna vi känner till, sagda av oss.">Så kan du ifrågasätta testet</H2>
      <div className="mt-6 grid gap-3 md:grid-cols-2">
        {LIMITS.map(([b, t]) => (
          <div key={b} className="rounded-xl border border-line bg-white px-5 py-4">
            <p className="text-[15px] font-semibold">{b}</p>
            <p className="mt-1.5 text-[14.5px] leading-[1.6] text-ink-2">{t}</p>
          </div>
        ))}
      </div>
    </Block>
  )
}

const ROADMAP: [string, string][] = [
  ['Fler sorters transaktioner', 'Intäkter, lön, skattekontot, finansiella poster och utländsk valuta.'],
  ['Fler länder', 'Sverige först. Andra länder kräver egna kontoplaner och eget facit.'],
  ['Skills och instruktioner', 'Samma modell med olika instruktioner är olika bokförare. Det ska gå att mäta.'],
  ['Sätt att köra modellen', 'Ett enkelt upplägg gör modeller jämförbara, men upplägget påverkar också. Även det ska testas.'],
  ['System', 'Samma modell i olika bokföringsprogram, med olika verktyg och regler.'],
]

function Roadmap() {
  return (
    <Block id="roadmap">
      <H2 desc="Det som kommer efter den första listan.">Vad som mäts sen</H2>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {ROADMAP.map(([h, p]) => (
          <div key={h} className="rounded-2xl border border-line bg-[#fbfaf8] p-5">
            <h3 className="text-[15px] font-semibold">{h}</h3>
            <p className="mt-2 text-[14.5px] leading-[1.6] text-ink-2">{p}</p>
          </div>
        ))}
      </div>
      <p className="mt-4 text-[13px] text-muted">Planerat, inte mätt.</p>
    </Block>
  )
}

const REFS: [string, string, string, string][] = [
  ['Jimenez m.fl. (2024)', 'SWE-bench: Can Language Models Resolve Real-world GitHub Issues?', 'arXiv:2310.06770', 'https://arxiv.org/abs/2310.06770'],
  ['Barres m.fl. (2025)', 'τ²-bench: Evaluating Conversational Agents in a Dual-Control Environment', 'arXiv:2506.07982', 'https://arxiv.org/abs/2506.07982'],
  ['Miller (2024)', 'Adding Error Bars to Evals', 'arXiv:2411.00640', 'https://arxiv.org/abs/2411.00640'],
  ['Guinet m.fl. (2025)', 'Rethinking LLM Benchmarking with Item Response Theory', 'arXiv:2505.15055', 'https://arxiv.org/abs/2505.15055'],
  ['Srivastava m.fl. (2023)', 'Beyond the Imitation Game (BIG-bench)', 'arXiv:2206.04615', 'https://arxiv.org/abs/2206.04615'],
  ['Gebru m.fl. (2021)', 'Datasheets for Datasets', 'arXiv:1803.09010', 'https://arxiv.org/abs/1803.09010'],
]

function References() {
  return (
    <section id="references" className="scroll-mt-36 border-t border-line pt-14">
      <H2>Referenser</H2>
      <ol className="mt-6 list-decimal space-y-2 pl-5 text-[14.5px] leading-[1.6] text-ink-2">
        {REFS.map(([who, title, id, href]) => (
          <li key={id}>
            {who}. <em>{title}</em>.{' '}
            <a href={href} target="_blank" rel="noreferrer" className="underline decoration-ink/30 underline-offset-4 hover:decoration-ink">
              {id}
            </a>
          </li>
        ))}
      </ol>
    </section>
  )
}

/** A Labs page of its own, as theirs: no site header or footer, the strata behind, the sections in one white panel. */
export default function Bench() {
  return (
    <div className="relative min-h-screen" style={{ background: LB.frame }}>
      <Strata />
      <Hero />
      <main className="relative z-[2] mx-auto mb-2.5 mt-[-64px] max-w-[1160px] overflow-clip rounded-xl border border-[#e8e6e3] bg-white">
        <SectionNav />
        <div className="mx-auto max-w-[1000px] px-8 max-[640px]:px-5">
          <Takeaways />
          <Background />
          <Board />
          <Examples />
          <HeadToHead />
          <Validity />
          <Method />
          <Limitations />
          <Roadmap />
          <References />
        </div>
        <footer className="mt-16 border-t border-[#e8e6e3] font-mono text-[11px] uppercase text-[#737373]">
          <div className="mx-auto flex max-w-[1000px] flex-wrap justify-between gap-x-6 gap-y-1.5 px-8 pb-5 pt-4 max-[640px]:px-5">
            <span>{BRAND.name} Bench</span>
            <span>Inga körningar än</span>
            <Link href="/" className="tap hover:text-[#1a1a1a]">Till {BRAND.name}</Link>
          </div>
        </footer>
      </main>
    </div>
  )
}
