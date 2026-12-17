import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, Container, SectionHead, BRAND, Chevron } from '../ui'
import { ContactBand } from './contact'
import { useScene, type Scene } from '../scene'
import { CountUp } from './motion'
import { inViewAsLeft } from '../keepPlace'
import '../styles/pages-motion.css'

/* ------------------------------------------------------------------ */
/* Small local helpers                                                  */
/* ------------------------------------------------------------------ */

function DarkLink({ href, label }: { href: string; label: string }) {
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

function Head({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div className="fade-up">
      <SectionHead eyebrow={eyebrow} title={title} />
    </div>
  )
}

/** Fires once when the element scrolls into view; asLeft when a reload drew it in the window, done at once. */
function useSeen<T extends Element>() {
  const ref = useRef<T | null>(null)
  const [seen, setSeen] = useState(false)
  const [asLeft, setAsLeft] = useState(false)
  useLayoutEffect(() => {
    if (!ref.current || !inViewAsLeft(ref.current)) return
    setAsLeft(true)
    setSeen(true)
  }, [])
  useEffect(() => {
    const el = ref.current
    if (!el || seen) return
    if (typeof IntersectionObserver === 'undefined') {
      setSeen(true)
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true)
          io.disconnect()
        }
      },
      { rootMargin: '0px 0px -15% 0px', threshold: 0 },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [seen])
  return [ref, seen, asLeft] as const
}

/* ------------------------------------------------------------------ */
/* Hero with floating desk objects                                      */
/* ------------------------------------------------------------------ */

// Five desk things drawn as thin grey line sketches. They drift slowly around
// the hero, turn a little, bounce off its edges and keep clear of the text.
const sketch = { fill: 'none', stroke: '#8c857c', strokeWidth: 1, vectorEffect: 'non-scaling-stroke', strokeLinecap: 'round', strokeLinejoin: 'round' } as const

// Each drawing sits in a box 100 high and w wide.
const DRAWINGS: Record<string, { w: number; draw: React.ReactNode }> = {
  calculator: {
    w: 142,
    draw: (
      <g transform="rotate(-32 71 50)" {...sketch}>
        <rect x="40" y="6" width="62" height="88" rx="8" />
        <rect x="48" y="14" width="46" height="18" rx="3" />
        <path d="M84 23h4" />
        {Array.from({ length: 12 }, (_, i) => (
          <rect key={i} x={48 + (i % 3) * 16.5} y={40 + Math.floor(i / 3) * 12.5} width="13" height="9" rx="2" />
        ))}
      </g>
    ),
  },
  notebook: {
    w: 121,
    draw: (
      <g {...sketch}>
        <path d="M60.5 18C48 10 26 9 8 14v72c18-5 40-4 52.5 4 12.5-8 34.5-9 52.5-4V14C95 9 73 10 60.5 18z" />
        <path d="M60.5 18v72" />
        <path d="M18 30c10-2 22-2 32 1M18 42c10-2 22-2 32 1M18 54c10-2 22-2 32 1M18 66c7-1.5 14-1.5 20 0M71 31c10-3 22-3 32-1M71 43c10-3 22-3 32-1M71 55c7-2 14-2 20-1" />
      </g>
    ),
  },
  pencil: {
    w: 103,
    draw: (
      <g transform="rotate(-45 51.5 50)" {...sketch}>
        <path d="M14 42h60v16H14z" />
        <path d="M74 42l18 8-18 8" />
        <path d="M86 47.3 92 50l-6 2.7" />
        <path d="M14 42H8a4 4 0 0 0-4 4v8a4 4 0 0 0 4 4h6" />
        <path d="M14 42v16M20 42v16M24 50h46" />
      </g>
    ),
  },
  phone: {
    w: 43,
    draw: (
      <g {...sketch}>
        <rect x="3" y="3" width="37" height="94" rx="7" />
        <rect x="7.5" y="12" width="28" height="72" rx="2" />
        <path d="M17 7.5h9M18 90.5h7" />
      </g>
    ),
  },
  cloud: {
    w: 136,
    draw: (
      <g {...sketch}>
        <path d="M34 84H28C14 84 6 74 7 63c1-10 9-17 19-17 0-1-.2-2 0-3 2-14 13-23 27-22 6-12 20-18 33-13 9 3 15 10 18 19 13-1 24 8 25 21 1 9-3 17-11 21 0 9-7 15-15 15z" />
        <path d="M40 66c4-4 10-5 15-2M78 44c5-3 11-3 16 1" />
      </g>
    ),
  },
}

