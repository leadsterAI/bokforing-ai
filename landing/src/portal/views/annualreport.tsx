// Årsredovisning: the app's one-page årsredovisning (bookkeeping/year-end/arsredovisning,
// classic-page.tsx): the year's eight steps as a rail (StepRail), one section per step under a
// numbered divider (StepSectionHeader), and the document itself (arsredovisning-pdf.tsx) as
// pages in a preview. Every figure is read from the demo's books: the K2 posts, the
// flerårsöversikt, the changes in equity, the notes. A closed demo year has every step done, as
// a filed one does; the open year waits for its bokslut.
import { useMemo, useState, type ReactNode } from 'react'
import { Link, useLocation, useSearch } from 'wouter'
import { Icon } from '../icons'
import { ACCOUNTS, BOARD, OPEN_YEAR, TODAY } from '../model'
import { movement, openingOf, useStore, type Books } from '../store'
import { Badge, Btn, Dialog, Note, Page, Seg, useToast, useKeptHere } from '../ui'
import { dateText, num } from '../format'
import { saveBlob, zip } from '../xlsx'

/** What happened to each closed demo year, on the dates the Bokslut page lists. */
const FILED: Record<number, { closed: string; locked: string; signed: [string, string]; agm: string; filed: string; registered: string; caseNo: string; events: string; staff: number }> = {
  2025: {
    closed: '2026-05-21',
    locked: '2026-05-25',
    signed: ['2026-05-26', '2026-05-27'],
    agm: '2026-06-12',
    filed: '2026-06-22',
    registered: '2026-06-26',
    caseNo: '214733/2026',
    events: 'I mars anställdes en designer, och i september köptes skärmar och dockningsstationer till kontoret.',
    staff: 3,
  },
  2024: {
    closed: '2025-05-15',
    locked: '2025-05-19',
    signed: ['2025-05-20', '2025-05-20'],
    agm: '2025-06-04',
    filed: '2025-06-18',
    registered: '2025-06-24',
    caseNo: '187295/2025',
    events: 'I mars köptes tre nya datorer till de anställda.',
    staff: 2,
  },
}

const DESCRIPTION =
  'Bolaget bygger webbtjänster och appar åt små och medelstora företag, och sköter drift och support av dem. Bolaget har sitt säte i Göteborg.'

/** A long name breaks only at its soft hyphen, as the app's labels do. */
const STEPS = ['Bokslut', 'Omfattning', 'Innehåll', 'Styrelse', 'Låsning', 'Under\u00adskrifter', 'Års\u00adstämma', 'Inlämning'] as const

// ---------------------------------------------------------------- the figures

type Kind = 'head' | 'sub' | 'post' | 'sum' | 'grand'
type StRow = { label: string; kind: Kind; cur?: number; prev?: number | null; note?: number }

const inRange = (m: Record<string, number>, lo: number, hi: number) =>
  Object.entries(m).reduce((s, [a, v]) => (Number(a) >= lo && Number(a) <= hi ? s + v : s), 0)

/** The year's K2 posts, read from its movements and its closing balances. */
function postsOf(b: Books, y: number) {
  const m = movement(b, `${y}-01-01`, `${y}-12-31`)
  const ib = openingOf(b, y)
  const ub: Record<string, number> = { ...ib }
  for (const [a, v] of Object.entries(m)) if (Number(a[0]) <= 2) ub[a] = (ub[a] ?? 0) + v
  const bal = (lo: number, hi: number) => inRange(ub, lo, hi)
  // Income statement: income as positive, costs as negative, as the report prints them.
  const revenue = -inRange(m, 3000, 3799)
  const otherIncome = -inRange(m, 3800, 3999)
  const goods = -inRange(m, 4000, 4999)
  const external = -inRange(m, 5000, 6999)
  const staff = -inRange(m, 7000, 7699)
  const depreciation = -inRange(m, 7700, 7899)
  const otherCost = -inRange(m, 7900, 7999)
  const financial = -inRange(m, 8000, 8799)
  const appropriations = -inRange(m, 8800, 8899)
  const tax = -inRange(m, 8900, 8999)
  const operating = revenue + otherIncome + goods + external + staff + depreciation + otherCost
  const afterFinancial = operating + financial
  const beforeTax = afterFinancial + appropriations
  const result = beforeTax + tax
  // Balance sheet. The tax account and the tax debts net out: whichever way they lean decides
  // whether they are a receivable or a debt.
  const taxNet = bal(1630, 1639) + bal(2500, 2599)
  const fixed = bal(1000, 1499)
  const receivables = bal(1500, 1599)
  const otherReceivables = bal(1600, 1699) - bal(1630, 1639) + Math.max(0, taxNet)
  const prepaid = bal(1700, 1799)
  const otherCurrent = bal(1800, 1899)
  const cash = bal(1900, 1999)
  const shareCapital = -bal(2080, 2089)
  const retained = -(bal(2000, 2079) + bal(2090, 2099))
  const suppliers = -bal(2440, 2449)
  const taxDebts = Math.max(0, -taxNet)
  const otherDebts = -(bal(2000, 2999) - bal(2000, 2099) - bal(2440, 2449) - bal(2500, 2599) - bal(2900, 2999))
  const accrued = -bal(2900, 2999)
  const assets = fixed + receivables + otherReceivables + prepaid + otherCurrent + cash
  const equity = shareCapital + retained + result
  const debts = suppliers + taxDebts + otherDebts + accrued
  return {
    revenue, otherIncome, goods, external, staff, depreciation, otherCost, operating, financial, afterFinancial, appropriations, beforeTax, tax, result,
    fixed, receivables: receivables, otherReceivables: otherReceivables + otherCurrent, prepaid, cash, assets,
    shareCapital, retained, equity, suppliers, taxDebts, otherDebts, accrued, debts,
    // Fixed assets for the note: cost and accumulated depreciation, at the start and the end.
    costIn: inRange(ib, 1200, 1228), costOut: inRange(ub, 1200, 1228),
    depIn: inRange(ib, 1229, 1229), depOut: inRange(ub, 1229, 1229),
  }
}
type Posts = ReturnType<typeof postsOf>

