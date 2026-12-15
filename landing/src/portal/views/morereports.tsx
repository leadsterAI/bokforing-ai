// The reports Fler rapporter lists beyond Resultat, Balans and Huvudbok, as the app's views:
// Resultaträkning and Balansräkning (BAS kontogrupper), Kassaflödesanalys, Lönejournal, Semesterskuld,
// Periodisk sammanställning, OSS-underlag, Bokslutsbilagor and Systemdokumentation. Every figure is
// read from the vouchers, so they agree with the other reports. Part of the reports file's chunk.
import { Fragment, useMemo, type ReactNode } from 'react'
import { Link } from 'wouter'
import { ACCOUNTS, OPEN_YEAR, TODAY } from '../model'
import { lockedThrough, movement, openingOf, skattekontoNow, useStore, type Books } from '../store'
import { Btn, Empty, Field, Menu, Page, Stat, useKeptHere, useToast } from '../ui'
import { Icon } from '../icons'
import { cx, isoOf, kr, lastDayOf, MONTHS, num } from '../format'
import { download } from './ledger'
import { NAME as BRAND_NAME } from '../../brand-core'

const parent = { label: 'Fler rapporter', href: '/reports' }
const yearOf = (b: Books) => b.year || OPEN_YEAR
const endOf = (y: number) => (y === OPEN_YEAR ? TODAY : `${y}-12-31`)
const ledgerHref = (a: string) => `/reports/huvudbok?konto=${a}`

/** Exportera, as the app's report menu; the demo writes the figures as a file Excel opens. */
function Export({ name, rows }: { name: string; rows: () => (string | number)[][] }) {
  const toast = useToast()
  return (
    <Menu
      label="Exportera"
      className="pa-btn is-outline is-tb"
      align="end"
      trigger={<><Icon name="arrowDownTray" className="pa-i" /> Exportera <Icon name="chevronDown" className="pa-chev" /></>}
      items={[
        {
          label: 'Ladda ner Excel',
          onSelect: () => {
            download(`${name}.csv`, '﻿' + rows().map((r) => r.join(';')).join('\r\n'), 'text/csv;charset=utf-8')
            toast('Rapporten är nedladdad', 'Som CSV, öppnas i Excel.')
          },
        },
        { label: 'Ladda ner PDF', onSelect: () => window.print() },
      ]}
    />
  )
}

// ---------------------------------------------------------------- statements

type Sec = { title: string; rows: { a: string; amount: number; name?: string }[]; subtotal: number }

/** Accounts grouped by their BAS kontogrupp (the first two digits), in account order. */
function sectionsOf(amounts: Record<string, number>, accounts: string[], labels: Record<string, string>, other: string): Sec[] {
  const by = new Map<string, Sec>()
  for (const a of [...accounts].sort()) {
    const v = amounts[a] ?? 0
    if (!v) continue
    const g = a.slice(0, 2)
    const key = labels[g] ? g : '~'
    const sec = by.get(key) ?? { title: labels[g] ?? other, rows: [], subtotal: 0 }
    sec.rows.push({ a, amount: v })
    sec.subtotal += v
    by.set(key, sec)
  }
  return [...by.entries()].sort(([x], [z]) => (x < z ? -1 : 1)).map(([, s]) => s)
}

/** The app's ReportSectionTable: a band row per kontogrupp, its accounts (a press opens the Huvudbok on
 *  the account), "Summa" when a group has more than one, and the report's total as its foot. */
function StatementTable({ sections, negate, footer }: { sections: Sec[]; negate?: boolean; footer?: { label: string; amount: number; negate?: boolean; headline?: boolean } }) {
  const fmt = (v: number, neg?: boolean) => (neg ? `-${num(v)}` : num(v))
  if (sections.length === 0) return <p className="pa-muted">Inga poster.</p>
  return (
    <div className="pa-tablewrap">
      <table className="pa-table pa-stmt">
        <tbody>
          {sections.map((s) => (
            <Fragment key={s.title}>
              <tr className="pa-stmt-band">
                <td colSpan={3}>{s.title}</td>
              </tr>
              {s.rows.map((r) => (
                <tr key={r.a || r.name} className={r.a ? 'is-link' : undefined}>
                  <td className="pa-num" style={{ width: 80 }}>{r.a}</td>
                  <td>
                    {r.a ? <Link href={ledgerHref(r.a)} className="pa-stmt-name">{ACCOUNTS[r.a] ?? r.a}</Link> : r.name}
                  </td>
                  <td className="is-r pa-num" style={{ width: 128, whiteSpace: 'nowrap' }}>{fmt(r.amount, negate)}</td>
                </tr>
              ))}
              {s.rows.length > 1 && (
                <tr>
                  <td colSpan={2} className="is-r pa-muted">Summa</td>
                  <td className="is-r pa-num pa-strong" style={{ whiteSpace: 'nowrap' }}>{fmt(s.subtotal, negate)} kr</td>
                </tr>
              )}
            </Fragment>
          ))}
        </tbody>
        {footer && (
          <tfoot>
            <tr className="pa-stmt-foot">
              <td colSpan={2}>{footer.label}</td>
              <td className={cx('is-r pa-num', footer.headline && 'pa-display')} style={{ whiteSpace: 'nowrap', fontSize: footer.headline ? 28 : undefined }}>
                {fmt(footer.amount, footer.negate)} kr
              </td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  )
}

function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="pa-card pa-card-pad">
      {title && <h2 className="pa-h3" style={{ marginBottom: 10 }}>{title}</h2>}
      {children}
    </section>
  )
}

function ResultLine({ label, amount }: { label: string; amount: number }) {
  return (
    <section className="pa-card pa-card-pad" style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
      <span className="pa-strong">{label}</span>
      <span className={cx('pa-num pa-strong', amount >= 0 ? 'pa-pos' : 'pa-neg')} style={{ fontSize: 16 }}>{kr(amount)}</span>
    </section>
  )
}