/** Where each drawing starts (per cent of the hero), its size (per cent of the hero's width), speed in px a second and turn in degrees a second. */
const FLOATERS: { name: keyof typeof DRAWINGS; size: number; top: number; left: number; opacity: number; speed: number; vrot: number; heading: number }[] = [
  { name: 'calculator', size: 4.5, top: 12, left: 6, opacity: 0.85, speed: 15, vrot: 0.5, heading: 0.9 },
  { name: 'notebook', size: 4, top: 62, left: 84, opacity: 0.8, speed: 11, vrot: -0.35, heading: 2.4 },
  { name: 'pencil', size: 2.4, top: 30, left: 88, opacity: 0.75, speed: 24, vrot: 1.1, heading: 4.1 },
  { name: 'phone', size: 1.5, top: 74, left: 14, opacity: 0.9, speed: 21, vrot: -0.9, heading: 5.3 },
  { name: 'cloud', size: 3, top: 8, left: 74, opacity: 0.7, speed: 18, vrot: 0.4, heading: 3.3 },
]

type Body = { x: number; y: number; w: number; h: number; vx: number; vy: number; rot: number }
type Box = { l: number; t: number; r: number; b: number }
type Drift = { root: HTMLElement; els: HTMLElement[]; text: HTMLElement | null; bodies: Body[]; W: number; H: number; keepOff: Box | null; last: number }

const place = (el: HTMLElement | undefined, b: Body) => {
  if (el) el.style.transform = `translate3d(${b.x.toFixed(1)}px, ${b.y.toFixed(1)}px, 0) rotate(${b.rot.toFixed(2)}deg)`
}

const DRIFT: Scene<Drift> = {
  length: 1e9,
  still: 0,
  prepare: (root) => {
    const W = root.clientWidth
    const H = root.clientHeight
    return {
      root,
      els: Array.from(root.querySelectorAll<HTMLElement>('[data-floater]')),
      text: root.querySelector<HTMLElement>('[data-keep-off]'),
      bodies: FLOATERS.map((f) => {
        const w = (f.size / 100) * W
        return { x: (f.left / 100) * W, y: (f.top / 100) * H, w, h: (w * 100) / DRAWINGS[f.name].w, vx: Math.cos(f.heading) * f.speed, vy: Math.sin(f.heading) * f.speed, rot: 0 }
      }),
      W,
      H,
      keepOff: null,
      last: 0,
    }
  },
  measure: (s) => {
    s.W = s.root.clientWidth
    s.H = s.root.clientHeight
    const a = s.root.getBoundingClientRect()
    const o = s.text?.getBoundingClientRect()
    s.keepOff = o ? { l: o.left - a.left, t: o.top - a.top, r: o.right - a.left, b: o.bottom - a.top } : null
    s.bodies.forEach((b, i) => {
      b.w = (FLOATERS[i].size / 100) * s.W
      b.h = (b.w * 100) / DRAWINGS[FLOATERS[i].name].w
      b.x = Math.max(0, Math.min(b.x, s.W - b.w))
      b.y = Math.max(0, Math.min(b.y, s.H - b.h))
    })
  },
  draw: (s, t) => {
    const dt = Math.min(0.05, Math.max(0, (t - s.last) / 1000))
    s.last = t
    const o = s.keepOff
    s.bodies.forEach((b, i) => {
      b.x += b.vx * dt
      b.y += b.vy * dt
      b.rot += FLOATERS[i].vrot * dt
      if (b.x < 0) { b.x = 0; b.vx = Math.abs(b.vx) }
      if (b.x + b.w > s.W) { b.x = s.W - b.w; b.vx = -Math.abs(b.vx) }
      if (b.y < 0) { b.y = 0; b.vy = Math.abs(b.vy) }
      if (b.y + b.h > s.H) { b.y = s.H - b.h; b.vy = -Math.abs(b.vy) }
      // Inside the text block: leave it the shortest way and turn back.
      if (o && b.x < o.r && b.x + b.w > o.l && b.y < o.b && b.y + b.h > o.t) {
        const left = b.x + b.w - o.l
        const right = o.r - b.x
        const up = b.y + b.h - o.t
        const down = o.b - b.y
        const m = Math.min(left, right, up, down)
        if (m === left) { b.x = o.l - b.w; b.vx = -Math.abs(b.vx) }
        else if (m === right) { b.x = o.r; b.vx = Math.abs(b.vx) }
        else if (m === up) { b.y = o.t - b.h; b.vy = -Math.abs(b.vy) }
        else { b.y = o.b; b.vy = Math.abs(b.vy) }
      }
      place(s.els[i], b)
    })
  },
}

