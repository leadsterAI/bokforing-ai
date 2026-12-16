import { Link, BRAND } from '../ui'
import { useKept, indexBelow } from '../keepState'
import { useProgress, part, stage, tick, type Stage } from './motion'
import { Chevron } from './contact'

// The moving picture on the agency pages: a client's history comes over from the
// old program, part by part, while each count ticks up. One run takes 3.2 s and
// starts when the box is half in view; picking another program runs it again.

/** What comes over, its total, and when it starts (a) and is done (b) in the run. */
type MoveRow = { name: string; total: number; a: number; b: number }

const FROM_PROGRAM: MoveRow[] = [
  { name: 'Verifikat sedan 2020', total: 5126, a: 0, b: 0.9 },
  { name: 'Kunder', total: 93, a: 0.12, b: 0.45 },
  { name: 'Leverantörer', total: 38, a: 0.28, b: 0.6 },
  { name: 'Fakturor', total: 614, a: 0.42, b: 0.96 },
]

// A SIE file carries the vouchers, the chart of accounts and the opening balances.
const FROM_SIE: MoveRow[] = [
  { name: 'Verifikat sedan 2020', total: 5126, a: 0.1, b: 0.94 },
  { name: 'Kontoplan', total: 318, a: 0, b: 0.36 },
  { name: 'Ingående balanser', total: 61, a: 0.22, b: 0.55 },
]

// `sie`: the move goes by SIE4 file. The direct move from Fortnox and Spiris is not here yet (the app
// says so too), so their tabs show the file being read; Bokio's runs on the customer's own key.
const SOURCES: { name: string; href?: string; sie?: boolean }[] = [
  { name: 'Fortnox', href: '/byt/fortnox', sie: true },
  { name: 'Bokio', href: '/byt/bokio' },
  { name: 'Spiris', href: '/byt/visma-eekonomi', sie: true },
  { name: 'SIE-fil', sie: true },
]

const MOVE_MS = 3200
const GREEN = '#1f8a4c'

function TickIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden>
      <path d="M3.6 8.4l2.9 2.9 5.9-6.6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** Our b mark at 16 px, for the label line of a window. */
export function Mark16() {
  return <span className="grid h-4 w-4 flex-none place-items-center rounded-[4px] bg-ink text-[8px] font-semibold text-white">b</span>
}

/** A light app window: a label line ("bokföring.ai / page") and a white card inside. */
export function Frame({ page, children }: { page: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-line bg-white/45 p-[7px] sm:p-[9px]">
      <p className="mx-1 mb-[9px] mt-0.5 flex items-center gap-[7px] text-[12px] font-medium leading-[1.2] text-muted">
        <Mark16 />
        {BRAND.displayName}
        <span className="before:mr-[7px] before:text-ink/25 before:content-['/']">{page}</span>
      </p>
      <div className="rounded-xl border border-line bg-white px-2.5 pb-1 pt-2.5 shadow-[0_1px_2px_rgb(26_20_16/0.04),0_18px_40px_-26px_rgb(26_20_16/0.28)] sm:px-3 sm:pb-1.5 sm:pt-3">
        {children}
      </div>
    </div>
  )
}

/** The round mark in front of a row: a grey ring while it waits, a breathing blue dot while it moves, a green tick when done. */
function RowMark({ s }: { s: Stage }) {
  if (s === 'klar') {
    return (
      <span className="grid h-[18px] w-[18px] flex-none place-items-center rounded-full text-white" style={{ background: GREEN }}>
        <TickIcon size={11} />
      </span>
    )
  }
  return (
    <span
      className={`grid h-[18px] w-[18px] flex-none place-items-center rounded-full ${
        s === 'pagar' ? 'shadow-[inset_0_0_0_1.5px_rgb(37_99_235/0.35)]' : 'shadow-[inset_0_0_0_1.5px_rgb(26_20_16/0.16)]'
      }`}
    >
      {s === 'pagar' && <span className="pm-pulse h-2 w-2 rounded-full bg-accent" />}
    </span>
  )
}

/** The pill by the company name: Redo, then Flyttar, then Klart. */
function MovePill({ s }: { s: Stage }) {
  const look = s === 'klar' ? 'bg-[#1f8a4c17] text-[#1a7a42]' : s === 'pagar' ? 'bg-accent/[0.08] text-[#3466d4]' : 'bg-ink/5 text-muted'
  return (
    <span className={`inline-flex flex-none items-center gap-1.5 rounded-full px-[9px] py-1 text-[12px] font-medium transition-colors duration-[250ms] ease-out ${look}`}>
      {s === 'klar' ? <TickIcon size={12} /> : <span className={`h-1.5 w-1.5 rounded-full bg-current ${s === 'pagar' ? 'pm-pulse' : ''}`} />}
      {s === 'klar' ? 'Klart' : s === 'pagar' ? 'Flyttar' : 'Redo'}
    </span>
  )
}