const REVENUE: Record<string, string> = {
  '30': 'Huvudintäkter', '31': 'Momsfria intäkter', '32': 'Förmåner', '33': 'Försäljning tjänster utanför Sverige', '34': 'Egna uttag',
  '35': 'Fakturerade kostnader', '36': 'Sidointäkter', '37': 'Intäktskorrigeringar', '38': 'Aktiverat arbete', '39': 'Övriga rörelseintäkter',
}
const EXPENSES: Record<string, string> = {
  '40': 'Varor och material', '41': 'Förändring lager', '42': 'Sålda handelsvaror VMB', '43': 'Råvaror och material', '44': 'Inköp omvänd betalningsskyldighet',
  '45': 'Inköp utlandet', '46': 'Underentreprenader och legoarbeten', '47': 'Erhållna rabatter', '48': 'Andra produktionskostnader', '49': 'Lagerförändringar',
  '50': 'Lokalkostnader', '51': 'Fastighetskostnader', '52': 'Hyra av tillgångar', '53': 'Energikostnader', '54': 'Förbrukningsinventarier och förbrukningsmaterial',
  '55': 'Reparation och underhåll', '56': 'Transportkostnader', '57': 'Frakter och transporter', '58': 'Resekostnader', '59': 'Reklam och PR',
  '60': 'Övriga försäljningskostnader', '61': 'Kontorsmateriel', '62': 'Tele och post', '63': 'Försäkringar och riskkostnader', '64': 'Förvaltningskostnader',
  '65': 'Övriga externa tjänster', '67': 'Särskilt för ideella föreningar och stiftelser', '68': 'Inhyrd personal', '69': 'Övriga kostnader',
  '70': 'Löner kollektivanställda', '72': 'Löner tjänstemän/företagsledare', '73': 'Kostnadsersättningar och förmåner', '74': 'Pensionskostnader',
  '75': 'Sociala avgifter', '76': 'Övriga personalkostnader', '77': 'Nedskrivningar', '78': 'Avskrivningar', '79': 'Övriga rörelsekostnader',
}
const FINANCIAL: Record<string, string> = { '80': 'Resultat andelar koncernföretag', '81': 'Resultat andelar intresseföretag', '82': 'Resultat övriga värdepapper', '83': 'Ränteintäkter', '84': 'Räntekostnader' }
const ASSETS: Record<string, string> = {
  '10': 'Immateriella anläggningstillgångar', '11': 'Byggnader och mark', '12': 'Maskiner och inventarier', '13': 'Finansiella anläggningstillgångar', '14': 'Lager och pågående arbeten',
  '15': 'Kundfordringar', '16': 'Övriga kortfristiga fordringar', '17': 'Förutbetalda kostnader och upplupna intäkter', '18': 'Kortfristiga placeringar', '19': 'Kassa och bank',
}
const EQUITY_LIAB: Record<string, string> = {
  '20': 'Eget kapital', '21': 'Obeskattade reserver', '22': 'Avsättningar', '23': 'Långfristiga skulder', '24': 'Kortfristiga skulder', '25': 'Skatteskulder',
  '26': 'Moms och punktskatter', '27': 'Personalens skatter och avgifter', '28': 'Övriga kortfristiga skulder', '29': 'Upplupna kostnader och förutbetalda intäkter',
}

/** Resultaträkning, as the app's IncomeStatementView: one amount per account, grouped by kontogrupp. */
export function IncomeStatementPage() {
  const { books: b } = useStore()
  const y = yearOf(b)
  const mv = useMemo(() => movement(b, `${y}-01-01`, endOf(y)), [b, y])
  const accs = Object.keys(mv)
  const credit = (a: string) => -(mv[a] ?? 0)
  const pick = (test: (a: string) => boolean, sign: (a: string) => number) => Object.fromEntries(accs.filter(test).map((a) => [a, sign(a)]))
  const revenue = sectionsOf(pick((a) => a[0] === '3', credit), accs, REVENUE, 'Övriga intäkter')
  const costs = sectionsOf(pick((a) => a[0] >= '4' && a[0] <= '7', (a) => mv[a] ?? 0), accs, EXPENSES, 'Övriga kostnader')
  const fin = sectionsOf(pick((a) => a >= '8000' && a < '8500', credit), accs, FINANCIAL, 'Övriga finansiella poster')
  const otherFin = sectionsOf(pick((a) => a >= '8500' && a < '8800', credit), accs, {}, 'Övriga finansiella poster')
  const disp = sectionsOf(pick((a) => a.startsWith('88'), credit), accs, { '88': 'Bokslutsdispositioner' }, 'Bokslutsdispositioner')
  const tax = sectionsOf(pick((a) => a >= '8900' && a < '8990', credit), accs, { '89': 'Skatter' }, 'Skatter')
  const tot = (s: Sec[]) => s.reduce((t, x) => t + x.subtotal, 0)
  const rev = tot(revenue)
  const exp = tot(costs)
  const op = rev - exp
  const afterFin = op + tot(fin) + tot(otherFin)
  const net = afterFin + tot(disp) + tot(tax)
  const empty = !revenue.length && !costs.length && !fin.length && !otherFin.length && !disp.length && !tax.length
  const all = [...revenue, ...costs, ...fin, ...otherFin, ...disp, ...tax]
  return (
    <Page
      title="Resultaträkning"
      parent={parent}
      meta={<span>{y === OPEN_YEAR ? `${y}-01-01 till ${TODAY}` : `${y}-01-01 till ${y}-12-31`}</span>}
      actions={<Export name={`resultatrakning-${y}`} rows={() => [['Konto', 'Kontonamn', 'Belopp'], ...all.flatMap((s) => s.rows.map((r) => [r.a, ACCOUNTS[r.a] ?? '', r.amount])), ['', 'Resultat före bokslutstransaktioner', net]]} />}
    >
      {empty ? (
        <Empty icon="chartBar" title="Ingen data för perioden" text="Välj ett annat räkenskapsår eller datumintervall." />
      ) : (
        <div className="pa-stack-sm">
          <Card title="Rörelseintäkter">
            <StatementTable sections={revenue} footer={{ label: 'Summa rörelseintäkter', amount: rev }} />
          </Card>
          <Card title="Rörelsekostnader">
            <StatementTable sections={costs} negate footer={{ label: 'Summa rörelsekostnader', amount: exp, negate: true }} />
          </Card>
          <ResultLine label="Rörelseresultat" amount={op} />
          {fin.length > 0 && (
            <Card title="Finansiella poster">
              <StatementTable sections={fin} footer={{ label: 'Summa finansiella poster', amount: tot(fin) }} />
            </Card>
          )}
          {otherFin.length > 0 && (
            <Card title="Övriga finansiella poster">
              <StatementTable sections={otherFin} />
            </Card>
          )}
          {(fin.length > 0 || otherFin.length > 0) && <ResultLine label="Resultat efter finansiella poster" amount={afterFin} />}
          {disp.length > 0 && (
            <Card title="Bokslutsdispositioner">
              <StatementTable sections={disp} footer={{ label: 'Summa bokslutsdispositioner', amount: tot(disp) }} />
            </Card>
          )}
          {tax.length > 0 && (
            <Card title="Skatter">
              <StatementTable sections={tax} footer={{ label: 'Summa skatter', amount: tot(tax) }} />
            </Card>
          )}
          <ResultLine label="Resultat före bokslutstransaktioner" amount={net} />
        </div>
      )}
    </Page>
  )
}