function Hero() {
  const ref = useRef<HTMLElement>(null)
  useScene(ref, DRIFT)
  return (
    <section ref={ref} className="relative overflow-hidden pb-16 md:pb-20">
      <div className="pointer-events-none absolute inset-0 z-[2] overflow-hidden" aria-hidden>
        {FLOATERS.map((f) => (
          <div key={f.name} data-floater className="absolute left-0 top-0 will-change-transform" style={{ width: `${f.size}%`, opacity: f.opacity }}>
            <svg viewBox={`0 0 ${DRAWINGS[f.name].w} 100`} className="block h-auto w-full overflow-visible" aria-hidden>
              {DRAWINGS[f.name].draw}
            </svg>
          </div>
        ))}
      </div>
      <Container className="relative z-10 pt-20 text-center md:pt-24 lg:pt-32">
        <div data-keep-off className="mx-auto max-w-[820px]">
          <h1 className="fade-up fade-d1 serif mx-auto max-w-[17ch] h-display-xxl text-balance">
            Ekonomiteamet behöver inte växa.
          </h1>
          <p className="fade-up fade-d2 mx-auto mt-7 max-w-[56ch] text-[18px] leading-[1.55] text-muted">
            Vi tar reda på var timmarna går och sätter upp automationer i er ekonomi. Kvar för er blir granskning, bedömningar och analys.
          </p>
          <div className="fade-up fade-d3 mt-9 flex justify-center">
            <DarkLink href="/boka?fran=inhouse" label="Boka ett samtal" />
          </div>
        </div>
      </Container>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* The month, before and after                                          */
/* ------------------------------------------------------------------ */

// One letter per day of a 31-day month that starts on a Monday.
// h = someone does it by hand, a = the agent does it, g = you approve, . = nothing.
const WEEKEND = (d: number) => (d - 1) % 7 >= 5

function pattern(fn: (day: number) => string) {
  return Array.from({ length: 31 }, (_, i) => fn(i + 1)).join('')
}

const ROWS: { name: string; before: string; after: string }[] = [
  {
    name: 'Kontering',
    before: pattern((d) => (WEEKEND(d) ? '.' : 'h')),
    after: pattern((d) => (WEEKEND(d) ? '.' : (d - 1) % 7 === 4 ? 'g' : 'a')),
  },
  {
    name: 'Avstämning',
    before: pattern((d) => (d <= 3 || d >= 29 ? 'h' : '.')),
    after: pattern((d) => (WEEKEND(d) ? '.' : d === 31 ? 'g' : 'a')),
  },
  {
    name: 'Saknade underlag',
    before: pattern((d) => ([4, 9, 11, 16, 18, 23, 25, 30].includes(d) ? 'h' : '.')),
    after: pattern((d) => ([4, 9, 11, 16, 18, 23, 25, 30].includes(d) ? 'a' : '.')),
  },
  {
    name: 'Moms, AGI och skattekonto',
    before: pattern((d) => ([10, 11, 12, 24, 25, 26].includes(d) ? 'h' : '.')),
    after: pattern((d) => ([12, 26].includes(d) ? 'g' : [10, 11, 24, 25].includes(d) ? 'a' : '.')),
  },
  {
    name: 'Periodiseringar',
    before: pattern((d) => (d === 1 || d === 31 ? 'h' : '.')),
    after: pattern((d) => (d === 1 || d === 31 ? 'a' : '.')),
  },
  {
    name: 'Månadsrapporten',
    before: pattern((d) => (d <= 5 ? 'h' : '.')),
    after: pattern((d) => (d === 1 ? 'a' : d === 2 ? 'g' : '.')),
  },
]

const count = (k: 'before' | 'after', ch: string) =>
  ROWS.reduce((n, r) => n + r[k].split('').filter((c) => c === ch).length, 0)
const HAND = count('before', 'h')
const APPROVE = count('after', 'g')

const CELL: Record<string, string> = {
  h: 'bg-[#2563eb]',
  a: 'bg-ink/[0.13]',
  g: 'bg-ink',
  '.': 'bg-ink/[0.04]',
}

/** One row of days. `start` is when its first square grows in, in ms after the grid is seen. */
function Cells({ s, start }: { s: string; start: number }) {
  return (
    <div className="grid flex-1 gap-[3px]" style={{ gridTemplateColumns: 'repeat(31, minmax(0, 1fr))' }}>
      {s.split('').map((c, i) => (
        <span key={i} className={`pm-cell h-4 rounded-[2px] ${CELL[c]}`} style={{ '--d': start + i * 10 } as React.CSSProperties} />
      ))}
    </div>
  )
}

function Month() {
  const [ref, seen, asLeft] = useSeen<HTMLDivElement>()
  return (
    <section className="pt-[72px] lg:pt-20">
      <Container>
        <Head eyebrow="Månaden" title="En månad, före och efter." />
        <div ref={ref} data-on={seen ? '1' : undefined} data-as-left={asLeft ? '' : undefined} className="fade-up fade-d1 mt-10 rounded-[18px] border border-line bg-white p-6 md:p-8">
          <div className="flex flex-wrap items-center gap-x-8 gap-y-3 text-[13.5px] text-muted">
            <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-[2px] bg-[#2563eb]" />Någon hos er gör det manuellt</span>
            <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-[2px] bg-ink/[0.13]" />Agenten sköter det</span>
            <span className="inline-flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-[2px] bg-ink" />Ni godkänner</span>
          </div>

          <div className="mt-8 overflow-x-auto" tabIndex={0} role="region" aria-label="En månad, före och efter">
            <div className="min-w-[760px]">
              <div className="flex items-end gap-4 pb-2">
                <span className="w-[184px] shrink-0 text-[12px] font-medium text-muted">Dag i månaden</span>
                <div className="flex flex-1 items-end gap-3">
                  <span className="w-[62px] shrink-0" />
                  <div className="grid flex-1 gap-[3px]" style={{ gridTemplateColumns: 'repeat(31, minmax(0, 1fr))' }}>
                    {Array.from({ length: 31 }).map((_, i) => (
                      <span key={i} className="text-center text-[11px] text-muted tabular-nums">
                        {(i + 1) % 5 === 0 ? i + 1 : ''}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {ROWS.map((r, ri) => (
                <div key={r.name} className="group flex items-center gap-4 border-t border-line py-4">
                  <span className="w-[184px] shrink-0 text-[14px] leading-[1.35]">{r.name}</span>
                  <div className="flex flex-1 flex-col gap-[3px]">
                    <div className="flex items-center gap-3">
                      <span className="w-[62px] shrink-0 text-[12px] font-medium text-[#2563eb]">I dag</span>
                      <Cells s={r.before} start={ri * 90} />
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="w-[62px] shrink-0 text-[12px] font-medium text-muted">Efter</span>
                      <Cells s={r.after} start={ri * 90 + 45} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 border-t border-line pt-6">
            <p className="max-w-[62ch] text-[17px] leading-[1.55]">
              <span className="text-[#2563eb]"><CountUp value={HAND} /> rutor</span> med handarbete blir{' '}
              <span className="font-medium"><CountUp value={APPROVE} /> tillfällen</span> då någon hos er godkänner. Resten sköts av systemet, och allt går att följa i efterhand.
            </p>
            <p className="mt-3 text-[13px] text-muted">Bilden visar en tänkt men vanlig månad. Den bygger inte på mätningar hos någon kund.</p>
          </div>
        </div>
      </Container>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* What we remove                                                       */
/* ------------------------------------------------------------------ */

const REMOVE: [string, string][] = [
  ['Kontering av allt som kommer in', 'Bankrader, kort, kvitton och leverantörsfakturor får konto och matchas.'],
  ['Avstämningar', 'Banken, reskontrorna, skattekontot och interimskontona stäms av löpande.'],
  ['Saknade underlag', 'Varje natt letas kvitton till kortköpen upp, även i mejlen, och läggs fram.'],
  ['Moms, AGI och skattekonto', 'Räknas fram och kontrolleras före inlämning. Skattekontot läses in som fil tills kopplingen till Skatteverket finns här.'],
  ['Periodiseringar och återkommande verifikat', 'Scheman som går av sig själva, med samma kontering varje gång.'],
  ['Påminnelser och uppföljning', 'Förfallna fakturor bevakas, och påminnelsen laddar ni ner som pdf. E-postutskick finns inte här än.'],
  ['Lönekörningen', 'Underlag, lönebesked och AGI i samma ordning varje månad.'],
  ['Rapportpaketet', 'Era dimensioner och nyckeltal, uppställda likadant varje månad.'],
]

function Remove() {
  return (
    <section className="pt-36 lg:pt-44">
      <Container>
        <Head eyebrow="Det vi tar bort" title="Det som upprepas varje månad gör systemet." />
        <ul className="fade-up fade-d1 mt-10 divide-y divide-line overflow-hidden rounded-[18px] border border-line bg-white">
          {REMOVE.map(([t, d]) => (
            <li key={t} className="grid grid-cols-1 gap-x-10 gap-y-2 px-6 py-5 md:grid-cols-12 md:px-8 md:py-6">
              <h3 className="serif text-[18px] leading-[1.05] tracking-[-0.01em] md:col-span-4">{t}</h3>
              <p className="text-[15px] leading-[1.6] text-muted md:col-span-8">{d}</p>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* How it works                                                         */
/* ------------------------------------------------------------------ */

const STEPS: [string, string][] = [
  ['Genomgång', 'Vi går igenom en månad hos er och räknar på var tiden tar vägen.'],
  ['Vi sitter med er', 'En av oss jobbar direkt i er data och i era flöden.'],
  ['Flödena byggs', 'Era kontroller, attestregler och rapporter sätts upp i systemet.'],
  ['Ni granskar', 'Ni godkänner det som väntar och stänger perioden.'],
]

function Steps() {
  return (
    <section className="pb-[72px] pt-36 lg:pb-24 lg:pt-44">
      <Container>
        <Head eyebrow="Så går det till" title="Från samtal till drift." />
        <ol className="fade-up fade-d1 mt-10 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="flex flex-col rounded-[18px] border border-line bg-white p-7">
              <span className="text-[13px] font-medium text-muted">Steg {i + 1}</span>
              <h3 className="serif mt-3 text-[19px] leading-[1.05] tracking-[-0.01em]">{t}</h3>
              <p className="mt-2 text-[15px] leading-[1.55] text-muted">{d}</p>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Dark closing band with an e-mail form (sends nothing)                */
/* ------------------------------------------------------------------ */

function Closing() {
  return (
    <ContactBand
      id="kontakt"
      headline
      fade
      title="Berätta om en vanlig månad."
      subject={`Inhouse hos ${BRAND.name}`}
      body={(email) => `Hej!\n\nVi vill veta var timmarna går i vår ekonomi.\nNi når mig på ${email}.\n\nSå ser en vanlig månad ut hos oss:\n`}
      from="inhouse"
    />
  )
}

export default function Inhouse() {
  return (
    <main>
      <Hero />
      <Month />
      <Remove />
      <Steps />
      <Closing />
    </main>
  )
}