function incomeRows(c: Posts, p: Posts | null): StRow[] {
  const r = (label: string, k: keyof Posts, kind: Kind = 'post', note?: number): StRow => ({ label, kind, cur: c[k], prev: p ? p[k] : null, note })
  const rows: StRow[] = [
    { label: 'Rörelseintäkter, lagerförändringar m.m.', kind: 'head' },
    r('Nettoomsättning', 'revenue'),
  ]
  if (c.otherIncome || p?.otherIncome) rows.push(r('Övriga rörelseintäkter', 'otherIncome'))
  rows.push({ label: 'Summa rörelseintäkter, lagerförändringar m.m.', kind: 'sum', cur: c.revenue + c.otherIncome, prev: p ? p.revenue + p.otherIncome : null })
  rows.push({ label: 'Rörelsekostnader', kind: 'head' })
  if (c.goods || p?.goods) rows.push(r('Råvaror och förnödenheter', 'goods'))
  rows.push(r('Övriga externa kostnader', 'external'), r('Personalkostnader', 'staff', 'post', 2))
  rows.push(r('Av- och nedskrivningar av materiella och immateriella anläggningstillgångar', 'depreciation'))
  if (c.otherCost || p?.otherCost) rows.push(r('Övriga rörelsekostnader', 'otherCost'))
  const costs = (x: Posts) => x.goods + x.external + x.staff + x.depreciation + x.otherCost
  rows.push({ label: 'Summa rörelsekostnader', kind: 'sum', cur: costs(c), prev: p ? costs(p) : null })
  rows.push(r('Rörelseresultat', 'operating', 'sum'))
  if (c.financial || p?.financial) rows.push({ label: 'Finansiella poster', kind: 'head' }, r('Summa finansiella poster', 'financial', 'sum'))
  rows.push(r('Resultat efter finansiella poster', 'afterFinancial', 'sum'))
  if (c.appropriations || p?.appropriations) rows.push(r('Bokslutsdispositioner', 'appropriations'))
  rows.push(r('Resultat före skatt', 'beforeTax', 'sum'))
  rows.push({ label: 'Skatter', kind: 'head' }, r('Skatt på årets resultat', 'tax'))
  rows.push(r('Årets resultat', 'result', 'grand'))
  return rows
}

function assetRows(c: Posts, p: Posts | null): StRow[] {
  const r = (label: string, k: keyof Posts, kind: Kind = 'post', note?: number): StRow => ({ label, kind, cur: c[k], prev: p ? p[k] : null, note })
  const current = (x: Posts) => x.receivables + x.otherReceivables + x.prepaid
  return [
    { label: 'Anläggningstillgångar', kind: 'head' },
    { label: 'Materiella anläggningstillgångar', kind: 'sub' },
    r('Inventarier, verktyg och installationer', 'fixed', 'post', 3),
    r('Summa anläggningstillgångar', 'fixed', 'sum'),
    { label: 'Omsättningstillgångar', kind: 'head' },
    { label: 'Kortfristiga fordringar', kind: 'sub' },
    r('Kundfordringar', 'receivables'),
    r('Övriga fordringar', 'otherReceivables'),
    ...(c.prepaid || p?.prepaid ? [r('Förutbetalda kostnader och upplupna intäkter', 'prepaid')] : []),
    { label: 'Summa kortfristiga fordringar', kind: 'sum', cur: current(c), prev: p ? current(p) : null },
    { label: 'Kassa och bank', kind: 'sub' },
    r('Kassa och bank', 'cash'),
    { label: 'Summa omsättningstillgångar', kind: 'sum', cur: current(c) + c.cash, prev: p ? current(p) + p.cash : null },
    r('Summa tillgångar', 'assets', 'grand'),
  ]
}

function equityRows(c: Posts, p: Posts | null): StRow[] {
  const r = (label: string, k: keyof Posts, kind: Kind = 'post'): StRow => ({ label, kind, cur: c[k], prev: p ? p[k] : null })
  const rows: StRow[] = [
    { label: 'Eget kapital', kind: 'head' },
    { label: 'Bundet eget kapital', kind: 'sub' },
    r('Aktiekapital', 'shareCapital'),
    { label: 'Fritt eget kapital', kind: 'sub' },
    r('Balanserat resultat', 'retained'),
    r('Årets resultat', 'result'),
    r('Summa eget kapital', 'equity', 'sum'),
    { label: 'Kortfristiga skulder', kind: 'head' },
    r('Leverantörsskulder', 'suppliers'),
  ]
  if (c.taxDebts || p?.taxDebts) rows.push(r('Skatteskulder', 'taxDebts'))
  rows.push(r('Övriga skulder', 'otherDebts'))
  if (c.accrued || p?.accrued) rows.push(r('Upplupna kostnader och förutbetalda intäkter', 'accrued'))
  rows.push(r('Summa kortfristiga skulder', 'debts', 'sum'))
  rows.push({ label: 'Summa eget kapital och skulder', kind: 'grand', cur: c.equity + c.debts, prev: p ? p.equity + p.debts : null })
  return rows
}

// ---------------------------------------------------------------- the page

type StepState = 'done' | 'current' | 'upcoming'

/** The app's StackedStepRail: one equal column per step, the label and status under each dot
 * (dots only on a phone, where each section's own heading names its step). */