/** Balansräkning, as the app's BalanceSheetView: the balances at the period's end per kontogrupp. */
export function BalanceSheetPage() {
  const { books: b } = useStore()
  const y = yearOf(b)
  const { ub, result } = useMemo(() => {
    const ib = openingOf(b, y)
    const mv = movement(b, `${y}-01-01`, endOf(y))
    const out: Record<string, number> = { ...ib }
    let res = 0
    for (const [a, v] of Object.entries(mv)) {
      if (Number(a[0]) <= 2) out[a] = (out[a] ?? 0) + v
      else res -= v
    }
    return { ub: out, result: res }
  }, [b, y])
  const accs = Object.keys(ub)
  const assets = sectionsOf(Object.fromEntries(accs.filter((a) => a[0] === '1').map((a) => [a, ub[a]])), accs, ASSETS, 'Övriga tillgångar')
  const liab = sectionsOf(Object.fromEntries(accs.filter((a) => a[0] === '2').map((a) => [a, -ub[a]])), accs, EQUITY_LIAB, 'Övriga skulder')
  // Eget kapital carries the period's result not yet closed, as the app's "Beräknat resultat" row.
  const eq = liab.find((s) => s.title === 'Eget kapital') ?? (result ? { title: 'Eget kapital', rows: [], subtotal: 0 } : null)
  const liabShown = eq && !liab.includes(eq) ? [eq, ...liab] : liab
  const totA = assets.reduce((t, s) => t + s.subtotal, 0)
  const totL = liabShown.reduce((t, s) => t + s.subtotal, 0) + result
  const diff = totA - totL
  return (
    <Page
      title="Balansräkning"
      parent={parent}
      meta={<span>Per {endOf(y)}</span>}
      actions={<Export name={`balansrakning-${y}`} rows={() => [['Konto', 'Kontonamn', 'Belopp'], ...[...assets, ...liabShown].flatMap((s) => s.rows.map((r) => [r.a, ACCOUNTS[r.a] ?? '', r.amount])), ['', 'Beräknat resultat', result]]} />}
    >
      {assets.length === 0 && liabShown.length === 0 ? (
        <Empty icon="tableCells" title="Ingen data för perioden" text="Det finns inget bokfört underlag för den valda perioden." />
      ) : (
        <div className="pa-stack-sm">
          <Card title="Tillgångar">
            <StatementTable sections={assets} footer={{ label: 'Summa tillgångar', amount: totA, headline: true }} />
          </Card>
          <Card title="Eget kapital och skulder">
            <StatementTable
              sections={liabShown.map((s) => (s === eq && result !== 0 ? { ...s, rows: [...s.rows, { a: '', name: 'Beräknat resultat', amount: result }], subtotal: s.subtotal + result } : s))}
              footer={{ label: 'Summa eget kapital och skulder', amount: totL, headline: true }}
            />
          </Card>
          <p className={cx('pa-xs', Math.abs(diff) < 1 ? 'pa-muted' : 'pa-attn')}>
            Balanscheck: {Math.abs(diff) < 1 ? 'Balanserar' : `Balanserar ej: differens ${kr(diff)}`}
          </p>
        </div>
      )}
    </Page>
  )
}

// ---------------------------------------------------------------- Kassaflödesanalys

type Flow = { key: string; label: string; star?: boolean; sum?: boolean }
const LINES: { head: string; lines: Flow[] }[] = [
  {
    head: 'Den löpande verksamheten',
    lines: [
      { key: 'op', label: 'Rörelseresultat', star: true },
      { key: 'adj', label: 'Justeringar för poster som inte ingår i kassaflödet', star: true },
      { key: 'divIn', label: 'Erhållen utdelning' },
      { key: 'intIn', label: 'Erhållen ränta' },
      { key: 'intOut', label: 'Erlagd ränta' },
      { key: 'finOther', label: 'Övriga finansiella poster' },
      { key: 'tax', label: 'Betald inkomstskatt', star: true },
      { key: 'opPre', label: 'Kassaflöde från den löpande verksamheten före förändringar av rörelsekapital', star: true, sum: true },
      { key: 'stock', label: 'Förändring av varulager' },
      { key: 'recv', label: 'Förändring av rörelsefordringar', star: true },
      { key: 'pay', label: 'Förändring av rörelseskulder', star: true },
      { key: 'other', label: 'Övriga poster' },
      { key: 'opTot', label: 'Kassaflöde från den löpande verksamheten', star: true, sum: true },
    ],
  },
  {
    head: 'Investeringsverksamheten',
    lines: [
      { key: 'intangIn', label: 'Investeringar i immateriella anläggningstillgångar' },
      { key: 'intangOut', label: 'Försäljning av immateriella anläggningstillgångar' },
      { key: 'tangIn', label: 'Investeringar i materiella anläggningstillgångar' },
      { key: 'tangOut', label: 'Försäljning av materiella anläggningstillgångar' },
      { key: 'finAssets', label: 'Investeringar i finansiella anläggningstillgångar' },
      { key: 'short', label: 'Förändring av kortfristiga placeringar' },
      { key: 'invTot', label: 'Kassaflöde från investeringsverksamheten', star: true, sum: true },
    ],
  },
  {
    head: 'Finansieringsverksamheten',
    lines: [
      { key: 'loans', label: 'Upptagna lån / Amortering av lån' },
      { key: 'overdraft', label: 'Förändring av checkräkningskredit' },
      { key: 'issue', label: 'Nyemission' },
      { key: 'contrib', label: 'Erhållna aktieägartillskott' },
      { key: 'dividend', label: 'Utbetald utdelning' },
      { key: 'finTot', label: 'Kassaflöde från finansieringsverksamheten', star: true, sum: true },
    ],
  },
  {
    head: 'Likvida medel',
    lines: [
      { key: 'year', label: 'Årets kassaflöde', star: true, sum: true },
      { key: 'cashIb', label: 'Likvida medel vid årets början', star: true },
      { key: 'fx', label: 'Kursdifferens i likvida medel' },
      { key: 'cashUb', label: 'Likvida medel vid årets slut', star: true, sum: true },
    ],
  },
]

const isCash = (a: string) => a.startsWith('19') && a !== '1974'
const isAccDep = (a: string) => /^1[0-2]\d9$/.test(a)
/** Which line an account's change belongs to (indirect method, as the app's account mapping); cash
 *  itself and the result accounts are handled apart. */