/** Pick the old program, then watch the client's history come over. */
/** fill: take the frame's whole width (their /byraer lets it grow to 600 px), not at most 540 px. */
export function MoveBox({ company = 'Nytt Bolag AB', fill = false }: { company?: string; fill?: boolean }) {
  const [tab, setTab] = useKept('flytt', 0, { ok: indexBelow(SOURCES.length) })
  const { ref, p, restart } = useProgress<HTMLDivElement>(MOVE_MS)
  const src = SOURCES[tab]
  const sie = Boolean(src.sie)
  const from = src.href ? ` från ${src.name}` : ''
  const rows = sie ? FROM_SIE : FROM_PROGRAM
  const s = stage(p)
  const initials = company
    .split(' ')
    .filter((w) => w !== 'AB')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
  const note = s === 'klar' ? (sie ? `Hela SIE-filen${from} är inläst` : `Allt har flyttats från ${src.name}`) : sie ? `Läser in SIE-filen${from}` : `Hämtar från ${src.name}`
  return (
    <div ref={ref} className={`mx-auto w-full ${fill ? '' : 'max-w-[540px]'}`}>
      <div role="tablist" aria-label="Programmet ni flyttar från" className="flex gap-0.5 rounded-[10px] bg-ink/[0.06] p-[3px]">
        {SOURCES.map((x, i) => (
          <button
            key={x.name}
            type="button"
            role="tab"
            aria-selected={i === tab}
            onClick={() => {
              setTab(i)
              restart()
            }}
            className={`tap press flex-1 whitespace-nowrap rounded-lg px-1 py-[7px] text-[13px] min-[360px]:px-2 font-medium transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink ${
              i === tab ? 'bg-white text-ink shadow-[0_1px_2px_rgb(26_20_16/0.08)]' : 'text-[#665a4c] hover:text-ink'
            }`}
          >
            {x.name}
          </button>
        ))}
      </div>
      <div className="mt-3.5">
        <Frame page="Flytt">
          <div className="flex items-center gap-2.5 px-0.5">
            <span className="grid h-8 w-8 flex-none place-items-center rounded-lg bg-ink text-[12px] font-semibold tracking-[0.02em] text-white">{initials}</span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-[14px] font-medium leading-[1.25] text-ink">{company.replace(/ AB$/, '\u00a0AB')}</span>
              <span className="text-[12.5px] leading-[1.3] tabular-nums text-muted">{note}</span>
            </span>
            <MovePill s={s} />
          </div>
          <div className="mx-0.5 mb-1.5 mt-3.5 h-[3px] overflow-hidden rounded-full bg-ink/[0.07]" aria-hidden>
            <span
              className="block h-full origin-left rounded-[inherit] transition-colors duration-[250ms] ease-out"
              style={{ transform: `scaleX(${p})`, background: s === 'klar' ? GREEN : 'var(--color-accent)' }}
            />
          </div>
          <ul>
            {rows.map((r) => {
              const rs = stage(part(p, r.a, r.b))
              return (
                <li key={r.name} className="flex items-center gap-2.5 border-t border-ink/5 px-0.5 py-[9px] first:border-t-0">
                  <RowMark s={rs} />
                  <span className={`min-w-0 flex-1 text-[14px] font-medium leading-[1.25] transition-colors duration-200 ease-out ${rs === 'vantar' ? 'text-ink/60' : 'text-ink'}`}>{r.name}</span>
                  <span className={`flex-none text-[14px] font-medium tabular-nums ${rs === 'vantar' ? 'text-ink/25' : 'text-ink'}`}>{tick(part(p, r.a, r.b), r.total)}</span>
                </li>
              )
            })}
          </ul>
        </Frame>
      </div>
      <div className="mt-3.5 flex items-center justify-between gap-3 px-1 text-[13px]">
        {src.href ? (
          <Link href={src.href} className="tap inline-flex items-center gap-1.5 font-medium text-ink underline underline-offset-[3px]">
            Byt från {src.name}
            <Chevron />
          </Link>
        ) : (
          <span className="text-muted">Briox, Björn Lundén, Wint och andra program går också.</span>
        )}
        <span className="whitespace-nowrap text-muted">Flytten ingår</span>
      </div>
    </div>
  )
}