function StepRail({ steps, onSelect }: { steps: { label: string; state: StepState; sub?: string }[]; onSelect: (i: number) => void }) {
  return (
    <nav aria-label="Årsredovisningens steg" className="pa-steprail">
      <ol style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
        {steps.map((s, i) => (
          <li key={s.label}>
            {i > 0 && <span className="pa-steprail-line" data-done={steps[i - 1].state === 'done' ? '1' : undefined} aria-hidden />}
            {/* The name is the visible label and status (kept for screen readers where a phone shows dots only). */}
            <button type="button" aria-current={s.state === 'current' ? 'step' : undefined} onClick={() => onSelect(i)} data-state={s.state}>
              <span className="pa-stepdot" aria-hidden>{s.state === 'done' ? <Icon name="check" /> : i + 1}</span>
              <span className="pa-steprail-text">
                <span className="pa-steprail-label">{s.label}</span>
                {s.sub && <span className="pa-steprail-sub">{s.sub}</span>}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  )
}

function StepHead({ n, title }: { n: number; title: string }) {
  return (
    <div className="pa-stephead" id={`ar-steg-${n}`}>
      <h2>
        <span className="pa-num">{n}.</span> {title}
      </h2>
      <span aria-hidden />
    </div>
  )
}

/** One answered question: the question, and the answer on the right. */
function Answer({ q, a }: { q: string; a: ReactNode }) {
  return (
    <li className="pa-ar-answer">
      <span>{q}</span>
      <span className="pa-strong">{a}</span>
    </li>
  )
}

const signerRole = (role: string) =>
  role === 'Ordförande och VD' ? 'Styrelseordförande, verkställande direktör' : role === 'Ledamot' ? 'Styrelseledamot' : role
const signers = BOARD.filter((m) => m.role !== 'Suppleant')

export function ArsredovisningPage() {
  const { books: b } = useStore()
  const toast = useToast()
  // useSearch, not useQuery: a link to another year is the same page with another ?ar.
  const asked = Number(new URLSearchParams(useSearch()).get('ar'))
  const closedYears = b.demo ? (Object.keys(FILED).map(Number).filter((y) => b.years.includes(y)) as number[]).sort((x, z) => z - x) : []
  const y = asked && (b.years.includes(asked) || asked === OPEN_YEAR) ? asked : b.year && b.year !== OPEN_YEAR && FILED[b.year] ? b.year : closedYears[0] ?? b.year ?? OPEN_YEAR
  const filed = b.demo ? FILED[y] : undefined
  const [doc, setDoc] = useState(false)
  const name = b.name
  const org = b.org

  const steps = STEPS.map((label, i) => {
    if (filed) {
      const sub = i === 4 ? 'version 1' : i === 5 ? `${signers.length} av ${signers.length}` : 'klart'
      return { label, state: 'done' as StepState, sub }
    }
    return { label, state: (i === 0 ? 'current' : 'upcoming') as StepState, sub: i === 0 ? 'nästa' : undefined }
  })
  // Every step on the rail leads to its section, Bokslut too (it did nothing; rule: every button does something).
  const go = (i: number) => document.getElementById(`ar-steg-${i + 1}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  if (b.form !== 'AB') {
    return (
      <Page title="Årsredovisning">
        <Note>Årsredovisning upprättas av aktiebolag. En enskild firma gör ett förenklat årsbokslut och lämnar NE-bilagan med sin inkomstdeklaration.</Note>
      </Page>
    )
  }

  return (
    <Page title={`Årsredovisning ${y}`} meta={<span>{org ? `${name} · ${org}` : name}</span>}>
      <div className="pa-stack">
        <div>
          <StepRail
            steps={steps}
            onSelect={go}
          />
          <p className="pa-ar-next">
            {filed ? (
              <span className="pa-muted">Alla steg är klara.</span>
            ) : (
              <>
                <span className="pa-muted">Nästa steg:</span> Gör bokslutet för räkenskapsåret. Årsredovisningen bygger på det stängda året.{' '}
                <Link href="/bookkeeping/year-end" className="pa-link">Öppna bokslutet</Link>
              </>
            )}
          </p>
        </div>

        {!filed ? (
          <OpenYear y={y} closed={closedYears} />
        ) : (
          <FiledYear y={y} filed={filed} onOpen={() => setDoc(true)} onToast={toast} />
        )}
      </div>
      {filed && <DocumentDialog open={doc} onClose={() => setDoc(false)} b={b} y={y} filed={filed} name={name} org={org} />}
    </Page>
  )
}

/** The open year: nothing to report until its bokslut is made. */
function OpenYear({ y, closed }: { y: number; closed: number[] }) {
  const ends = `${y}-12-31`
  return (
    <div className="pa-stack-sm">
      <StepHead n={1} title="Bokslut" />
      <p className="pa-lead" style={{ maxWidth: 560 }}>
        Räkenskapsåret slutar {dateText(ends)}. När bokslutet är gjort fylls årsredovisningen i från bokföringen: resultaträkning, balansräkning, flerårsöversikt och noter.
        {ends > TODAY ? ' Versionen kan låsas för underskrift först när året är slut.' : ''}
      </p>
      {closed.length > 0 && (
        <ul className="pa-list">
          {closed.map((c) => (
            <li key={c} className="pa-li is-link">
              <span className="pa-li-icon"><Icon name="documentCheck" /></span>
              <Link href={`/bookkeeping/year-end/arsredovisning?ar=${c}`} className="pa-li-main pa-stretch">
                <span className="pa-li-title" style={{ display: 'block' }}>Årsredovisning {c}</span>
                <span className="pa-li-sub" style={{ display: 'block' }}>Registrerad hos Bolagsverket {dateText(FILED[c].registered)}</span>
              </Link>
              <Icon name="chevronRight" className="pa-li-go" />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function FiledYear({ y, filed, onOpen, onToast }: { y: number; filed: (typeof FILED)[number]; onOpen: () => void; onToast: ReturnType<typeof useToast> }) {
  return (
    <>
      <section className="pa-stack-sm">
        <StepHead n={2} title="Omfattning och regelverk" />
        <ul className="pa-ar-answers">
          <Answer q="Är bolaget ett publikt aktiebolag?" a="Nej" />
          <Answer q="Är bolaget i likvidation?" a="Nej" />
          <Answer q="Är värdepapper som bolaget självt har gett ut upptagna till handel på en reglerad marknad?" a="Nej" />
          <Answer q="Är bolaget moderföretag?" a="Nej" />
          <Answer q="Krävs revisionsberättelse för året?" a="Nej" />
          <Answer q="Redovisningsvaluta" a="SEK" />
          <Answer q="Regelverk" a="K2 (BFNAR 2016:10)" />
        </ul>
      </section>

      <section className="pa-stack-sm">
        <StepHead n={3} title="Innehåll: förvaltningsberättelse och noter" />
        <div className="pa-ar-texts">
          <TextBlock label="Verksamhetsbeskrivning">{DESCRIPTION}</TextBlock>
          <TextBlock label="Väsentliga händelser">{filed.events}</TextBlock>
          <TextBlock label="Resultatdisposition">Styrelsen föreslår att årets resultat balanseras i ny räkning.</TextBlock>
          <TextBlock label="Föreslagen utdelning (kr)"><span className="pa-num">0</span></TextBlock>
          <TextBlock label="Medelantal anställda"><span className="pa-num">{filed.staff}</span></TextBlock>
        </div>
        <p className="pa-ar-ok"><Icon name="checkCircle" /> Innehållet är granskat</p>
      </section>

      <section className="pa-stack-sm">
        <StepHead n={4} title="Styrelse och VD" />
        <ul className="pa-list">
          {signers.map((m) => (
            <li key={m.name} className="pa-li">
              <span className="pa-li-icon"><Icon name="user" /></span>
              <div className="pa-li-main">
                <p className="pa-li-title">{m.name}</p>
                <p className="pa-li-sub">{signerRole(m.role)}</p>
              </div>
            </li>
          ))}
        </ul>
        <p className="pa-ar-ok"><Icon name="checkCircle" /> Styrelse och VD är kontrollerade mot Bolagsverket</p>
      </section>

      <section className="pa-stack-sm">
        <StepHead n={5} title="Granska och lås" />
        <p className="pa-ar-ok"><Icon name="checkCircle" /> Inga blockerande fel</p>
        <div>
          <h3 className="pa-ar-minihead">Versioner och dokument</h3>
          <ul className="pa-list">
            <li className="pa-li">
              <span className="pa-li-icon"><Icon name="lockClosed" /></span>
              <div className="pa-li-main">
                <p className="pa-li-title">Version 1</p>
                <p className="pa-li-sub">Låst för underskrift {dateText(filed.locked)}</p>
              </div>
              <span className="pa-li-acts" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Badge tone="ok">Registrerad</Badge>
                <Btn icon="documentText" onClick={onOpen}>Öppna PDF</Btn>
              </span>
            </li>
          </ul>
        </div>
      </section>

      <section className="pa-stack-sm">
        <StepHead n={6} title="Underskrifter" />
        <ul className="pa-list">
          {signers.map((m, i) => (
            <li key={m.name} className="pa-li">
              <span className="pa-li-icon" style={{ color: 'var(--pa-success)' }}><Icon name="checkCircle" /></span>
              <div className="pa-li-main">
                <p className="pa-li-title">{m.name}</p>
                <p className="pa-li-sub">Skrev under med BankID {dateText(filed.signed[i] ?? filed.signed[0])}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="pa-stack-sm">
        <StepHead n={7} title="Årsstämma" />
        <ul className="pa-ar-answers">
          <Answer q="Datum för årsstämman" a={<span className="pa-num">{filed.agm}</span>} />
          <Answer q="Stämmans beslut om resultatdisposition" a="Styrelsens förslag godkändes" />
        </ul>
      </section>

      <section className="pa-stack-sm">
        <StepHead n={8} title="Inlämning" />
        <ul className="pa-list">
          <li className="pa-li">
            <span className="pa-li-icon" style={{ color: 'var(--pa-success)' }}><Icon name="checkCircle" /></span>
            <div className="pa-li-main">
              <p className="pa-li-title is-wrap">
                Senast hos Bolagsverket för räkenskapsåret <span className="pa-nowrap">{y}-01-01</span> till <span className="pa-nowrap">{y}-12-31</span>: årsredovisningen är registrerad.
              </p>
              <p className="pa-li-sub">Inlämnad digitalt {dateText(filed.filed)} · registrerad {dateText(filed.registered)} · ärende {filed.caseNo}</p>
            </div>
            <span className="pa-li-acts">
              <Btn icon="arrowDownTray" onClick={() => onToast('Demoföretag', 'Här laddas den inlämnade årsredovisningen ner som PDF. Öppna den i stället för att läsa den här.')}>
                Ladda ner
              </Btn>
            </span>
          </li>
        </ul>
      </section>
    </>
  )
}

function TextBlock({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="pa-ar-text">
      <p className="pa-label">{label}</p>
      <p>{children}</p>
    </div>
  )
}

// ---------------------------------------------------------------- the document

function Amount({ v }: { v: number | null | undefined }) {
  if (v === null || v === undefined) return <td />
  return <td className="is-r">{num(v)}</td>
}

function Statement({ rows, head, prev }: { rows: StRow[]; head?: [string, string]; prev: boolean }) {
  const notes = rows.some((r) => r.note)
  return (
    <table className="pa-doc-table">
      {head && (
        <thead>
          <tr>
            <th />
            {notes && <th className="is-note">Not</th>}
            <th className="is-r">{head[0]}</th>
            {prev && <th className="is-r">{head[1]}</th>}
          </tr>
        </thead>
      )}
      <tbody>
        {rows.map((r, i) => (
          <tr key={`${r.label}-${i}`} className={`is-${r.kind}`}>
            <td>{r.label}</td>
            {notes && <td className="is-note">{r.note ?? ''}</td>}
            {r.kind === 'head' || r.kind === 'sub' ? (
              <>
                <td />
                {prev && <td />}
              </>
            ) : (
              <>
                <Amount v={r.cur} />
                {prev && <Amount v={r.prev} />}
              </>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Sheet({ name, org, y, label, children }: { name: string; org: string; y: number; label: string; children: ReactNode }) {
  return (
    <article className="pa-doc-page" aria-label={label}>
      <div className="pa-doc-sheet">
        <header>
          <span>{name} · {org}</span>
          <span>Årsredovisning {y}</span>
        </header>
        <div className="pa-doc-body">{children}</div>
        <footer>{label}</footer>
      </div>
    </article>
  )
}

function DocumentDialog({ open, onClose, b, y, filed, name, org }: { open: boolean; onClose: () => void; b: Books; y: number; filed: (typeof FILED)[number]; name: string; org: string }) {
  const toast = useToast()
  const prevYear = b.years.includes(y - 1) ? y - 1 : null
  const cur = useMemo(() => postsOf(b, y), [b, y])
  const prev = useMemo(() => (prevYear ? postsOf(b, prevYear) : null), [b, prevYear])
  if (!open) return null
  const years = [y, ...(prevYear ? [prevYear] : [])]
  const overview = years.map((yy) => {
    const p = yy === y ? cur : (prev as Posts)
    return { y: yy, revenue: p.revenue, after: p.afterFinancial, solidity: p.assets ? Math.round((p.equity / p.assets) * 100) : 0 }
  })
  // Changes in equity: last year's result is carried forward at the AGM, this year's arrives.
  const prevResult = prev ? prev.result : 0
  const retainedIn = cur.retained - prevResult
  const eqRows: [string, number | null, number | null, number | null][] = [
    ['Belopp vid årets ingång', cur.shareCapital, retainedIn, prevResult],
    ['Balanseras i ny räkning', null, prevResult, -prevResult],
    ['Årets resultat', null, null, cur.result],
    ['Belopp vid årets utgång', cur.shareCapital, cur.retained, cur.result],
  ]
  const free = cur.retained + cur.result
  const signPlace = `Göteborg den ${longDate(filed.signed[1] ?? filed.signed[0])}`
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Årsredovisning ${y}`}
      doc
      headExtra={
        <Btn size="tb" icon="arrowDownTray" onClick={() => toast('Demoföretag', 'I appen laddas PDF:en ner här. Demon visar den bara.')}>
          Ladda ner
        </Btn>
      }
    >
      <div className="pa-doc">
        <Sheet name={name} org={org} y={y} label="Försättssida">
          <div className="pa-doc-cover">
            <h1>Årsredovisning</h1>
            <p className="pa-doc-subtitle">för räkenskapsåret {y}-01-01 till {y}-12-31</p>
            <p>{name}</p>
            <p>Organisationsnummer: {org}</p>
            <p>Säte: {b.co.seat}</p>
          </div>
        </Sheet>

        <Sheet name={name} org={org} y={y} label="Förvaltningsberättelse">
          <h2>Förvaltningsberättelse</h2>
          <h3>Verksamhet</h3>
          <p>{DESCRIPTION}</p>
          <h3>Väsentliga händelser under räkenskapsåret</h3>
          <p>{filed.events}</p>
          <h3>Flerårsöversikt (kr)</h3>
          <table className="pa-doc-table">
            <thead>
              <tr>
                <th />
                {overview.map((o) => (
                  <th key={o.y} className="is-r">{o.y}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr><td>Nettoomsättning</td>{overview.map((o) => <td key={o.y} className="is-r">{num(o.revenue)}</td>)}</tr>
              <tr><td>Resultat efter finansiella poster</td>{overview.map((o) => <td key={o.y} className="is-r">{num(o.after)}</td>)}</tr>
              <tr><td>Soliditet (%)</td>{overview.map((o) => <td key={o.y} className="is-r">{o.solidity}</td>)}</tr>
            </tbody>
          </table>
          <h3>Förändring av eget kapital (kr)</h3>
          <table className="pa-doc-table is-equity">
            <thead>
              <tr>
                <th />
                <th className="is-r">Aktiekapital</th>
                <th className="is-r">Balanserat resultat</th>
                <th className="is-r">Årets resultat</th>
                <th className="is-r">Totalt</th>
              </tr>
            </thead>
            <tbody>
              {eqRows.map(([label, a, r, res], i) => (
                <tr key={label} className={i === eqRows.length - 1 ? 'is-sum' : undefined}>
                  <td>{label}</td>
                  <td className="is-r">{a === null ? '' : num(a)}</td>
                  <td className="is-r">{r === null ? '' : num(r)}</td>
                  <td className="is-r">{res === null ? '' : num(res)}</td>
                  <td className="is-r">{num((a ?? 0) + (r ?? 0) + (res ?? 0))}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <h3>Förslag till resultatdisposition</h3>
          <p>Styrelsen föreslår att årets resultat balanseras i ny räkning.</p>
          <table className="pa-doc-table">
            <tbody>
              <tr><td>Balanserat resultat</td><td className="is-r">{num(cur.retained)}</td></tr>
              <tr><td>Fri överkursfond</td><td className="is-r">0</td></tr>
              <tr><td>Årets resultat</td><td className="is-r">{num(cur.result)}</td></tr>
              <tr className="is-sum"><td>Summa till årsstämmans förfogande</td><td className="is-r">{num(free)}</td></tr>
              <tr><td>Föreslagen utdelning</td><td className="is-r">0</td></tr>
              <tr className="is-sum"><td>Balanseras i ny räkning</td><td className="is-r">{num(free)}</td></tr>
            </tbody>
          </table>
        </Sheet>

        <Sheet name={name} org={org} y={y} label="Resultaträkning">
          <h2>Resultaträkning (kr)</h2>
          <Statement rows={incomeRows(cur, prev)} head={[`${y}`, prevYear ? `${prevYear}` : '']} prev={!!prev} />
        </Sheet>

        <Sheet name={name} org={org} y={y} label="Balansräkning">
          <h2>Tillgångar (kr)</h2>
          <Statement rows={assetRows(cur, prev)} head={[`${y}-12-31`, prevYear ? `${prevYear}-12-31` : '']} prev={!!prev} />
          <h2 className="pa-doc-gap">Eget kapital och skulder (kr)</h2>
          <Statement rows={equityRows(cur, prev)} prev={!!prev} />
        </Sheet>

        <Sheet name={name} org={org} y={y} label="Noter">
          <h2>Noter</h2>
          <h3>Not 1: Redovisningsprinciper</h3>
          <p>Årsredovisningen är upprättad enligt årsredovisningslagen och BFNAR 2016:10 Årsredovisning i mindre företag (K2).</p>
          <p>Inventarier skrivs av linjärt över den bedömda nyttjandeperioden: datorer och skärmar på 3 år, möbler på 5 år.</p>
          <h3>Not 2: Medelantalet anställda</h3>
          <table className="pa-doc-table">
            <thead>
              <tr><th /><th className="is-r">{y}</th>{prevYear && <th className="is-r">{prevYear}</th>}</tr>
            </thead>
            <tbody>
              <tr><td>Medelantalet anställda</td><td className="is-r">{filed.staff}</td>{prevYear && <td className="is-r">{FILED[prevYear]?.staff ?? ''}</td>}</tr>
            </tbody>
          </table>
          <h3>Not 3: Inventarier, verktyg och installationer</h3>
          <table className="pa-doc-table">
            <thead>
              <tr><th /><th className="is-r">{y}-12-31</th>{prev && <th className="is-r">{prevYear}-12-31</th>}</tr>
            </thead>
            <tbody>
              {(
                [
                  ['Ingående anskaffningsvärden', cur.costIn, prev?.costIn],
                  ['Inköp', cur.costOut - cur.costIn, prev ? prev.costOut - prev.costIn : undefined],
                  ['Utgående anskaffningsvärden', cur.costOut, prev?.costOut, true],
                  ['Ingående avskrivningar', cur.depIn, prev?.depIn],
                  ['Årets avskrivningar', cur.depOut - cur.depIn, prev ? prev.depOut - prev.depIn : undefined],
                  ['Utgående avskrivningar', cur.depOut, prev?.depOut, true],
                  ['Redovisat värde', cur.costOut + cur.depOut, prev ? prev.costOut + prev.depOut : undefined, true],
                ] as [string, number, number | undefined, boolean?][]
              ).map(([label, a, p, sum]) => (
                <tr key={label} className={sum ? 'is-sum' : undefined}>
                  <td>{label}</td>
                  <td className="is-r">{num(a)}</td>
                  {prev && <td className="is-r">{p === undefined ? '' : num(p)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </Sheet>

        <Sheet name={name} org={org} y={y} label="Underskrifter">
          <h2>Underskrifter</h2>
          <p>{signPlace}</p>
          <div className="pa-doc-signs">
            {signers.map((m, i) => (
              <div key={m.name} className="pa-doc-sign">
                <p className="pa-doc-signed">Undertecknad med BankID {filed.signed[i] ?? filed.signed[0]}</p>
                <p className="pa-doc-signname">{m.name}</p>
                <p>{signerRole(m.role)}</p>
              </div>
            ))}
          </div>
        </Sheet>

        <Sheet name={name} org={org} y={y} label="Fastställelseintyg">
          <h2>Fastställelseintyg</h2>
          <p>
            Undertecknad styrelseledamot, närvarande vid årsstämman, intygar härmed att resultaträkningen och balansräkningen har fastställts på årsstämma den {filed.agm} och att årsstämman beslutade om disposition av bolagets resultat i enlighet med vad som anges nedan.
          </p>
          <p>
            Jag intygar också att årsredovisningen ger en rättvisande bild av företagets ställning och resultat samt att förvaltningsberättelsen ger en rättvisande översikt över utvecklingen av företagets verksamhet, ställning och resultat.
          </p>
          <h3>Stämmans beslut om resultatdisposition</h3>
          <p>Årsstämman beslutade att godkänna styrelsens förslag: Styrelsen föreslår att årets resultat balanseras i ny räkning.</p>
          <div className="pa-doc-signs">
            <div className="pa-doc-sign">
              <p className="pa-doc-signed">Undertecknad med BankID {filed.agm}</p>
              <p className="pa-doc-signname">{signers[0].name}</p>
              <p>Styrelseledamot</p>
            </div>
          </div>
        </Sheet>
      </div>
    </Dialog>
  )
}

const MONTH_LONG = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december']
function longDate(iso: string): string {
  const [yy, m, d] = iso.split('-').map(Number)
  return `${d} ${MONTH_LONG[m - 1]} ${yy}`
}

/** For the Bokslut page and the report library: where a year's årsredovisning opens. */
export { arsredovisningHref } from './ledger'

// ---------------------------------------------------------------- INK2

/** One ruta of the declaration: its point on the form, its SRU field, its label and amount, and the
 * accounts behind it (as the app's DeclarationRutaRow opens them). */
type Ruta = { point: string; field: string; label: string; amount: number; accounts: [string, number][] }

const SIGN_DEBIT = 1
const SIGN_CREDIT = -1

/** The year's INK2: the räkenskapsschema (INK2R) from the same posts as the årsredovisning, the tax
 * adjustments (INK2S) and punkt 1.1 (reports/ink2, ink2-engine.ts). */
function ink2Of(b: Books, y: number) {
  const p = postsOf(b, y)
  const m = movement(b, `${y}-01-01`, `${y}-12-31`)
  const ib = openingOf(b, y)
  const ub: Record<string, number> = { ...ib }
  for (const [a, v] of Object.entries(m)) if (Number(a[0]) <= 2) ub[a] = (ub[a] ?? 0) + v
  const accs = (src: Record<string, number>, lo: number, hi: number, sign: number, skip: number[] = []): [string, number][] =>
    Object.entries(src)
      .filter(([a, v]) => Number(a) >= lo && Number(a) <= hi && !skip.includes(Number(a)) && Math.round(v) !== 0)
      .sort(([a], [z]) => a.localeCompare(z))
      .map(([a, v]) => [a, v * sign])
  const taxNet = inRange(ub, 1630, 1639) + inRange(ub, 2500, 2599)
  const taxAccs = [...accs(ub, 1630, 1639, SIGN_DEBIT), ...accs(ub, 2500, 2599, SIGN_DEBIT)]
  const assets: Ruta[] = [
    { point: '2.4', field: '7215', label: 'Maskiner och inventarier', amount: p.fixed, accounts: accs(ub, 1000, 1499, SIGN_DEBIT) },
    { point: '2.19', field: '7251', label: 'Kundfordringar', amount: p.receivables, accounts: accs(ub, 1500, 1599, SIGN_DEBIT) },
    { point: '2.21', field: '7261', label: 'Övriga fordringar', amount: p.otherReceivables, accounts: [...accs(ub, 1600, 1699, SIGN_DEBIT, [1630, 1631, 1632, 1633, 1634, 1635, 1636, 1637, 1638, 1639]), ...accs(ub, 1800, 1899, SIGN_DEBIT), ...(taxNet > 0 ? taxAccs : [])] },
    { point: '2.23', field: '7263', label: 'Förutbetalda kostnader och upplupna intäkter', amount: p.prepaid, accounts: accs(ub, 1700, 1799, SIGN_DEBIT) },
    { point: '2.26', field: '7281', label: 'Kassa, bank och redovisningsmedel', amount: p.cash, accounts: accs(ub, 1900, 1999, SIGN_DEBIT) },
  ]
  const equity: Ruta[] = [
    { point: '2.27', field: '7301', label: 'Bundet eget kapital', amount: p.shareCapital, accounts: accs(ub, 2080, 2089, SIGN_CREDIT) },
    { point: '2.28', field: '7302', label: 'Fritt eget kapital', amount: p.retained + p.result, accounts: [...accs(ub, 2000, 2079, SIGN_CREDIT), ...accs(ub, 2090, 2099, SIGN_CREDIT), ['2099', p.result]] },
    { point: '2.45', field: '7365', label: 'Leverantörsskulder', amount: p.suppliers, accounts: accs(ub, 2440, 2449, SIGN_CREDIT) },
    { point: '2.48', field: '7369', label: 'Övriga skulder (kortfristiga)', amount: p.otherDebts, accounts: [...accs(ub, 2100, 2439, SIGN_CREDIT), ...accs(ub, 2450, 2499, SIGN_CREDIT), ...accs(ub, 2600, 2899, SIGN_CREDIT)] },
    { point: '2.49', field: '7368', label: 'Skatteskulder', amount: p.taxDebts, accounts: taxNet < 0 ? taxAccs.map(([a, v]) => [a, -v] as [string, number]) : [] },
    { point: '2.50', field: '7370', label: 'Upplupna kostnader och förutbetalda intäkter', amount: p.accrued, accounts: accs(ub, 2900, 2999, SIGN_CREDIT) },
  ]
  const income: Ruta[] = [
    { point: '3.1', field: '7410', label: 'Nettoomsättning', amount: p.revenue, accounts: accs(m, 3000, 3799, SIGN_CREDIT) },
    { point: '3.4', field: '7413', label: 'Övriga rörelseintäkter', amount: p.otherIncome, accounts: accs(m, 3800, 3999, SIGN_CREDIT) },
    { point: '3.5', field: '7511', label: 'Råvaror och förnödenheter', amount: p.goods, accounts: accs(m, 4000, 4999, SIGN_CREDIT) },
    { point: '3.7', field: '7513', label: 'Övriga externa kostnader', amount: p.external, accounts: accs(m, 5000, 6999, SIGN_CREDIT) },
    { point: '3.8', field: '7514', label: 'Personalkostnader', amount: p.staff, accounts: accs(m, 7000, 7699, SIGN_CREDIT) },
    { point: '3.9', field: '7515', label: 'Av- och nedskrivningar', amount: p.depreciation, accounts: accs(m, 7700, 7899, SIGN_CREDIT) },
    { point: '3.25', field: '7528', label: 'Skatt på årets resultat', amount: p.tax, accounts: accs(m, 8900, 8999, SIGN_CREDIT) },
    { point: '3.26', field: '7450', label: 'Årets resultat (vinst)', amount: Math.max(0, p.result), accounts: [] },
  ].filter((r) => r.amount !== 0) as Ruta[]
  // INK2S: the result, the tax added back (it is not deductible), and the surplus that moves to 1.1.
  const adjustments: Ruta[] = [
    { point: '4.1', field: '7650', label: 'Årets resultat (vinst)', amount: Math.max(0, p.result), accounts: [] },
    { point: '4.3a', field: '7651', label: 'Skatt på årets resultat (ej avdragsgill)', amount: -p.tax, accounts: [] },
  ]
  const surplus = Math.max(0, p.result - p.tax)
  // As DeclarationRutaRow: a ruta at zero with no accounts behind it is left out.
  const shown = (r: Ruta) => Math.round(r.amount) !== 0 || r.accounts.length > 0
  return { p, assets: assets.filter(shown), equity: equity.filter(shown), income, adjustments, surplus }
}

/** Latin-1 bytes, as Skatteverket reads SRU files. */
const latin1 = (text: string) => Uint8Array.from(text, (c) => (c.charCodeAt(0) < 256 ? c.charCodeAt(0) : 63))

/** INFO.SRU and BLANKETTER.SRU (sru/envelope.ts, ink2/sru-generator.ts) in one zip, as the app's download. */
function sruZip(b: Books, y: number, k: ReturnType<typeof ink2Of>): Blob {
  const d = TODAY.replace(/-/g, '')
  const org12 = `16${(b.org || '0000000000').replace(/\D/g, '')}`
  const name = b.name.replace(/#/g, '')
  const crlf = (lines: string[]) => lines.join('\r\n') + '\r\n'
  const info = crlf([
    '#DATABESKRIVNING_START', '#PRODUKT SRU', `#SKAPAD ${d} 120000`, '#PROGRAM bokföring.ai 1.0', '#FILNAMN BLANKETTER.SRU', '#DATABESKRIVNING_SLUT',
    '#MEDIELEV_START', `#ORGNR ${org12}`, `#NAMN ${name}`, `#ADRESS ${b.co.street}`, `#POSTNR ${b.co.postal.replace(/\s/g, '')}`, `#POSTORT ${b.co.city}`, '#MEDIELEV_SLUT',
  ])
  const from = `${y}0101`
  const to = `${y}1231`
  const head = (form: string, t: string) => [`#BLANKETT ${form}-${y}P4`, `#IDENTITET ${org12} ${d} ${t}`, `#NAMN ${name}`, `#UPPGIFT 7011 ${from}`, `#UPPGIFT 7012 ${to}`]
  const uppg = (rows: Ruta[]) => rows.filter((r) => Math.round(r.amount) !== 0).map((r) => `#UPPGIFT ${r.field} ${Math.trunc(Math.abs(r.amount))}`)
  const blanketter = crlf([
    ...head('INK2', '120000'), `#UPPGIFT 7104 ${Math.trunc(k.surplus)}`, '#BLANKETTSLUT',
    ...head('INK2R', '120001'), ...uppg([...k.assets, ...k.equity, ...k.income]), '#BLANKETTSLUT',
    ...head('INK2S', '120002'), ...uppg(k.adjustments), `#UPPGIFT 7670 ${Math.trunc(k.surplus)}`, '#BLANKETTSLUT',
    '#FIL_SLUT',
  ])
  return zip([['INFO.SRU', latin1(info)], ['BLANKETTER.SRU', latin1(blanketter)]], 'application/zip')
}

function RutaRow({ r }: { r: Ruta }) {
  const [open, setOpen] = useKeptHere(`ruta:${r.field}`, false)
  const has = r.accounts.length > 0
  return (
    <>
      <tr className={has ? 'is-link' : undefined} onClick={() => has && setOpen((v) => !v)}>
        <td>
          <span className="pa-ink2-label">
            {has ? (
              <button
                type="button"
                className="pa-ink2-toggle"
                aria-expanded={open}
                aria-label={open ? `Dölj konton för ${r.point}` : `Visa konton för ${r.point}`}
                onClick={(e) => {
                  e.stopPropagation()
                  setOpen((v) => !v)
                }}
              >
                <Icon name={open ? 'chevronDown' : 'chevronRight'} />
              </button>
            ) : (
              <span className="pa-ink2-toggle" aria-hidden />
            )}
            <span className="pa-ink2-code">{r.point}</span>
            <span>{r.label}</span>
          </span>
        </td>
        <td className="is-r">{num(r.amount)} kr</td>
      </tr>
      {open &&
        r.accounts.map(([a, v]) => (
          <tr key={a} className="pa-ink2-acc">
            <td>
              <span className="pa-ink2-label">
                <span className="pa-ink2-toggle" aria-hidden />
                <span className="pa-muted">{a} {ACCOUNTS[a] ?? ''}</span>
              </span>
            </td>
            <td className="is-r pa-muted">{num(v)} kr</td>
          </tr>
        ))}
    </>
  )
}

function RutaTable({ rows, foot }: { rows: Ruta[]; foot: [string, number, boolean?][] }) {
  return (
    <div className="pa-tablewrap">
      <table className="pa-table pa-ink2">
        <thead>
          <tr>
            <th>Post</th>
            <th className="is-r">Belopp</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <RutaRow key={r.field} r={r} />
          ))}
        </tbody>
        <tfoot>
          {foot.map(([label, v, tone]) => (
            <tr key={label}>
              <td>{label}</td>
              <td className="is-r" style={tone ? { color: v >= 0 ? 'var(--pa-success)' : 'var(--pa-bad)' } : undefined}>{num(v)} kr</td>
            </tr>
          ))}
        </tfoot>
      </table>
    </div>
  )
}

const OUTSIDE_FILE = [
  'Fastighetsavgift och fastighetsskatt (punkt 1.8-1.15): Skatteverket förifyller underlaget för alla fastigheter som företaget äger den 1 januari. Kontrollera det förifyllda underlaget.',
  'Avkastningsskatt (punkt 1.6-1.7): underlaget tas upp till exempel av arbetsgivare som med avdragsrätt gjort en avsättning enligt tryggandelagen.',
  'Bilaga N3B: om bolaget eller föreningen är delägare i ett handelsbolag eller kommanditbolag.',
  'Bilaga N4: om bolaget eller föreningen till exempel vill begära uppskov med att betala skatt vid ett andelsbyte.',
  'Bilaga N7: om bolaget eller föreningen övertar fonder, till exempel periodiseringsfonder.',
  'Bilaga N8: om bolaget eller föreningen ska begära eller återföra skogsavdrag eller substansminskningsavdrag.',
  'Bilaga N9: om bolaget eller föreningen till exempel ska göra avdrag för ränteutgifter kan den behövas.',
  'Bilaga N12: om bolaget eller föreningen ska begära avdrag för avsättning till ersättningsfond, nyttjar ersättningsfond eller återför ersättningsfond.',
  'Övriga upplysningar (fritextbrev): till exempel en ändring av det förifyllda fastighetsunderlaget, som Skatteverket vill ha i en särskild skrivelse.',
]

/** The app's "?" on INK2 (Ink2FilingHelp.tsx with Ink2OutsideFileNotice.tsx). */
const INK2_HELP = (
  <>
    <p>Inkomstdeklaration 2 (INK2) visar det bokföringsmässiga resultatet baserat på din bokföring.</p>
    <ol style={{ display: 'grid', gap: 4, paddingLeft: 16, listStyle: 'decimal' }}>
      <li>Ladda ner SRU-filerna (en ZIP med INFO.SRU och BLANKETTER.SRU).</li>
      <li>
        Ladda upp båda filerna till{' '}
        <a href="https://www1.skatteverket.se/fv/fv_web/start.do" target="_blank" rel="noopener noreferrer" className="pa-link">
          Skatteverkets filöverföringstjänst
        </a>
        . Det du laddar upp är ett utkast till deklarationen.
      </li>
      <li>Logga in på Mina sidor hos Skatteverket och skriv under deklarationen. Först när den är underskriven är den inlämnad, och då visas en kvittens. Skriva under får den som hos Bolagsverket är registrerad som firmatecknare och tecknar firman själv eller som vd, eller den som är deklarationsombud hos Skatteverket.</li>
    </ol>
    <p>Vid filöverföring ska hela deklarationen finnas i filen. Behöver deklarationen uppgifter som filen saknar (se varningarna och texten under INK2S) lämnar du den i stället i Skatteverkets e-tjänst Inkomstdeklaration 2, 3 och 4. Ändrar du något efter att du skrivit under laddar du upp nya filer och skriver under igen: den underskrivna deklaration som kom in sist är den som gäller.</p>
    <div style={{ display: 'grid', gap: 4 }}>
      <p className="pa-strong">Det här finns inte i SRU-filen</p>
      <p>Filen innehåller INK2 sidan 1 med punkt 1.1, 1.2, 1.4 och 1.5, räkenskapsschemat (INK2R) och de skattemässiga justeringar som räknas fram. Skatteverket anger när följande behövs:</p>
      <ul style={{ display: 'grid', gap: 4, paddingLeft: 16, listStyle: 'disc' }}>
        {OUTSIDE_FILE.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
      <p>Behöver deklarationen något av detta lämnar du den i Skatteverkets e-tjänst Inkomstdeklaration 2, 3 och 4 i stället för att ladda upp filen. Varningarna på sidan Inkomstdeklaration säger när bokföringen visar något av det.</p>
    </div>
  </>
)

/** INK2 (reports/ink2-declaration, INK2DeclarationView.tsx) for a closed demo year. */
export function Ink2Page() {
  const { books: b } = useStore()
  const toast = useToast()
  const [, navigate] = useLocation()
  const asked = Number(new URLSearchParams(useSearch()).get('ar'))
  const closed = b.demo ? Object.keys(FILED).map(Number).filter((y) => b.years.includes(y)).sort((x, z) => z - x) : []
  const y = asked && closed.includes(asked) ? asked : b.year && closed.includes(b.year) ? b.year : closed[0] ?? b.year ?? OPEN_YEAR
  const k = useMemo(() => (closed.includes(y) ? ink2Of(b, y) : null), [b, y, closed.join()])
  const parent = { label: 'Fler rapporter', href: '/reports' }
  if (b.form !== 'AB') {
    return (
      <Page title="INK2" parent={parent}>
        <Note>INK2 lämnas av aktiebolag. En enskild firma lämnar NE-bilagan med sin egen inkomstdeklaration.</Note>
      </Page>
    )
  }
  if (!k) {
    return (
      <Page title="INK2" parent={parent} help={INK2_HELP} meta={<span>Räkenskapsår {y}</span>}>
        <Note>Inkomstdeklarationen för {y} bygger på bokslutet. Den kan tas fram när räkenskapsåret är stängt.</Note>
      </Page>
    )
  }
  const download = () => {
    saveBlob('INK2_SRU.zip', sruZip(b, y, k))
    toast('SRU-filerna är nedladdade', 'INFO.SRU och BLANKETTER.SRU, för filöverföring hos Skatteverket.')
  }
  return (
    <Page
      title="INK2"
      parent={parent}
      help={INK2_HELP}
      meta={<span>Räkenskapsår {y}</span>}
      actions={
        <>
          {closed.length > 1 && (
            <Seg label="Räkenskapsår" items={closed.map((c) => ({ id: String(c), label: String(c) }))} value={String(y)} onChange={(v) => navigate(`/reports/ink2-declaration?ar=${v}`)} />
          )}
          <Btn size="tb" icon="arrowDownTray" title="Ladda ner SRU-filer" onClick={download}>
            <span className="pa-ink2-dl">Ladda ner SRU-filer</span>
          </Btn>
        </>
      }
    >
      <div className="pa-stack">
        <section className="pa-stack-sm">
          <div className="pa-stephead"><h2>Tillgångar</h2><span aria-hidden /></div>
          <RutaTable rows={k.assets} foot={[['Summa tillgångar', k.p.assets]]} />
        </section>
        <section className="pa-stack-sm">
          <div className="pa-stephead"><h2>Eget kapital och skulder</h2><span aria-hidden /></div>
          <RutaTable rows={k.equity} foot={[['Summa eget kapital och skulder', k.p.equity + k.p.debts]]} />
        </section>
        <section className="pa-stack-sm">
          <div className="pa-stephead"><h2>Resultaträkning</h2><span aria-hidden /></div>
          <RutaTable rows={k.income} foot={[['Rörelseresultat', k.p.operating, true], ['Årets resultat', k.p.result, true]]} />
        </section>
        <section className="pa-stack-sm">
          <div className="pa-stephead"><h2>INK2S: Skattemässiga justeringar</h2><span aria-hidden /></div>
          <p className="pa-muted" style={{ maxWidth: 720, padding: '0 4px' }}>
            Här fylls bara de punkter som visas nedan i: årets resultat och skatten på det, som inte är avdragsgill. Övriga punkter på INK2S ingår inte i SRU-filen. Behöver deklarationen någon av dem lämnar du den i stället i Skatteverkets e-tjänst Inkomstdeklaration 2, 3 och 4.
          </p>
          <RutaTable rows={k.adjustments} foot={[['Överskott (punkt 1.1)', k.surplus, true]]} />
        </section>
        <section className="pa-muted pa-ink2-outside">
          <p className="pa-strong">Det här finns inte i SRU-filen</p>
          <p>Filen innehåller INK2 sidan 1 med punkt 1.1, 1.2, 1.4 och 1.5, räkenskapsschemat (INK2R) och de skattemässiga justeringar som räknas fram. Skatteverket anger när följande behövs:</p>
          <ul>
            {OUTSIDE_FILE.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          <p>Behöver deklarationen något av detta lämnar du den i Skatteverkets e-tjänst Inkomstdeklaration 2, 3 och 4 i stället för att ladda upp filen.</p>
        </section>
      </div>
    </Page>
  )
}