function lineOf(a: string): string {
  const n = Number(a)
  if (isAccDep(a)) return 'adj'
  if (a.startsWith('10')) return 'intang'
  if (a.startsWith('11') || a.startsWith('12')) return 'tang'
  if (a.startsWith('13')) return 'finAssets'
  if (a.startsWith('14')) return 'stock'
  if (a === '1640') return 'tax'
  if (n >= 1500 && n < 1800) return 'recv'
  if (a.startsWith('18') || a === '1974') return 'short'
  if (n >= 2081 && n <= 2084) return 'issue'
  if (a === '2087' || a === '2097') return 'issue'
  if (a === '2093') return 'contrib'
  if (a.startsWith('20')) return 'dividend'
  if (a.startsWith('21') || a.startsWith('22')) return 'adj'
  if (a.startsWith('233') || a.startsWith('248')) return 'overdraft'
  if (a.startsWith('23') || a.startsWith('241') || a.startsWith('284')) return 'loans'
  if (['2510', '2512', '2517', '2518'].includes(a)) return 'tax'
  if (n >= 2513 && n <= 2515) return 'pay'
  if (a === '2898') return 'dividend'
  if (a.startsWith('24') || (n >= 2600 && n < 3000)) return 'pay'
  return 'other'
}

function cashFlow(b: Books, y: number) {
  const ib = openingOf(b, y)
  const mv = movement(b, `${y}-01-01`, endOf(y))
  const v: Record<string, number> = {}
  const add = (k: string, x: number) => (v[k] = (v[k] ?? 0) + x)
  const others = new Set<string>()
  for (const [a, m] of Object.entries(mv)) {
    if (!m) continue
    const c = -m
    if (Number(a[0]) >= 3 && Number(a[0]) <= 7) add('op', c)
    else if (a.startsWith('8')) {
      const n = Number(a)
      if (n >= 8990) continue
      if (n >= 8900) add('tax', c)
      else if (a.startsWith('88')) add('adj', c)
      else if (['801', '811', '821', '834'].some((p) => a.startsWith(p))) add('divIn', c)
      else if (['825', '826', '831', '836', '839'].some((p) => a.startsWith(p))) add('intIn', c)
      else if (n >= 8400 && n < 8500) add('intOut', c)
      else add('finOther', c)
    } else if (!isCash(a)) {
      const line = lineOf(a)
      if (line === 'intang' || line === 'tang') {
        // Gross: a debit (a purchase) is an investment, a credit (a disposal) the sale.
        if (c < 0) add(`${line}In`, c)
        else add(`${line}Out`, c)
      } else {
        if (line === 'other') others.add(a)
        add(line, c)
      }
    }
  }
  const sum = (...k: string[]) => k.reduce((t, x) => t + (v[x] ?? 0), 0)
  v.opPre = sum('op', 'adj', 'divIn', 'intIn', 'intOut', 'finOther', 'tax')
  v.opTot = v.opPre + sum('stock', 'recv', 'pay', 'other')
  v.invTot = sum('intangIn', 'intangOut', 'tangIn', 'tangOut', 'finAssets', 'short')
  v.finTot = sum('loans', 'overdraft', 'issue', 'contrib', 'dividend')
  v.year = v.opTot + v.invTot + v.finTot
  const cashAt = (bal: Record<string, number>) => Object.entries(bal).filter(([a]) => isCash(a)).reduce((t, [, x]) => t + x, 0)
  v.cashIb = cashAt(ib)
  const ub: Record<string, number> = { ...ib }
  for (const [a, m] of Object.entries(mv)) if (Number(a[0]) <= 2) ub[a] = (ub[a] ?? 0) + m
  v.cashUb = cashAt(ub)
  v.fx = 0
  const split = {
    kassa: Object.entries(ub).filter(([a]) => a.startsWith('191')).reduce((t, [, x]) => t + x, 0),
    bank: Object.entries(ub).filter(([a]) => isCash(a) && !a.startsWith('191') && !a.startsWith('195') && a !== '1960').reduce((t, [, x]) => t + x, 0),
    plac: Object.entries(ub).filter(([a]) => a.startsWith('195')).reduce((t, [, x]) => t + x, 0),
    koncern: ub['1960'] ?? 0,
  }
  return { v, split, others: [...others].sort(), actual: v.cashUb - v.cashIb }
}

export function CashFlowPage() {
  const { books: b } = useStore()
  const y = yearOf(b)
  const cur = useMemo(() => cashFlow(b, y), [b, y])
  const hasPrev = b.years.includes(y - 1)
  const prev = useMemo(() => (hasPrev ? cashFlow(b, y - 1) : null), [b, y, hasPrev])
  const ok = Math.abs(cur.actual - cur.v.year) < 1
  const cell = (x: number | undefined) => num(Math.round(x ?? 0))
  return (
    <Page
      title="Kassaflödesanalys"
      parent={parent}
      help="Kassaflödesanalysen visar hur likvida medel har förändrats under räkenskapsåret, uppdelat på den löpande verksamheten, investeringar och finansiering. Den räknas fram med den indirekta metoden ur bokföringen: resultatet justeras för poster som inte påverkar kassan och för förändringar i rörelsekapitalet."
      meta={<span>{y === OPEN_YEAR ? `${y}, till och med ${TODAY}` : String(y)}</span>}
      actions={<Btn size="tb" icon="arrowDownTray" onClick={() => window.print()}>Ladda ner PDF</Btn>}
    >
      <div className="pa-stack-sm">
        {LINES.map((g) => (
          <section key={g.head} className="pa-card pa-card-pad">
            <div className="pa-cf-head">
              <h2 className="pa-h3">{g.head}</h2>
              <span className="pa-num pa-strong">{y}</span>
              {hasPrev && <span className="pa-num pa-muted">{y - 1}</span>}
            </div>
            {g.lines
              .filter((l) => l.star || Math.round(cur.v[l.key] ?? 0) !== 0 || (prev && Math.round(prev.v[l.key] ?? 0) !== 0))
              .map((l) => (
                <div key={l.key} className={cx('pa-cf-row', l.sum && 'is-sum')}>
                  <span>{l.key === 'other' && cur.others.length ? `${l.label} (konto ${cur.others.join(', ')})` : l.label}</span>
                  <span className="pa-num">{cell(cur.v[l.key])}</span>
                  {hasPrev && <span className="pa-num pa-muted">{cell(prev?.v[l.key])}</span>}
                </div>
              ))}
            {g.head === 'Likvida medel' &&
              (
                [
                  ['Kassamedel', cur.split.kassa, prev?.split.kassa],
                  ['Disponibla tillgodohavanden hos banker och kreditinstitut', cur.split.bank, prev?.split.bank],
                  ['Kortfristiga placeringar', cur.split.plac, prev?.split.plac],
                  ['Andel av medel på koncernkonto', cur.split.koncern, prev?.split.koncern],
                ] as [string, number, number | undefined][]
              )
                .filter(([, c, p]) => Math.round(c) !== 0 || Math.round(p ?? 0) !== 0)
                .map(([label, c, p]) => (
                  <div key={label} className="pa-cf-row is-sub">
                    <span>{label}</span>
                    <span className="pa-num">{cell(c)}</span>
                    {hasPrev && <span className="pa-num pa-muted">{cell(p)}</span>}
                  </div>
                ))}
          </section>
        ))}
        <section className="pa-card pa-card-pad">
          <p className={cx('pa-strong', ok ? 'pa-pos' : 'pa-attn')} style={{ marginBottom: 8 }}>
            {ok ? 'Avstämning OK: kassaflödet stämmer med likvida medel' : 'Avstämning misslyckades: kontrollera bokföringen'}
          </p>
          <div className="pa-cf-row">
            <span>Faktisk förändring i likvida medel</span>
            <span className="pa-num">{cell(cur.actual)}</span>
          </div>
          <div className="pa-cf-row">
            <span>Beräknad förändring (summa kassaflöden)</span>
            <span className="pa-num">{cell(cur.v.year)}</span>
          </div>
          {!ok && (
            <div className="pa-cf-row">
              <span>Avvikelse</span>
              <span className="pa-num">{cell(cur.actual - cur.v.year)}</span>
            </div>
          )}
        </section>
      </div>
    </Page>
  )
}

// ---------------------------------------------------------------- Lönejournal and Semesterskuld

const FEE = 0.3142
/** The demo's people in the app's Kategori (the VD is företagsledare). */
const categoryOf = (role: string) => (/^VD/.test(role) ? 'Företagsledare' : 'Tjänsteman')
/** A month's semesterlöneskuld (avsättning): 25 days a year at the dagvärde under sammalöneregeln,
 *  månadslönen / 21 plus semestertillägget 0,8 % (Inställningar › Löner's defaults). */
const accrualOf = (gross: number) => Math.round((gross * 25 * (1 / 21 + 0.008)) / 12)

export function LonejournalPage() {
  const { books: b } = useStore()
  const [year, setYear] = useKeptHere('ar', OPEN_YEAR, (v) => Number.isInteger(v))
  const [from, setFrom] = useKeptHere('fran', 1, (v) => Number.isInteger(v))
  const [to, setTo] = useKeptHere('till', 12, (v) => Number.isInteger(v))
  const years = Array.from({ length: 5 }, (_, i) => OPEN_YEAR - i)
  type Row = { emp: string; name: string; cat: string; period: string; gross: number; tax: number; net: number; fees: number; acc: number; total: number }
  const rows: Row[] = []
  for (const r of b.runs) {
    if (r.state !== 'paid') continue
    const [ry, rm] = r.id.replace(/^run-/, '').split('-').map(Number)
    if (ry !== year || rm < from || rm > to) continue
    // The run's arbetsgivaravgifter split over its people as their pay, the last taking the rounding.
    let given = 0
    const gross = r.rows.reduce((s, x) => s + x.gross, 0)
    r.rows.forEach((x, i) => {
      const e = b.employees.find((z) => z.id === x.emp)
      const fees = i === r.rows.length - 1 ? r.fees - given : Math.round((r.fees * x.gross) / (gross || 1))
      given += fees
      const acc = accrualOf(x.gross)
      rows.push({ emp: x.emp, name: e?.name ?? x.emp, cat: categoryOf(e?.role ?? ''), period: `${ry}-${String(rm).padStart(2, '0')}`, gross: x.gross, tax: x.tax, net: x.net, fees, acc, total: x.gross + fees + acc + Math.round(acc * FEE) })
    })
  }
  rows.sort((x, z) => (x.period !== z.period ? (x.period < z.period ? -1 : 1) : x.name.localeCompare(z.name, 'sv')))
  const sum = (k: keyof Row) => rows.reduce((s, x) => s + (x[k] as number), 0)
  const groups = [...new Set(rows.map((r) => r.cat))]
  const monthSel = (v: number, set: (n: number) => void, label: string) => (
    <Field label={label}>
      <select className="pa-select" value={v} onChange={(e) => set(Number(e.target.value))}>
        {MONTHS.map((m, i) => (
          <option key={m} value={i + 1}>{m.charAt(0).toUpperCase() + m.slice(1)}</option>
        ))}
      </select>
    </Field>
  )
  return (
    <Page
      title="Lönejournal"
      parent={parent}
      actions={<Export name={`lonejournal-${year}`} rows={() => [['Anställd', 'Kategori', 'Period', 'Bruttolön', 'Skatt', 'Nettolön', 'Arbetsgivaravgifter', 'Semesterlöneskuld', 'Total kostnad'], ...rows.map((r) => [r.name, r.cat, r.period, r.gross, r.tax, r.net, r.fees, r.acc, r.total])]} />}
    >
      <div className="pa-toolbar" style={{ alignItems: 'flex-end', gap: 12 }}>
        <Field label="År">
          <select className="pa-select" value={year} onChange={(e) => setYear(Number(e.target.value))}>
            {years.map((x) => (
              <option key={x} value={x}>{x}</option>
            ))}
          </select>
        </Field>
        {monthSel(from, (n) => { setFrom(n); if (n > to) setTo(n) }, 'Från månad')}
        {monthSel(to, (n) => { setTo(n); if (n < from) setFrom(n) }, 'Till månad')}
      </div>
      {rows.length === 0 ? (
        <Empty icon="banknotes" title="Inga bokförda lönekörningar för perioden.">
          <Btn href="/salary">Till Löner</Btn>
        </Empty>
      ) : (
        <div className="pa-stack-sm">
          <div className="pa-tablewrap" style={{ overflowX: 'auto' }}>
            <table className="pa-table" style={{ minWidth: 860 }}>
              <thead>
                <tr>
                  <th>Anställd</th>
                  <th>Kategori</th>
                  <th>Period</th>
                  <th className="is-r">Bruttolön</th>
                  <th className="is-r">Skatt</th>
                  <th className="is-r">Nettolön</th>
                  <th className="is-r">Arbetsgivaravgifter</th>
                  <th className="is-r">Semesterlöneskuld</th>
                  <th className="is-r">Total kostnad</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={`${r.period}:${r.emp}`}>
                    <td className="is-strong">{r.name}</td>
                    <td className="pa-muted">{r.cat}</td>
                    <td className="pa-num">{r.period}</td>
                    <td className="is-r pa-num">{num(r.gross)}</td>
                    <td className="is-r pa-num">{num(r.tax)}</td>
                    <td className="is-r pa-num">{num(r.net)}</td>
                    <td className="is-r pa-num">{num(r.fees)}</td>
                    <td className="is-r pa-num">{num(r.acc)}</td>
                    <td className="is-r pa-num">{num(r.total)}</td>
                  </tr>
                ))}
                <tr className="is-sum">
                  <td colSpan={3}>Summa</td>
                  <td className="is-r pa-num">{num(sum('gross'))}</td>
                  <td className="is-r pa-num">{num(sum('tax'))}</td>
                  <td className="is-r pa-num">{num(sum('net'))}</td>
                  <td className="is-r pa-num">{num(sum('fees'))}</td>
                  <td className="is-r pa-num">{num(sum('acc'))}</td>
                  <td className="is-r pa-num">{num(sum('total'))}</td>
                </tr>
              </tbody>
            </table>
          </div>
          {groups.length > 1 && (
            <div className="pa-tablewrap" style={{ overflowX: 'auto' }}>
              <table className="pa-table" style={{ minWidth: 640 }}>
                <thead>
                  <tr>
                    <th>Grupp</th>
                    <th className="is-r">Anställda</th>
                    <th className="is-r">Bruttolön</th>
                    <th className="is-r">Arbetsgivaravgifter</th>
                    <th className="is-r">Semesterlöneskuld</th>
                    <th className="is-r">Total kostnad</th>
                  </tr>
                </thead>
                <tbody>
                  {groups.map((g) => {
                    const gr = rows.filter((r) => r.cat === g)
                    const s = (k: keyof Row) => gr.reduce((t, x) => t + (x[k] as number), 0)
                    return (
                      <tr key={g}>
                        <td className="is-strong">{g === 'Tjänsteman' ? 'Tjänstemän' : g}</td>
                        <td className="is-r pa-num">{new Set(gr.map((r) => r.emp)).size}</td>
                        <td className="is-r pa-num">{num(s('gross'))}</td>
                        <td className="is-r pa-num">{num(s('fees'))}</td>
                        <td className="is-r pa-num">{num(s('acc'))}</td>
                        <td className="is-r pa-num">{num(s('total'))}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="pa-xs pa-muted">Bara bokförda lönekörningar räknas med. Semesterlöneskuld är månadens avsättning; total kostnad inkluderar även arbetsgivaravgifterna på den.</p>
        </div>
      )}
    </Page>
  )
}

/** The demo staff's semester this semesterår (from 1 april): taken and saved days, as Löner records them. */
const VACATION: Record<string, { taken: number; saved: number }> = { e1: { taken: 19, saved: 5 }, e2: { taken: 22, saved: 2 }, e3: { taken: 14, saved: 0 } }

export function SemesterskuldPage() {
  const { books: b } = useStore()
  const y = yearOf(b)
  const per = endOf(y)
  const start = isoOf(Number(per.slice(5, 7)) >= 4 ? Number(per.slice(0, 4)) : Number(per.slice(0, 4)) - 1, 4, 1)
  const rows = b.employees
    .filter((e) => e.start <= per && (!e.inactive || e.inactive > per) && (e.salary[y] ?? e.salary[OPEN_YEAR]))
    .map((e) => {
      const salary = e.salary[y] ?? e.salary[OPEN_YEAR]
      const days = 25
      const v = VACATION[e.id] ?? { taken: 0, saved: 0 }
      const left = days - v.taken
      const debt = Math.round((left + v.saved) * salary * (1 / 21 + 0.008) * (1 + FEE))
      return { id: e.id, name: e.name, days, taken: v.taken, left, saved: v.saved, debt }
    })
  const total = rows.reduce((s, r) => s + r.debt, 0)
  const booked = -(['2920', '2940'].reduce((s, a) => s + (openingOf(b, y)[a] ?? 0) + (movement(b, `${y}-01-01`, per)[a] ?? 0), 0))
  const diff = total - booked
  return (
    <Page
      title="Semesterskuld"
      parent={parent}
      actions={<Export name={`semesterskuld-${y}`} rows={() => [['Anställd', 'Dagar', 'Uttagna', 'Kvar', 'Sparade', 'Skuld'], ...rows.map((r) => [r.name, r.days, r.taken, r.left, r.saved, r.debt])]} />}
    >
      {rows.length === 0 ? (
        <Empty icon="users" title="Ingen semesterskuld" text="Ingen anställd har intjänad semester som inte är uttagen per datumet, och inget är bokfört på 2920 eller 2940." />
      ) : (
        <div className="pa-stack-sm">
          <p className="pa-muted">Per {per} · Dagar för semesteråret som börjar {start}</p>
          {Math.abs(diff) > 1 && (
            <div className="pa-note">
              <Icon name="exclamationTriangle" />
              <p style={{ flex: 1 }}>Bokfört ligger {kr(Math.abs(diff))} {diff > 0 ? 'under' : 'över'} den beräknade skulden.</p>
              <Btn href="/bookkeeping?new=1">Stäm av</Btn>
            </div>
          )}
          <div className="pa-tablewrap">
            <table className="pa-table">
              <thead>
                <tr>
                  <th>Anställd</th>
                  <th className="is-r">Dagar</th>
                  <th className="is-r">Uttagna</th>
                  <th className="is-r">Kvar</th>
                  <th className="is-r">Sparade</th>
                  <th className="is-r">Skuld</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="is-strong">{r.name}</td>
                    <td className="is-r pa-num">{r.days}</td>
                    <td className="is-r pa-num">{r.taken}</td>
                    <td className="is-r pa-num">{r.left}</td>
                    <td className="is-r pa-num">{r.saved}</td>
                    <td className="is-r pa-num">{num(r.debt)}</td>
                  </tr>
                ))}
                <tr className="is-sum">
                  <td colSpan={5}>Summa</td>
                  <td className="is-r pa-num">{num(total)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="pa-muted">Bokfört (2920/2940) {kr(booked)}{Math.abs(diff) <= 1 ? ', samma som den beräknade skulden' : ''}</p>
        </div>
      )}
    </Page>
  )
}

// ---------------------------------------------------------------- EU: periodisk sammanställning and OSS

const QUARTER_SPANS = ['jan-mar', 'apr-jun', 'jul-sep', 'okt-dec']
const MONTH_CAP = MONTHS.map((m) => m.charAt(0).toUpperCase() + m.slice(1))
const lastEnded = () => {
  const m = Number(TODAY.slice(5, 7))
  const q = Math.ceil(m / 3) - 1
  return q >= 1 ? { y: Number(TODAY.slice(0, 4)), q } : { y: Number(TODAY.slice(0, 4)) - 1, q: 4 }
}

/** EU sales in a period: the lines on 3308 (tjänster, ruta 39), 3108 (varor, ruta 35) and 3107 (trepart). */
function euSales(b: Books, from: string, to: string) {
  const mv = movement(b, from, to)
  return { tj: -(mv['3308'] ?? 0), varor: -(mv['3108'] ?? 0), tre: -(mv['3107'] ?? 0) }
}

export function PeriodiskPage() {
  const { books: b } = useStore()
  const le = lastEnded()
  const [cadence, setCadence] = useKeptHere<'q' | 'm'>('periodicitet', 'q', (v) => v === 'q' || v === 'm')
  const [year, setYear] = useKeptHere('ar', le.y, (v) => Number.isInteger(v))
  const [period, setPeriod] = useKeptHere('period', le.q, (v) => Number.isInteger(v))
  const p = cadence === 'q' ? Math.min(4, Math.max(1, period)) : Math.min(12, Math.max(1, period))
  const from = cadence === 'q' ? isoOf(year, (p - 1) * 3 + 1, 1) : isoOf(year, p, 1)
  const to = cadence === 'q' ? isoOf(year, p * 3, lastDayOf(year, p * 3)) : isoOf(year, p, lastDayOf(year, p))
  const label = cadence === 'q' ? `Kvartal ${p} (${QUARTER_SPANS[p - 1]}) ${year}` : `${MONTH_CAP[p - 1]} ${year}`
  const s = euSales(b, from, to)
  const none = !s.tj && !s.varor && !s.tre
  return (
    <Page title="Periodisk sammanställning" parent={parent}>
      <div className="pa-stack-sm">
        <section className="pa-card pa-card-pad">
          <div className="pa-row3">
            <Field label="Periodicitet">
              <select className="pa-select" value={cadence} onChange={(e) => { const c = e.target.value as 'q' | 'm'; setCadence(c); setPeriod(c === 'q' ? le.q : Math.min(12, le.q * 3)) }}>
                <option value="m">Månadsvis</option>
                <option value="q">Kvartalsvis</option>
              </select>
            </Field>
            <Field label="År">
              <select className="pa-select" value={year} onChange={(e) => setYear(Number(e.target.value))}>
                {[...b.years].reverse().map((x) => (
                  <option key={x} value={x}>{x}</option>
                ))}
              </select>
            </Field>
            <Field label="Period">
              <select className="pa-select" value={p} onChange={(e) => setPeriod(Number(e.target.value))}>
                {cadence === 'q'
                  ? [1, 2, 3, 4].map((q) => <option key={q} value={q}>Kvartal {q} ({QUARTER_SPANS[q - 1]})</option>)
                  : MONTH_CAP.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
              </select>
            </Field>
          </div>
        </section>
        <section className="pa-card pa-card-pad">
          <h2 className="pa-h3" style={{ marginBottom: 10 }}>Periodisk sammanställning: {label}</h2>
          <div className="pa-grid is-3">
            <Stat label="Tjänster (typ 3)" value={kr(s.tj)} />
            <Stat label="Varor (typ 1)" value={kr(s.varor)} />
            <Stat label="Trepart (typ 2)" value={kr(s.tre)} />
          </div>
        </section>
        {none && (
          <Empty icon="percentBadge" title="Inga EU-försäljningar i perioden" text="Inga EU-försäljningar med omvänd skattskyldighet under denna period. Periodisk sammanställning behöver inte lämnas in.">
            <a className="pa-link" href="https://www.skatteverket.se/foretag/skatterochavdrag/moms/periodisksammanstallning.html" target="_blank" rel="noopener noreferrer">Läs mer hos Skatteverket</a>
          </Empty>
        )}
      </div>
    </Page>
  )
}

export function OssPage() {
  const { books: b } = useStore()
  const le = lastEnded()
  const [year, setYear] = useKeptHere('ar', le.y, (v) => Number.isInteger(v))
  const [q, setQ] = useKeptHere('kvartal', le.q, (v) => Number.isInteger(v))
  const after = q === 4 ? { y: year + 1, m: 1 } : { y: year, m: q * 3 + 1 }
  const due = isoOf(after.y, after.m, lastDayOf(after.y, after.m))
  const eur = (x: number) => `${x.toFixed(2).replace('.', ',')} €`
  return (
    <Page title="OSS-underlag" parent={parent} actions={<Export name={`oss-underlag-${year}-q${q}`} rows={() => [['Land', 'Varor eller tjänster', 'Momssats', 'Exkl. moms (EUR)', 'Moms (EUR)', 'Moms (kr)']]} />}>
      <div className="pa-stack-sm">
        <div className="pa-toolbar" style={{ alignItems: 'flex-end', gap: 12 }}>
          <Field label="År">
            <select className="pa-select" value={year} onChange={(e) => setYear(Number(e.target.value))}>
              {[...b.years].reverse().map((x) => (
                <option key={x} value={x}>{x}</option>
              ))}
            </select>
          </Field>
          <Field label="Kvartal">
            <select className="pa-select" value={q} onChange={(e) => setQ(Number(e.target.value))}>
              {[1, 2, 3, 4].map((x) => (
                <option key={x} value={x}>Kvartal {x}</option>
              ))}
            </select>
          </Field>
        </div>
        <div className="pa-grid is-3">
          <Stat label="Försäljning exkl. moms" value={eur(0)} />
          <Stat label="Moms" value={eur(0)} />
          <Stat label="Rättelser" value={eur(0)} />
        </div>
        <p className="pa-muted">Ingen OSS-försäljning i kvartalet. Lämna ändå en nolldeklaration senast {due}.</p>
      </div>
    </Page>
  )
}

// ---------------------------------------------------------------- Bokslutsbilagor and Systemdokumentation

export function BokslutsbilagorPage() {
  const { books: b } = useStore()
  const y = yearOf(b)
  const day = `${y}-12-31`
  const closed = y < OPEN_YEAR
  const ub = useMemo(() => {
    const ib = openingOf(b, y)
    const mv = movement(b, `${y}-01-01`, endOf(y))
    const out: Record<string, number> = { ...ib }
    for (const [a, v] of Object.entries(mv)) if (Number(a[0]) <= 2) out[a] = (out[a] ?? 0) + v
    return out
  }, [b, y])
  // The accounts that are stämda av: the bank, the skattekonto, then the ones the registers back.
  const sk = skattekontoNow(b)
  const signedBy = closed ? `Sara Lind, ${y + 1}-01-19 10:14` : null
  const rows: { a: string; sub: string; booked: number; doc: number; sign: string; files: number }[] = [
    { a: '1930', sub: 'Banken (saldo vid signering)', booked: ub['1930'] ?? 0, doc: ub['1930'] ?? 0, sign: signedBy ?? `t.o.m. ${y}-11-30 (Sara Lind), inte balansdagen`, files: closed ? 12 : 11 },
    { a: '1630', sub: 'Skatteverket', booked: ub['1630'] ?? 0, doc: closed ? ub['1630'] ?? 0 : sk.saldo, sign: signedBy ?? 'Ej signerad', files: closed ? 12 : 11 },
    { a: '1510', sub: 'Kundreskontra', booked: ub['1510'] ?? 0, doc: ub['1510'] ?? 0, sign: signedBy ?? 'Ej signerad', files: 0 },
    { a: '2440', sub: 'Leverantörsreskontra', booked: -(ub['2440'] ?? 0), doc: -(ub['2440'] ?? 0), sign: signedBy ?? 'Ej signerad', files: 0 },
    { a: '2650', sub: 'Momsdeklarationen', booked: -(ub['2650'] ?? 0), doc: -(ub['2650'] ?? 0), sign: signedBy ?? 'Ej signerad', files: closed ? 1 : 0 },
  ].filter((r) => r.booked !== 0 || r.doc !== 0)
  const signed = rows.filter((r) => r.sign === signedBy && signedBy).length
  const files = rows.reduce((s, r) => s + r.files, 0)
  return (
    <Page
      title="Bokslutsbilagor"
      parent={parent}
      actions={<Export name={`bokslutsbilagor-${y}`} rows={() => [['Konto', 'Bokfört', 'Enligt underlag', 'Differens', 'Signering', 'Filer'], ...rows.map((r) => [`${r.a} ${ACCOUNTS[r.a] ?? ''}`, r.booked, r.doc, r.booked - r.doc, r.sign, r.files])]} />}
    >
      {rows.length === 0 ? (
        <Empty icon="archiveBox" title="Inga balanskonton ännu" text="Pärmen fylls när räkenskapsåret har saldon eller rörelser på balanskonton. Stäm av och signera dem på Avstämning.">
          <Btn href="/reconciliation">Öppna Avstämning</Btn>
        </Empty>
      ) : (
        <div className="pa-stack-sm">
          <p className="pa-muted">
            {rows.length} balanskonton per {day}, {signed} signerade per balansdagen, {files} bifogade filer · checklista {closed ? '8 av 8' : '3 av 8'}
          </p>
          <div className="pa-tablewrap" style={{ overflowX: 'auto' }}>
            <table className="pa-table" style={{ minWidth: 720 }}>
              <thead>
                <tr>
                  <th>Konto</th>
                  <th className="is-r">Bokfört</th>
                  <th className="is-r">Enligt underlag</th>
                  <th className="is-r">Differens</th>
                  <th>Signering</th>
                  <th className="is-r">Filer</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.a}>
                    <td>
                      <Link href={r.a === '1930' || r.a === '1630' ? '/reconciliation' : ledgerHref(r.a)} className="pa-link">{r.a} {ACCOUNTS[r.a] ?? ''}</Link>
                      <span className="pa-xs pa-muted" style={{ display: 'block' }}>{r.sub}</span>
                    </td>
                    <td className="is-r pa-num">{num(r.booked)}</td>
                    <td className="is-r pa-num">{num(r.doc)}</td>
                    <td className={cx('is-r pa-num', r.booked - r.doc !== 0 && 'pa-attn')}>{num(r.booked - r.doc)}</td>
                    <td className={r.sign === 'Ej signerad' ? 'pa-muted' : undefined}>{r.sign}</td>
                    <td className="is-r pa-num">{r.files}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Page>
  )
}

export function SystemdokPage() {
  const { books: b } = useStore()
  const y = yearOf(b)
  const lock = lockedThrough(b)
  const used = new Set(b.vouchers.flatMap((v) => v.lines.map((l) => l.a)))
  const members = b.demo ? b.base.members.filter((m) => b.settings[`member-gone:${m.email}`] !== true).length + b.ov.invites.length : 1
  const parts = [
    'Fakturering',
    b.settings['inv-type-quote'] !== false && 'Offerter',
    b.settings['inv-orders'] === true && 'Kundorder',
    'Leverantörsfakturor',
    'Bank',
    b.employees.length > 0 && 'Lön',
    'Moms',
    b.assets.length > 0 && 'Tillgångar',
    b.accruals.length > 0 && 'Periodiseringar',
    b.settings['bk-dimensions'] !== false && 'Dimensioner',
    b.settings['bk-mileage'] === true && 'Körjournal',
  ].filter(Boolean)
  const integrations = [b.bankConnected && 'Bank (PSD2)', (b.demo || b.steps.skv) && 'Skatteverket (ombud)', 'MCP-servern för AI-agenter'].filter(Boolean)
  const rows: [string, string][] = [
    ['Bokföringssystem', `${BRAND_NAME}, programversion 2026.12`],
    ['Kontoplan', `BAS 2024, ${used.size} aktiva konton`],
    ['Delsystem som används', parts.join(', ')],
    ['Verifikationsserier', 'V Verifikationer'],
    ['Bokföringen låst t.o.m.', lock || 'Inget låsdatum'],
    ['Behörigheter', `${members} användare`],
    ['API-nycklar', 'Inga aktiva nycklar'],
    ['Integrationer', integrations.join(', ') || '-'],
  ]
  return (
    <Page title="Systemdokumentation" parent={parent} actions={<Export name={`systemdokumentation-${y}`} rows={() => [['Avsnitt', 'Innehåll'], ...rows]} />}>
      <div className="pa-stack-sm">
        <p className="pa-muted">
          Systemdokumentation för {y}-01-01 till {y}-12-31, framtagen {TODAY} ur företagets inställningar. Ladda ner som PDF och spara den med räkenskapsinformationen.
        </p>
        <div className="pa-tablewrap">
          <table className="pa-table">
            <thead>
              <tr>
                <th style={{ width: 220 }}>Avsnitt</th>
                <th>Innehåll</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(([k, v]) => (
                <tr key={k}>
                  <td className="is-strong">{k}</td>
                  <td>{v || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Page>
  )
}

/** The reports this file draws, by their address under /reports. */
export const MORE_REPORTS: Record<string, () => ReactNode> = {
  'income-statement': () => <IncomeStatementPage />,
  'balance-sheet': () => <BalanceSheetPage />,
  kassaflodesanalys: () => <CashFlowPage />,
  lonejournal: () => <LonejournalPage />,
  semesterskuld: () => <SemesterskuldPage />,
  'periodisk-sammanstallning': () => <PeriodiskPage />,
  'oss-underlag': () => <OssPage />,
  bokslutsbilagor: () => <BokslutsbilagorPage />,
  systemdokumentation: () => <SystemdokPage />,
}
