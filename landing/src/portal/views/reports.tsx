// Rapporter: Resultat, Balans, Huvudbok, Nyckeltal, Budget and Fler rapporter. Every figure is
// read from the vouchers, so the reports agree with each other and with the VAT boxes.
import { Fragment, Suspense, lazy, useEffect, useMemo, useState } from 'react'
import { Link, Redirect, useLocation, useParams } from 'wouter'
import { MORE_REPORTS } from './morereports'
import { Icon } from '../icons'
import { ACCOUNTS, OPEN_YEAR, TODAY } from '../model'
import { actualsOf, balanceAt, invStatus, invTitle, movement, movementDim, openingOf, resultOf, sinvStatus, useStore, type Books } from '../store'
import { AttnLine, Badge, Btn, Dialog, Empty, Field, Menu, Page, Search, Section, Seg, Stat, useIsPhone, useQuery, useToast, useKeptHere } from '../ui'
import { exportName, saveBlob, xlsx } from '../xlsx'
import { cx, daysBetween, isoOf, kr, lastDayOf, MON, MONTHS, num, pct } from '../format'
import { download } from './ledger'

const repYearOf = (b: Books) => b.year || OPEN_YEAR
const endOf = (y: number) => (y === OPEN_YEAR ? TODAY : `${y}-12-31`)

const RESULT_CLASSES: [string, string][] = [
  ['3', '3 Rörelsens inkomster/intäkter'],
  ['4', '4 Material- och varukostnader'],
  ['5', '5 Övriga externa kostnader'],
  ['6', '6 Övriga externa kostnader'],
  ['7', '7 Personalkostnader'],
  ['8', '8 Finansiella poster och bokslutsdispositioner'],
]

function csv(name: string, rows: (string | number)[][]) {
  download(name, '﻿' + rows.map((r) => r.join(';')).join('\r\n'), 'text/csv;charset=utf-8')
}

function ExportBtn({ onClick }: { onClick: () => void }) {
  const toast = useToast()
  return (
    <Btn
      size="tb"
      icon="arrowDownTray"
      onClick={() => {
        onClick()
        toast('Rapporten är nedladdad', 'Som CSV, öppnas i Excel.')
      }}
    >
      Exportera
    </Btn>
  )
}

// ---------------------------------------------------------------- Resultat

// The dimension filter comes with the Dimensioner file; until it is in, its label and two bars stand
// where it will be, as the app's loading state.
const DimFilterLazy = lazy(() => import('./dimensions').then((m) => ({ default: m.DimFilter })))
function DimFilterSlot(props: { dimNo: number; codes: string[]; multi?: boolean; onChange: (dimNo: number, codes: string[]) => void }) {
  return (
    <Suspense
      fallback={
        <div className="pa-dimfilter">
          <span className="pa-dimfilter-label">Dimension</span>
          <span className="pa-skel" style={{ width: 170, height: 32 }} />
          <span className="pa-skel" style={{ width: 200, height: 32 }} />
        </div>
      }
    >
      <DimFilterLazy {...props} />
    </Suspense>
  )
}
/** The report's dimension filter in the address, as the app's ?dim_no=6&dim_code=P001 (codes comma-joined). */
function useDimFilter() {
  const { books: b } = useStore()
  const [q, setQ] = useQuery()
  const on = b.settings['bk-dimensions'] !== false
  const dimNo = Number(q.get('dim_no') ?? 6)
  const codes = on ? (q.get('dim_code') ?? '').split(',').filter(Boolean) : []
  const set = (no: number, cs: string[]) => {
    setQ('dim_no', no === 6 && cs.length === 0 ? null : String(no))
    setQ('dim_code', cs.length ? cs.join(',') : null)
  }
  return { on, dimNo, codes, set }
}

type RangePreset = 'full_year' | 'ytd' | 'this_month' | 'last_month' | 'this_quarter' | 'last_quarter' | 'custom'
const PRESET_LABEL: Record<RangePreset, string> = {
  full_year: 'Hela året',
  ytd: 'Hittills i år',
  this_month: 'Denna månad',
  last_month: 'Förra månaden',
  this_quarter: 'Detta kvartal',
  last_quarter: 'Förra kvartalet',
  custom: 'Anpassat',
}
const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
const monthEnd = (y: number, m: number) => iso(y, m, new Date(Date.UTC(y, m, 0)).getUTCDate())
/** A preset's window, as the app's resolvePreset: from today, held inside the year. */
function presetRange(p: RangePreset, y: number, from?: string | null, to?: string | null): { from: string; to: string } {
  const start = `${y}-01-01`
  const end = `${y}-12-31`
  const clamp = (d: string) => (d < start ? start : d > end ? end : d)
  const [ty, tm] = [Number(TODAY.slice(0, 4)), Number(TODAY.slice(5, 7))]
  const shift = (k: number) => {
    const i = ty * 12 + tm - 1 + k
    return [Math.floor(i / 12), (i % 12) + 1] as const
  }
  const q0 = Math.floor((tm - 1) / 3) * 3 + 1
  switch (p) {
    case 'ytd':
      return { from: start, to: clamp(TODAY) }
    case 'this_month':
      return { from: clamp(iso(ty, tm, 1)), to: clamp(monthEnd(ty, tm)) }
    case 'last_month': {
      const [ly, lm] = shift(-1)
      return { from: clamp(iso(ly, lm, 1)), to: clamp(monthEnd(ly, lm)) }
    }
    case 'this_quarter':
      return { from: clamp(iso(ty, q0, 1)), to: clamp(monthEnd(ty, q0 + 2)) }
    case 'last_quarter': {
      const i = ty * 12 + q0 - 1 - 3
      const [qy, qm] = [Math.floor(i / 12), (i % 12) + 1]
      return { from: clamp(iso(qy, qm, 1)), to: clamp(monthEnd(qy, qm + 2)) }
    }
    case 'custom': {
      const f = clamp(from || start)
      const t = clamp(to || end)
      return f <= t ? { from: f, to: t } : { from: t, to: f }
    }
    default:
      return { from: start, to: end }
  }
}
const yearBack = (d: string) => `${Number(d.slice(0, 4)) - 1}${d.slice(4) === '-02-29' ? '-02-28' : d.slice(4)}`
/** The app's class-8 blocks (class-8-groups.ts), and whether each counts in Resultat efter finansiella poster. */
const CLASS8: { key: string; head: string; total: string; above: boolean; has: (a: string) => boolean }[] = [
  { key: 'fin', head: 'Finansiella poster', total: 'Summa finansiella poster', above: true, has: (a) => a.slice(0, 2) >= '80' && a.slice(0, 2) <= '84' },
  { key: 'ovr', head: 'Övriga finansiella poster', total: 'Summa övriga finansiella poster', above: true, has: (a) => ['85', '86', '87'].includes(a.slice(0, 2)) },
  { key: 'disp', head: 'Bokslutsdispositioner', total: 'Summa bokslutsdispositioner', above: false, has: (a) => a.startsWith('88') },
  { key: 'skatt', head: 'Skatter', total: 'Summa skatter', above: false, has: (a) => a.startsWith('89') && a[2] !== '9' },
  { key: 'arets', head: 'Årets resultat', total: 'Summa årets resultat', above: false, has: (a) => a.startsWith('899') },
]
/** A deviation's percent, one decimal ("12,5 %"), as the app's. */
const devPct = (dev: number, bud: number) => (bud ? `${(Math.round((dev / Math.abs(bud)) * 1000) / 10).toFixed(1).replace('.', ',')} %` : '')

/** Period, as the app's ReportDateRange: the presets and Anpassat with Från and Till. */
function PeriodPicker({ preset, from, to, onPick }: { preset: RangePreset; from: string; to: string; onPick: (p: RangePreset, from?: string, to?: string) => void }) {
  const [f, setF] = useState(from)
  const [t, setT] = useState(to)
  return (
    <div className="pa-repfield">
      <span className="pa-repfield-label">Period</span>
      <Menu
        label={`Period: ${preset === 'custom' ? `${from} till ${to}` : PRESET_LABEL[preset]}`}
        className="pa-btn is-outline pa-reppick"
        trigger={<>{preset === 'custom' ? `${from} till ${to}` : PRESET_LABEL[preset]}<Icon name="chevronDown" className="pa-chev" /></>}
        render={(close) => (
          <div className="pa-reprange">
            {(['full_year', 'ytd', 'this_month', 'last_month', 'this_quarter', 'last_quarter'] as const).map((p) => (
              <button
                key={p}
                type="button"
                role="menuitem"
                className="pa-split-mi"
                onClick={() => {
                  close()
                  onPick(p)
                }}
              >
                <span className="pa-split-mi-text">
                  <span className="pa-split-mi-label">{PRESET_LABEL[p]}</span>
                </span>
                {p === preset && <Icon name="check" />}
              </button>
            ))}
            <div className="pa-reprange-custom">
              <p className="pa-xs pa-muted">{PRESET_LABEL.custom}</p>
              <div className="pa-row2">
                <Field label="Från">
                  <input className="pa-input" type="date" value={f} onChange={(e) => setF(e.target.value)} />
                </Field>
                <Field label="Till">
                  <input className="pa-input" type="date" value={t} onChange={(e) => setT(e.target.value)} />
                </Field>
              </div>
              <Btn
                onClick={() => {
                  close()
                  onPick('custom', f, t)
                }}
              >
                Använd
              </Btn>
            </div>
          </div>
        )}
      />
    </div>
  )
}

export function ResultPage() {
  const { books: b } = useStore()
  const toast = useToast()
  const [q, setQ] = useQuery()
  const y = repYearOf(b)
  const view = q.get('vy') === 'manad' ? 'manad' : 'period'
  const df = useDimFilter()
  const fkey = df.codes.join(',')
  const preset = (q.get('period') as RangePreset | null) ?? 'ytd'
  const win = presetRange(preset in PRESET_LABEL ? preset : 'ytd', y, q.get('fran'), q.get('till'))
  const prior = { from: yearBack(win.from), to: yearBack(win.to) }
  const hasPrev = b.years.includes(y - 1)
  const budgets = b.budgets.filter((x) => x.year === y)
  const budget = budgets.find((x) => x.id === q.get('budget')) ?? null
  const wholeMonths = win.from.slice(8) === '01' && win.to === monthEnd(Number(win.to.slice(0, 4)), Number(win.to.slice(5, 7)))
  const hasBudget = !!budget && wholeMonths
  const mv = (from: string, to: string) => (df.codes.length ? movementDim(b, from, to, df.dimNo, df.codes) : movement(b, from, to))
  const cur = useMemo(() => mv(win.from, win.to), [b, win.from, win.to, df.dimNo, fkey]) // eslint-disable-line react-hooks/exhaustive-deps
  const prev = useMemo(() => mv(prior.from, prior.to), [b, prior.from, prior.to, df.dimNo, fkey]) // eslint-disable-line react-hooks/exhaustive-deps
  const months = useMemo(() => Array.from({ length: 12 }, (_, i) => mv(isoOf(y, i + 1, 1), isoOf(y, i + 1, lastDayOf(y, i + 1)))), [b, y, df.dimNo, fkey]) // eslint-disable-line react-hooks/exhaustive-deps
  // The budget over the window's months: every view summed, or the chosen dimension values' lines.
  const bud = useMemo(() => {
    const out: Record<string, number> = {}
    if (!hasBudget || !budget) return out
    const m0 = Number(win.from.slice(5, 7)) - 1
    const m1 = Number(win.to.slice(5, 7)) - 1
    for (const [k, lines] of Object.entries(budget.lines)) {
      if (df.codes.length && !df.codes.some((c) => k === `${df.dimNo}:${c}`)) continue
      for (const [acc, ms] of Object.entries(lines)) out[acc] = (out[acc] ?? 0) + ms.slice(m0, m1 + 1).reduce((x, n) => x + n, 0)
    }
    return out
  }, [hasBudget, budget, win.from, win.to, df.dimNo, fkey]) // eslint-disable-line react-hooks/exhaustive-deps
  const val = (m: Record<string, number>, a: string) => -(m[a] ?? 0)
  const accounts = [...new Set([...Object.keys(cur), ...Object.keys(prev), ...Object.keys(bud)])].filter((a) => /^[3-8]\d{3}$/.test(a) && (val(cur, a) || val(prev, a) || bud[a])).sort()
  const total = (m: Record<string, number>, as = accounts) => as.reduce((x, a) => x + val(m, a), 0)
  const budSum = (as: string[]) => as.reduce((x, a) => x + (bud[a] ?? 0), 0)
  // The latest posted verifikat in the window, as the app's fact line.
  const latest = b.vouchers.filter((v) => v.date >= win.from && v.date <= win.to).reduce((x, v) => (v.no > x ? v.no : x), 0)
  const cols = 3 + (hasBudget ? 3 : 0) + 1
  const BudCells = ({ as }: { as: string[] }) => {
    const bb = budSum(as)
    const dev = total(cur, as) - bb
    const tone = dev === 0 ? undefined : dev > 0 ? 'pa-pos' : 'pa-neg'
    return (
      <>
        <td className="is-r">{num(bb)}</td>
        <td className={cx('is-r', tone)}>{num(dev)}</td>
        <td className={cx('is-r', tone)}>{devPct(dev, bb)}</td>
      </>
    )
  }
  const row = (a: string) => (
    <tr key={a}>
      <td className="is-strong">
        <Link href={`/reports/huvudbok?konto=${a}`}>{a}</Link>
      </td>
      <td className="is-cut">{ACCOUNTS[a] ?? `Konto ${a}`}</td>
      <td className="is-r">{num(val(cur, a))}</td>
      {hasBudget && <BudCells as={[a]} />}
      <td className="is-r pa-hide-phone pa-muted">{hasPrev ? num(val(prev, a)) : '-'}</td>
    </tr>
  )
  const sumRow = (label: string, as: string[], key: string) => (
    <tr key={key} className="pa-repsum">
      <td colSpan={2} className="pa-strong">{label}</td>
      <td className="is-r pa-strong">{num(total(cur, as))}</td>
      {hasBudget && <BudCells as={as} />}
      <td className="is-r pa-hide-phone pa-strong">{hasPrev ? num(total(prev, as)) : '-'}</td>
    </tr>
  )
  const exportRows = (): (string | number)[][] => [
    ['Konto', 'Kontonamn', 'Innevarande', ...(hasBudget ? ['Budget', 'Avvikelse'] : []), 'Föregående'],
    ...accounts.map((a) => [a, ACCOUNTS[a] ?? '', val(cur, a), ...(hasBudget ? [bud[a] ?? 0, val(cur, a) - (bud[a] ?? 0)] : []), val(prev, a)]),
    ['', 'Beräknat resultat', total(cur), ...(hasBudget ? [budSum(accounts), total(cur) - budSum(accounts)] : []), total(prev)],
  ]
  const pick = (p: RangePreset, f?: string, t?: string) => {
    setQ('period', p === 'ytd' ? null : p)
    setQ('fran', p === 'custom' ? f ?? null : null)
    setQ('till', p === 'custom' ? t ?? null : null)
  }
  const c8 = accounts.filter((a) => a[0] === '8')
  const above8 = CLASS8.filter((g) => g.above)
  const afterFin = [...accounts.filter((a) => a[0] !== '8'), ...c8.filter((a) => above8.some((g) => g.has(a)))]
  const netCur = total(cur)
  return (
    <Page
      title="Resultat"
      actions={
        view === 'period' && (
          <Menu
            label="Exportera"
            className="pa-btn is-outline is-tb"
            align="end"
            trigger={<><Icon name="arrowDownTray" className="pa-i" /> Exportera <Icon name="chevronDown" className="pa-chev" /></>}
            items={[
              { label: 'Ladda ner PDF', onSelect: () => window.print() },
              {
                label: 'Ladda ner Excel',
                onSelect: () => {
                  saveBlob(exportName('resultatrapport', b.name, win.to, 'xlsx'), xlsx('Resultatrapport', exportRows()))
                  toast('Rapporten är nedladdad')
                },
              },
            ]}
          />
        )
      }
    >
      <div className="pa-toolbar pa-reptools">
        <Seg
          label="Visa"
          items={[
            { id: 'period', label: 'Period' },
            { id: 'manad', label: 'Per månad' },
          ]}
          value={view}
          onChange={(v) => setQ('vy', v === 'period' ? null : v)}
        />
        {view === 'period' && <PeriodPicker key={`${win.from}|${win.to}`} preset={preset} from={win.from} to={win.to} onPick={pick} />}
        {df.on && <DimFilterSlot multi dimNo={df.dimNo} codes={df.codes} onChange={df.set} />}
        {view === 'period' && budgets.length > 0 && (
          <div className="pa-repfield">
            <span className="pa-repfield-label">Budget</span>
            <select className="pa-select pa-repbudget" aria-label="Budget" value={budget?.id ?? ''} onChange={(e) => setQ('budget', e.target.value || null)}>
              <option value="">Ingen budget</option>
              {budgets.map((x) => (
                <option key={x.id} value={x.id}>{x.name}{x.def ? ' · standard' : ''}</option>
              ))}
            </select>
          </div>
        )}
        {view === 'period' && latest > 0 && <span className="pa-xs pa-muted pa-repfact">Senaste bokförda verifikat: V{latest}</span>}
      </div>
      {view === 'period' && budget && !wholeMonths && (
        <AttnLine>Budgeten jämförs bara för hela månader. Välj ett intervall som börjar och slutar med en hel månad, till exempel Förra månaden eller Hela året.</AttnLine>
      )}
      {accounts.length === 0 ? (
        <Empty icon="chartBar" title="Inga intäkter eller kostnader i perioden" text="Välj ett annat räkenskapsår eller datumintervall." />
      ) : view === 'period' ? (
        <>
          <div className="pa-tablewrap pa-repwrap">
            <table className="pa-table">
              <thead>
                <tr>
                  <th>Konto</th>
                  <th>Kontonamn</th>
                  <th className="is-r" title={`${win.from} till ${win.to}`}>Innevarande</th>
                  {hasBudget && (
                    <>
                      <th className="is-r" title={`${budget!.name}: ${win.from.slice(0, 7)} - ${win.to.slice(0, 7)}`}>Budget</th>
                      <th className="is-r">Avvikelse</th>
                      <th className="is-r">Avv. %</th>
                    </>
                  )}
                  <th className="is-r pa-hide-phone" title={hasPrev ? `${prior.from} till ${prior.to}` : undefined}>Föregående</th>
                </tr>
              </thead>
              <tbody>
                {RESULT_CLASSES.filter(([c]) => accounts.some((a) => a[0] === c)).map(([c, label]) => (
                  <Fragment key={c}>
                    <tr className="is-group">
                      <td colSpan={cols}>{label}</td>
                    </tr>
                    {c !== '8' ? (
                      <>
                        {accounts.filter((a) => a[0] === c).map(row)}
                        {sumRow('Summa', accounts.filter((a) => a[0] === c), `sum-${c}`)}
                      </>
                    ) : (
                      <>
                        {CLASS8.filter((g) => g.above && c8.some(g.has)).map((g) => (
                          <Fragment key={g.key}>
                            <tr className="pa-repsub">
                              <td colSpan={cols}>{g.head}</td>
                            </tr>
                            {c8.filter(g.has).map(row)}
                            {sumRow(g.total, c8.filter(g.has), `t-${g.key}`)}
                          </Fragment>
                        ))}
                        {sumRow('Resultat efter finansiella poster', afterFin, 'after-fin')}
                        {CLASS8.filter((g) => !g.above && c8.some(g.has)).map((g) => (
                          <Fragment key={g.key}>
                            <tr className="pa-repsub">
                              <td colSpan={cols}>{g.head}</td>
                            </tr>
                            {c8.filter(g.has).map(row)}
                            {sumRow(g.total, c8.filter(g.has), `t-${g.key}`)}
                          </Fragment>
                        ))}
                      </>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
          <div className={cx('pa-repnet', hasBudget && 'has-budget')}>
            <span className="pa-strong">Beräknat resultat</span>
            <span className={cx('pa-repnet-amount', netCur >= 0 ? 'pa-pos' : 'pa-neg')}>{kr(netCur)}</span>
            {hasBudget && <span className="pa-num">Budget {num(budSum(accounts))} kr · avvikelse {num(netCur - budSum(accounts))} kr</span>}
            <span className="pa-muted pa-num">{hasPrev ? kr(total(prev)) : '-'}</span>
          </div>
        </>
      ) : (
        <div className="pa-tablewrap" style={{ overflowX: 'auto' }}>
          <table className="pa-table" style={{ minWidth: 1100 }}>
            <thead>
              <tr>
                <th>Konto</th>
                {MON.map((m) => (
                  <th key={m} className="is-r">{m}</th>
                ))}
                <th className="is-r">Totalt</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((a) => (
                <tr key={a}>
                  <td className="is-nowrap is-strong" title={ACCOUNTS[a]}>{a} <span className="pa-muted" style={{ fontWeight: 400 }}>{(ACCOUNTS[a] ?? '').split(/[,(]/)[0].slice(0, 18)}</span></td>
                  {months.map((m, i) => (
                    <td key={i} className="is-r">{val(m, a) ? num(val(m, a)) : ''}</td>
                  ))}
                  <td className="is-r is-strong">{num(months.reduce((x, m) => x + val(m, a), 0))}</td>
                </tr>
              ))}
              <tr className="is-sum">
                <td>Resultat</td>
                {months.map((m, i) => (
                  <td key={i} className="is-r">{num(total(m))}</td>
                ))}
                <td className="is-r">{num(months.reduce((x, m) => x + total(m), 0))}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </Page>
  )
}

function ClassBlock({ label, rows, sumCur, sumPrev, hasPrev }: { label: string; rows: [string, number, number][]; sumCur: number; sumPrev: number; hasPrev: boolean }) {
  return (
    <>
      <tr className="is-group">
        <td colSpan={hasPrev ? 4 : 3}>{label}</td>
      </tr>
      {rows.map(([a, c, p]) => (
        <tr key={a}>
          <td className="is-strong">
            <Link href={`/reports/huvudbok?konto=${a}`}>{a}</Link>
          </td>
          <td className="is-cut">{ACCOUNTS[a] ?? `Konto ${a}`}</td>
          <td className="is-r">{num(c)}</td>
          {hasPrev && <td className="is-r pa-hide-phone pa-muted">{num(p)}</td>}
        </tr>
      ))}
      <tr>
        <td colSpan={2} className="pa-strong">Summa</td>
        <td className="is-r pa-strong">{num(sumCur)}</td>
        {hasPrev && <td className="is-r pa-hide-phone pa-strong">{num(sumPrev)}</td>}
      </tr>
    </>
  )
}

// ---------------------------------------------------------------- Balans

export function BalancePage() {
  const { books: b } = useStore()
  const y = repYearOf(b)
  const ib = useMemo(() => openingOf(b, y), [b, y])
  const mv = useMemo(() => movement(b, `${y}-01-01`, endOf(y)), [b, y])
  const accounts = [...new Set([...Object.keys(ib), ...Object.keys(mv)])].filter((a) => Number(a[0]) <= 2 && ((ib[a] ?? 0) !== 0 || (mv[a] ?? 0) !== 0)).sort()
  const res = -Object.entries(mv).reduce((s, [a, v]) => (Number(a[0]) >= 3 ? s + v : s), 0)
  const ub = (a: string) => (ib[a] ?? 0) + (mv[a] ?? 0)
  const sumOf = (c: string, f: (a: string) => number) => accounts.filter((a) => a[0] === c).reduce((s, a) => s + f(a), 0)
  const assets = sumOf('1', ub)
  const eqLiab = sumOf('2', ub) - res
  const block = (c: string, label: string, sumLabel: string, extra?: boolean) => (
    <>
      <tr className="is-group">
        <td colSpan={5}>{label}</td>
      </tr>
      {accounts
        .filter((a) => a[0] === c)
        .map((a) => (
          <tr key={a}>
            <td className="is-strong">
              <Link href={`/reports/huvudbok?konto=${a}`}>{a}</Link>
            </td>
            <td className="is-cut">{ACCOUNTS[a] ?? `Konto ${a}`}</td>
            <td className="is-r pa-hide-phone pa-muted">{num(ib[a] ?? 0)}</td>
            <td className="is-r pa-hide-phone">{num(mv[a] ?? 0)}</td>
            <td className="is-r">{num(ub(a))}</td>
          </tr>
        ))}
      {extra && (
        <tr>
          <td />
          <td>Beräknat resultat</td>
          <td className="is-r pa-hide-phone pa-muted">0</td>
          <td className="is-r pa-hide-phone">{num(-res)}</td>
          <td className="is-r">{num(-res)}</td>
        </tr>
      )}
      <tr>
        <td colSpan={2} className="pa-strong">{sumLabel}</td>
        <td className="is-r pa-hide-phone pa-strong">{num(sumOf(c, (a) => ib[a] ?? 0))}</td>
        <td className="is-r pa-hide-phone pa-strong">{num(sumOf(c, (a) => mv[a] ?? 0) - (extra ? res : 0))}</td>
        <td className="is-r pa-strong">{num(sumOf(c, ub) - (extra ? res : 0))}</td>
      </tr>
    </>
  )
  return (
    <Page
      title="Balans"
      meta={<span>{y === OPEN_YEAR ? `${y}, till och med ${TODAY}` : `${y}-12-31`}</span>}
      actions={<ExportBtn onClick={() => csv(`balansrapport-${y}.csv`, [['Konto', 'Kontonamn', 'Ingående balans', 'Förändring', 'Utgående balans'], ...accounts.map((a) => [a, ACCOUNTS[a] ?? '', ib[a] ?? 0, mv[a] ?? 0, ub(a)]), ['', 'Beräknat resultat', 0, -res, -res]])} />}
    >
      {accounts.length === 0 ? (
        <Empty icon="tableCells" title="Inga balanskonton än" text="Balansen fylls i när de första verifikaten är bokförda." />
      ) : (
        <div className="pa-stack-sm">
          <div className="pa-tablewrap">
            <table className="pa-table">
              <thead>
                <tr>
                  <th>Konto</th>
                  <th>Kontonamn</th>
                  <th className="is-r pa-hide-phone">Ingående balans</th>
                  <th className="is-r pa-hide-phone">Förändring</th>
                  <th className="is-r">Utgående balans</th>
                </tr>
              </thead>
              <tbody>
                {block('1', '1 Tillgångar', 'Summa tillgångar')}
                {block('2', '2 Eget kapital, obeskattade reserver, avsättningar och skulder', 'Summa eget kapital och skulder', true)}
              </tbody>
            </table>
          </div>
          <p className={assets + eqLiab === 0 ? 'pa-pos' : 'pa-attn'} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Icon name={assets + eqLiab === 0 ? 'checkCircle' : 'exclamationTriangle'} />
            {assets + eqLiab === 0 ? `Balansen stämmer: tillgångar ${kr(assets)} = eget kapital och skulder. Beräknat resultat stämmer med resultatrapporten.` : `Skiljer ${kr(assets + eqLiab)} från resultatrapporten.`}
          </p>
        </div>
      )}
    </Page>
  )
}

// ---------------------------------------------------------------- Huvudbok

export function LedgerPage() {
  const { books: b } = useStore()
  const [q, setQ] = useQuery()
  const [search, setSearch] = useKeptHere('sök', '')
  const [shown, setShown] = useKeptHere('visa', 80, (v) => Number.isInteger(v) && (v as number) >= 80)
  const y = repYearOf(b)
  // One value at a time, as the app's Huvudbok; filtered, the opening balance is the value's own
  // tagged opening lines (the demo's opening balances carry none).
  const df = useDimFilter()
  const code = df.codes[0]
  const ib = useMemo(() => (code ? {} : openingOf(b, y)), [b, y, code])
  const mv = useMemo(() => (code ? movementDim(b, `${y}-01-01`, `${y}-12-31`, df.dimNo, [code]) : movement(b, `${y}-01-01`, `${y}-12-31`)), [b, y, code, df.dimNo])
  const accounts = [...new Set([...Object.keys(ib), ...Object.keys(mv)])].filter((a) => (Number(a[0]) <= 2 ? (ib[a] ?? 0) !== 0 || (mv[a] ?? 0) !== 0 : (mv[a] ?? 0) !== 0)).sort()
  const open = q.get('konto')
  // Opened on an account (Kontoanalys, a statement's row), the list narrows to it, as the app's
  // huvudbok drill-down; emptying the search shows every account again.
  useEffect(() => {
    if (open && !search) setSearch(open)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const list = accounts.filter((a) => !search || `${a} ${ACCOUNTS[a] ?? ''}`.toLowerCase().includes(search.toLowerCase()))
  const lines = (a: string) => {
    let bal = Number(a[0]) <= 2 ? ib[a] ?? 0 : 0
    const out: { v: string; no: number; date: string; text: string; d: number; c: number; bal: number; tags: string }[] = []
    for (const v of b.vouchers) {
      if (v.y !== y) continue
      v.lines.forEach((l, i) => {
        if (l.a !== a) return
        const t = b.lineDims(v.id, i)
        if (code && t[df.dimNo] !== code) return
        // The line's codes under its text, "UTV · P001", as the app's Huvudbok always shows them.
        const tags = Object.entries(t)
          .filter(([, c]) => !!c)
          .sort(([x], [z]) => Number(x) - Number(z))
          .map(([, c]) => c)
          .join(' · ')
        out.push({ v: v.id, no: v.no, date: v.date, text: v.text, d: l.d, c: l.c, bal: (bal += l.d - l.c), tags })
      })
    }
    return out
  }
  return (
    <Page title="Huvudbok" meta={<span>{y}</span>}>
      <div className="pa-toolbar">
        <Search value={search} onChange={setSearch} placeholder="Sök konto, t.ex. 1930" />
        {df.on && <DimFilterSlot dimNo={df.dimNo} codes={df.codes.slice(0, 1)} onChange={df.set} />}
        <span className="pa-xs pa-muted">{list.length} {list.length === 1 ? 'konto' : 'konton'}</span>
      </div>
      {list.length === 0 && <Empty icon="bookOpen" title="Inga rader i perioden" />}
      <div style={{ display: 'grid', gap: 8 }}>
        {list.map((a) => {
          const isOpen = open === a
          const ibA = Number(a[0]) <= 2 ? ib[a] ?? 0 : 0
          const ubA = ibA + (mv[a] ?? 0)
          const ls = isOpen ? lines(a) : []
          return (
            <section key={a} className="pa-card" style={{ overflow: 'hidden' }}>
              <button type="button" className="pa-li is-link" style={{ width: '100%', margin: 0, padding: '10px 14px', borderBottom: isOpen ? '0.5px solid var(--pa-line)' : 0, textAlign: 'left' }} aria-expanded={isOpen} onClick={() => { setShown(80); setQ('konto', isOpen ? null : a) }}>
                <span className="pa-li-main">
                  <span className="pa-li-title" style={{ display: 'block' }}>
                    {a} {ACCOUNTS[a] ?? ''}
                  </span>
                  <span className="pa-li-sub" style={{ display: 'block' }}>
                    IB {kr(ibA)} · UB {kr(ubA)}
                  </span>
                </span>
                <span className="pa-xs pa-link">{isOpen ? 'Dölj' : 'Visa rader'}</span>
              </button>
              {isOpen && (
                <div style={{ padding: '0 14px 8px', overflowX: 'auto' }}>
                  <table className="pa-table" style={{ minWidth: 560 }}>
                    <thead>
                      <tr>
                        <th>Ver.nr</th>
                        <th>Datum</th>
                        <th>Beskrivning</th>
                        <th className="is-r">Debet</th>
                        <th className="is-r">Kredit</th>
                        <th className="is-r">Saldo</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td />
                        <td className="is-date">{y}-01-01</td>
                        <td className="pa-muted">Ingående balans</td>
                        <td />
                        <td />
                        <td className="is-r">{num(ibA)}</td>
                      </tr>
                      {ls.slice(0, shown).map((l, i) => (
                        <tr key={i}>
                          <td>
                            <Link href={`/bookkeeping/${l.v}`} className="pa-link">V{l.no}</Link>
                          </td>
                          <td className="is-date">{l.date}</td>
                          <td className="is-cut">
                            {l.text}
                            {l.tags && <span className="pa-xs pa-muted pa-mono" style={{ display: 'block' }}>{l.tags}</span>}
                          </td>
                          <td className="is-r">{l.d ? num(l.d) : ''}</td>
                          <td className="is-r">{l.c ? num(l.c) : ''}</td>
                          <td className="is-r pa-muted">{num(l.bal)}</td>
                        </tr>
                      ))}
                      <tr className="is-sum">
                        <td colSpan={3}>Summa / Utgående balans</td>
                        <td className="is-r">{num(ls.reduce((s, l) => s + l.d, 0))}</td>
                        <td className="is-r">{num(ls.reduce((s, l) => s + l.c, 0))}</td>
                        <td className="is-r">{num(ubA)}</td>
                      </tr>
                    </tbody>
                  </table>
                  {ls.length > shown && (
                    <button type="button" className="pa-more" style={{ width: '100%' }} onClick={() => setShown((n) => n + 200)}>
                      Visa fler ({shown} av {ls.length})
                    </button>
                  )}
                </div>
              )}
            </section>
          )
        })}
      </div>
    </Page>
  )
}

// ---------------------------------------------------------------- Nyckeltal

function monthly(b: Books, y: number) {
  return Array.from({ length: 12 }, (_, i) => {
    const m = movement(b, isoOf(y, i + 1, 1), isoOf(y, i + 1, lastDayOf(y, i + 1)))
    let inc = 0
    let cost = 0
    for (const [a, v] of Object.entries(m)) {
      if (a[0] === '3') inc -= v
      else if (Number(a[0]) >= 4) cost += v
    }
    return { m: i, inc, cost, res: inc - cost }
  })
}

/** Income and costs per month: two bars per month, blue and ochre (the app's comparison pair). */
function IncomeChart({ data, y }: { data: ReturnType<typeof monthly>; y: number }) {
  const [hover, setHover] = useState<number | null>(null)
  const W = 720
  const H = 230
  const left = 44
  const bottom = 22
  const top = 10
  const max = Math.max(1, ...data.map((d) => Math.max(d.inc, d.cost)))
  const step = max > 200000 ? 100000 : max > 80000 ? 50000 : 20000
  const ceil = Math.ceil(max / step) * step
  const ys = (v: number) => top + (H - top - bottom) * (1 - v / ceil)
  const band = (W - left) / 12
  const bw = Math.min(14, (band - 10) / 2)
  const bar = (x: number, v: number, color: string, key: string) => {
    if (v <= 0) return null
    const y0 = ys(0)
    const y1 = ys(v)
    const r = Math.min(4, (y0 - y1) / 2, bw / 2)
    return <path key={key} d={`M${x},${y0} V${y1 + r} Q${x},${y1} ${x + r},${y1} H${x + bw - r} Q${x + bw},${y1} ${x + bw},${y1 + r} V${y0} Z`} fill={color} />
  }
  const ticks = Array.from({ length: Math.round(ceil / step) + 1 }, (_, i) => i * step)
  const h = hover === null ? null : data[hover]
  return (
    <div style={{ position: 'relative' }}>
      <div className="pa-legend" style={{ marginBottom: 8 }}>
        <span><i style={{ background: 'var(--pa-chart-1)' }} /> Intäkter</span>
        <span><i style={{ background: 'var(--pa-chart-2)' }} /> Kostnader</span>
      </div>
      <svg className="pa-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Intäkter och kostnader per månad ${y}`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={left} x2={W} y1={ys(t)} y2={ys(t)} stroke="rgb(28 24 18 / 0.08)" strokeWidth="1" />
            <text x={left - 8} y={ys(t) + 4} textAnchor="end">{t === 0 ? '0' : `${t / 1000} tkr`}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const x0 = left + i * band + (band - (bw * 2 + 2)) / 2
          return (
            <g key={i}>
              {hover === i && <rect x={left + i * band + 2} y={top} width={band - 4} height={H - top - bottom} fill="rgb(120 96 56 / 0.06)" rx="4" />}
              {bar(x0, d.inc, 'var(--pa-chart-1)', 'i')}
              {bar(x0 + bw + 2, d.cost, 'var(--pa-chart-2)', 'c')}
              <text x={left + i * band + band / 2} y={H - 6} textAnchor="middle">{MON[i]}</text>
              <rect
                x={left + i * band}
                y={top}
                width={band}
                height={H - top}
                fill="transparent"
                tabIndex={0}
                role="img"
                aria-label={`${MONTHS[i]}: intäkter ${num(d.inc)} kr, kostnader ${num(d.cost)} kr`}
                onPointerEnter={() => setHover(i)}
                onPointerLeave={() => setHover(null)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
              />
            </g>
          )
        })}
      </svg>
      {h && hover !== null && (
        <div className="pa-pop" style={{ position: 'absolute', top: 24, left: `${Math.min(70, Math.max(0, ((left + hover * band + band) / W) * 100))}%`, minWidth: 170, pointerEvents: 'none', padding: '8px 10px' }}>
          <p className="pa-xs pa-muted" style={{ marginBottom: 4 }}>{MONTHS[hover]} {y}</p>
          {(
            [
              ['Intäkter', h.inc, 'var(--pa-chart-1)'],
              ['Kostnader', h.cost, 'var(--pa-chart-2)'],
            ] as const
          ).map(([k, v, c]) => (
            <p key={k} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ width: 10, height: 2, background: c, borderRadius: 1 }} />
              <span className="pa-strong pa-num" style={{ fontWeight: 500 }}>{kr(v)}</span>
              <span className="pa-xs pa-muted">{k}</span>
            </p>
          ))}
          <p className="pa-xs" style={{ marginTop: 4 }}>Resultat <span className="pa-num pa-strong">{kr(h.res)}</span></p>
        </div>
      )}
    </div>
  )
}

export function KpiPage() {
  const { books: b } = useStore()
  const y = repYearOf(b)
  const end = endOf(y)
  const data = useMemo(() => monthly(b, y), [b, y])
  const res = resultOf(b, `${y}-01-01`, end)
  const mv = useMemo(() => movement(b, `${y}-01-01`, end), [b, y, end])
  const revenue = -(mv['3001'] ?? 0)
  const cash = balanceAt(b, '1930', end)
  const days = Math.max(1, daysBetween(`${y}-01-01`, end))
  const dailyOut = Object.entries(mv).reduce((s, [a, v]) => (Number(a[0]) >= 4 && a !== '7832' ? s + v : s), 0) / days
  const open = b.invoices.filter((i) => i.state === 'sent')
  const overdue = open.filter((i) => invStatus(i) === 'overdue').reduce((s, i) => s + i.total, 0)
  const ap = b.sinvoices.filter((s) => s.v && !s.paid).reduce((s, x) => s + x.total, 0)
  const ib = openingOf(b, y)
  const ub = (a: string) => (ib[a] ?? 0) + (mv[a] ?? 0)
  const assets = Object.keys({ ...ib, ...mv }).filter((a) => a[0] === '1').reduce((s, a) => s + ub(a), 0)
  const equity = -['2081', '2091', '2099'].reduce((s, a) => s + ub(a), 0) + res
  const costs = Object.entries(mv).filter(([a]) => Number(a[0]) >= 4).map(([a, v]) => ({ a, v })).sort((x, z) => z.v - x.v)
  const costSum = costs.reduce((s, c) => s + c.v, 0)
  const sinvOpen = b.sinvoices.filter((s) => ['topay', 'overdue', 'attest'].includes(sinvStatus(s))).length
  const help = 'Nyckeltalen räknas ur bokföringen för det valda räkenskapsåret. Panelerna styr du själv via Anpassa; kostnadsslag och leverantörer summerar periodens utgifter. Skriv ut ger en utskrift eller PDF med företag, period och datum överst.'
  if (revenue === 0 && costSum === 0)
    return (
      <Page title="Nyckeltal" help={help}>
        <Empty icon="arrowTrendingUp" title="Nyckeltalen räknas fram av bokföringen" text="När de första intäkterna och kostnaderna är bokförda syns resultat, kassa och marginal här." />
      </Page>
    )
  return (
    <Page title="Nyckeltal" help={help} meta={<span>{y === OPEN_YEAR ? `${y}, till och med ${TODAY}` : y}</span>}>
      <div className="pa-stack">
        <div className="pa-grid is-3">
          <Stat label="Årets beräknade resultat" value={kr(res)} sub={`netto · rörelsemarginal ${revenue ? pct((res / revenue) * 100) : '0 %'}`} href="/reports/resultatrapport" />
          <Stat label="Kassa" value={kr(cash)} sub={`Täcker cirka ${Math.round(cash / Math.max(1, dailyOut))} dagars utgifter`} href="/accounts" />
          <Stat label="Kundfordringar" value={kr(open.reduce((s, i) => s + i.total, 0))} sub={overdue ? `varav förfallet: ${kr(overdue)}` : 'inget förfallet'} href="/invoices?f=unpaid" />
          <Stat label="Leverantörsskulder" value={kr(ap)} sub={`${sinvOpen} obetalda fakturor`} href="/supplier-invoices" />
          <Stat label="Omsättning" value={kr(revenue)} sub={`${y === OPEN_YEAR ? 'hittills i år' : 'helår'}`} />
          <Stat label="Soliditet" value={assets ? pct((equity / assets) * 100) : '0 %'} sub="eget kapital av tillgångarna" href="/reports/balansrapport" />
        </div>
        <Section title="Intäkter och kostnader per månad">
          <IncomeChart data={data} y={y} />
        </Section>
        <Section title="Intäkter, kostnader och resultat per månad">
          <div className="pa-tablewrap">
            <table className="pa-table">
              <thead>
                <tr>
                  <th>Månad</th>
                  <th className="is-r">Intäkter</th>
                  <th className="is-r">Kostnader</th>
                  <th className="is-r">Resultat</th>
                </tr>
              </thead>
              <tbody>
                {data
                  .filter((d) => isoOf(y, d.m + 1, 1) <= TODAY)
                  .map((d) => (
                    <tr key={d.m}>
                      <td className="is-strong">{MONTHS[d.m].charAt(0).toUpperCase() + MONTHS[d.m].slice(1)}</td>
                      <td className="is-r">{num(d.inc)}</td>
                      <td className="is-r">{num(-d.cost)}</td>
                      <td className={cx('is-r', d.res < 0 && 'pa-neg')}>{num(d.res)}</td>
                    </tr>
                  ))}
                <tr className="is-sum">
                  <td>Summa</td>
                  <td className="is-r">{num(data.reduce((s, d) => s + d.inc, 0))}</td>
                  <td className="is-r">{num(-data.reduce((s, d) => s + d.cost, 0))}</td>
                  <td className="is-r">{num(data.reduce((s, d) => s + d.res, 0))}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Section>
        <Section title="Största kostnaderna">
          <div style={{ display: 'grid', gap: 10 }}>
            {costs.slice(0, 6).map((c) => (
              <div key={c.a} style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 90px', gap: 6, alignItems: 'center' }}>
                <div style={{ minWidth: 0 }}>
                  <p style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {c.a} {ACCOUNTS[c.a]}
                  </p>
                  <div className="pa-bar-graph" style={{ marginTop: 4 }}>
                    <div style={{ width: `${(c.v / costs[0].v) * 100}%` }} />
                  </div>
                </div>
                <p className="pa-num" style={{ textAlign: 'right' }}>
                  {num(c.v)}
                  <span className="pa-xs pa-muted" style={{ display: 'block' }}>{pct((c.v / costSum) * 100)}</span>
                </p>
              </div>
            ))}
          </div>
        </Section>
      </div>
    </Page>
  )
}

// ---------------------------------------------------------------- Budget

/** Months as the app's grid heads them (Intl sv-SE short month names). */
const BUD_MON = ['jan.', 'feb.', 'mars', 'apr.', 'maj', 'juni', 'juli', 'aug.', 'sep.', 'okt.', 'nov.', 'dec.']
/** The class bands, as the app's RESULT_CLASS_LABELS. */
const RESULT_CLASS: Record<string, string> = {
  '3': '3 Rörelsens inkomster/intäkter',
  '4': '4 Material- och varukostnader',
  '5': '5 Övriga externa kostnader',
  '6': '6 Övriga externa kostnader',
  '7': '7 Personalkostnader',
  '8': '8 Finansiella poster och bokslutsdispositioner',
}
type BudDraft = { key: string; edits: Record<string, number>; added: string[] }

/**
 * Budget, as the app's BudgetPage: the year's budget as an account by month grid typed into directly,
 * the year's named budgets, a dimension view, and what fills it (Fördela årsbelopp, Kopiera förra årets
 * utfall, Importera). Amounts show as in the resultatrapport: income positive, costs negative.
 */
export function BudgetPage() {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [q, setQ] = useQuery()
  const year = b.year ?? OPEN_YEAR
  const list = b.budgets.filter((x) => x.year === year)
  const budget = list.find((x) => x.id === q.get('budget')) ?? list.find((x) => x.def) ?? list[0] ?? null
  const dimsOn = b.settings['bk-dimensions'] !== false
  const tagged = budget ? Object.entries(budget.lines).some(([k, v]) => k !== 'u' && Object.keys(v).length > 0) : false
  // The view: 'u' (no dimension), 'sum', 'dim:<no>' while a value is picked, or '<no>:<code>'.
  const view = q.get('vy') ?? (tagged ? 'sum' : 'u')
  const picking = view.startsWith('dim:')
  const editable = !!budget && view !== 'sum' && !picking
  // Typed but not saved: kept with the page (a reload keeps it), for this budget and view only.
  const draftKey = `${budget?.id ?? ''}|${view}`
  const [draft0, setDraft] = useKeptHere<BudDraft>('utkast', { key: '', edits: {}, added: [] })
  const draft = draft0.key === draftKey ? draft0 : { key: draftKey, edits: {}, added: [] }
  const [newAcc, setNewAcc] = useState('')
  const stored: Record<string, number[]> = useMemo(() => {
    if (!budget) return {}
    if (view !== 'sum') return budget.lines[view] ?? {}
    const out: Record<string, number[]> = {}
    for (const v of Object.values(budget.lines)) for (const [acc, ms] of Object.entries(v)) out[acc] = (out[acc] ?? Array(12).fill(0)).map((n, i) => n + (ms[i] ?? 0))
    return out
  }, [budget, view])
  const accs = [...new Set([...Object.keys(stored), ...draft.added])].sort()
  const cell = (acc: string, i: number) => draft.edits[`${acc}|${i}`] ?? stored[acc]?.[i] ?? 0
  const changes = Object.entries(draft.edits)
    .map(([k, amount]) => {
      const [acc, i] = k.split('|')
      return { acc, i: Number(i), amount }
    })
    .filter((c) => c.amount !== (stored[c.acc]?.[c.i] ?? 0))
  const dirty = changes.length > 0 || draft.added.length > 0
  const reset = () => setDraft({ key: draftKey, edits: {}, added: [] })
  const save = () => {
    if (!budget) return
    if (changes.length) {
      act.saveBudgetCells(budget.id, view, changes)
      toast(changes.length === 1 ? '1 cell sparad' : `${changes.length} celler sparade`)
    }
    reset()
  }
  const groups = ['3', '4', '5', '6', '7', '8']
    .map((c) => ({ c, accs: accs.filter((a) => a[0] === c) }))
    .filter((g) => g.accs.length > 0)
  const rowSum = (acc: string) => Array.from({ length: 12 }, (_, i) => cell(acc, i)).reduce((x, n) => x + n, 0)
  const colSum = (as: string[], i: number) => as.reduce((x, a) => x + cell(a, i), 0)
  const result = Array.from({ length: 12 }, (_, i) => colSum(accs, i))
  const [dialog, setDialog] = useState<null | 'new' | 'spread' | 'copy' | 'import' | 'delete'>(null)
  const resultAccounts = Object.keys(ACCOUNTS).filter((a) => /^[3-8]\d{3}$/.test(a))
  const values = picking || /^\d+:/.test(view) ? b.dimVals.filter((v) => v.active && String(v.dim) === (picking ? view.slice(4) : view.split(':')[0])) : []
  const viewSelect = view === 'u' || view === 'sum' ? view : `dim:${picking ? view.slice(4) : view.split(':')[0]}`
  return (
    <Page
      title="Budget"
      help={
        <>
          <p>Budgeten per konto och månad för räkenskapsåret. Skriv direkt i cellerna och spara; en tom cell eller 0 tar bort beloppet.</p>
          <p>Beloppen visas som i resultatrapporten: intäkter positiva, kostnader negativa. Budgeterat resultat längst ned är summan.</p>
          <p>Med dimensioner kan budgeten läggas per projekt eller kostnadsställe. Summerat visar alla tillsammans och går inte att redigera; välj ett värde för att ändra dess budget.</p>
        </>
      }
      actions={<Btn kind="primary" size="tb" icon="plus" onClick={() => setDialog('new')}>Ny budget</Btn>}
    >
      {!budget ? (
        <Empty icon={null} title="Ingen budget för året" text="Skapa en budget och fyll den genom att skriva in belopp, kopiera förra årets utfall eller importera en fil.">
          <Btn kind="primary" onClick={() => setDialog('new')}>Ny budget</Btn>
        </Empty>
      ) : (
        <div className="pa-budpage">
          <div className="pa-budbar">
            <select className="pa-select pa-budpick" aria-label="Budget" value={budget.id} disabled={dirty} onChange={(e) => { setQ('budget', e.target.value); setQ('vy', null) }}>
              {list.map((x) => (
                <option key={x.id} value={x.id}>{x.name}{x.def ? ' · standard' : ''}</option>
              ))}
            </select>
            {dimsOn && (
              <select className="pa-select pa-budview" aria-label="Visa" value={viewSelect} disabled={dirty} onChange={(e) => setQ('vy', e.target.value)}>
                <option value="u">Utan dimension</option>
                <option value="sum">Summerat</option>
                {b.dims.filter((d) => d.active).map((d) => (
                  <option key={d.no} value={`dim:${d.no}`}>Per {d.name}</option>
                ))}
              </select>
            )}
            {dimsOn && viewSelect.startsWith('dim:') && (
              <select className="pa-select pa-budview" aria-label="Värde" value={picking ? '' : view.split(':')[1]} disabled={dirty} onChange={(e) => e.target.value && setQ('vy', `${viewSelect.slice(4)}:${e.target.value}`)}>
                <option value="">Välj värde</option>
                {values.map((v) => (
                  <option key={v.id} value={v.code}>{v.code} {v.name}</option>
                ))}
              </select>
            )}
            <span className="pa-budbar-end">
              {dirty && <Btn kind="ghost" onClick={reset}>Ångra ändringar</Btn>}
              <Btn kind="primary" disabled={!dirty} onClick={save}>Spara</Btn>
              <Btn disabled={dirty || !editable} onClick={() => setDialog('import')}>Importera</Btn>
              <Menu
                label="Fler åtgärder"
                className="pa-btn is-outline is-icon"
                align="end"
                trigger={<Icon name="ellipsisHorizontal" />}
                items={[
                  { label: 'Fördela årsbelopp', disabled: !editable || dirty, onSelect: () => setDialog('spread') },
                  { label: 'Kopiera förra årets utfall', disabled: !editable || dirty, onSelect: () => setDialog('copy') },
                  { label: 'Gör till standard', disabled: budget.def, onSelect: () => { act.setBudgetDefault(budget.id); toast('Budgeten är nu årets standard') } },
                  { label: 'Ta bort budget', danger: true, onSelect: () => setDialog('delete') },
                ]}
              />
            </span>
          </div>
          {view === 'sum' && tagged && <AttnLine>Summerat går inte att redigera: välj ett dimensionsvärde för att ändra dess budget.</AttnLine>}
          {picking ? (
            <p className="pa-muted pa-budnote">Välj ett värde för att se dess budget.</p>
          ) : accs.length === 0 ? (
            <p className="pa-muted pa-budnote">Inga belopp ännu. Lägg till ett konto nedan, fördela ett årsbelopp eller importera en fil.</p>
          ) : (
            <div className="pa-budgrid" tabIndex={0} role="region" aria-label="Budget per konto och månad">
              <table>
                <thead>
                  <tr>
                    <th className="pa-budacc">Konto</th>
                    {BUD_MON.map((m, i) => (
                      <th key={m} className="is-r" title={`${year}-${String(i + 1).padStart(2, '0')}`}>{m}</th>
                    ))}
                    <th className="is-r">Totalt</th>
                  </tr>
                </thead>
                <tbody>
                  {groups.map((g) => (
                    <Fragment key={g.c}>
                      <tr className="pa-budband">
                        <td colSpan={14}>{RESULT_CLASS[g.c]}</td>
                      </tr>
                      {g.accs.map((acc) => (
                        <tr key={acc} className="pa-budrow">
                          <td className="pa-budacc">
                            <span className="pa-mono pa-muted">{acc}</span> <span className="pa-budname">{ACCOUNTS[acc] ?? ''}</span>
                          </td>
                          {Array.from({ length: 12 }, (_, i) => (
                            <td key={i} className={cx('is-r', editable && 'is-cell')}>
                              {editable ? (
                                <BudgetCell
                                  value={cell(acc, i)}
                                  label={`${acc} ${year}-${String(i + 1).padStart(2, '0')}`}
                                  onCommit={(n) => setDraft({ ...draft, edits: { ...draft.edits, [`${acc}|${i}`]: n } })}
                                />
                              ) : cell(acc, i) !== 0 ? (
                                num(cell(acc, i))
                              ) : (
                                ''
                              )}
                            </td>
                          ))}
                          <td className="is-r pa-strong">{num(rowSum(acc))}</td>
                        </tr>
                      ))}
                      <tr className="pa-budsum">
                        <td className="pa-budacc pa-muted">Summa</td>
                        {Array.from({ length: 12 }, (_, i) => (
                          <td key={i} className="is-r">{num(colSum(g.accs, i))}</td>
                        ))}
                        <td className="is-r">{num(g.accs.reduce((x, a) => x + rowSum(a), 0))}</td>
                      </tr>
                    </Fragment>
                  ))}
                  <tr className="pa-budresult">
                    <td className="pa-budacc">Budgeterat resultat</td>
                    {result.map((n, i) => (
                      <td key={i} className={cx('is-r', n >= 0 ? 'is-pos' : 'is-neg')}>{num(n)}</td>
                    ))}
                    <td className={cx('is-r', result.reduce((x, n) => x + n, 0) >= 0 ? 'is-pos' : 'is-neg')}>{num(result.reduce((x, n) => x + n, 0))}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
          {editable && (
            <div className="pa-budadd">
              <input
                className="pa-input"
                list="pa-budaccs"
                value={newAcc}
                placeholder="Lägg till konto…"
                aria-label="Lägg till konto"
                onChange={(e) => setNewAcc(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter') return
                  const acc = newAcc.trim().slice(0, 4)
                  if (resultAccounts.includes(acc) && !accs.includes(acc)) setDraft({ ...draft, added: [...draft.added, acc] })
                  setNewAcc('')
                }}
              />
              <datalist id="pa-budaccs">
                {resultAccounts.filter((a) => !accs.includes(a)).map((a) => (
                  <option key={a} value={a}>{ACCOUNTS[a]}</option>
                ))}
              </datalist>
            </div>
          )}
        </div>
      )}
      {dialog === 'new' && (
        <BudgetNewDialog
          year={year}
          onClose={() => setDialog(null)}
          onMade={(id) => {
            setQ('budget', id)
            setQ('vy', null)
          }}
        />
      )}
      {budget && dialog === 'spread' && <BudgetSpreadDialog id={budget.id} view={view} accounts={resultAccounts} onClose={() => { setDialog(null); reset() }} />}
      {budget && dialog === 'copy' && <BudgetCopyDialog id={budget.id} year={year} view={view} onClose={() => { setDialog(null); reset() }} />}
      {budget && dialog === 'import' && <BudgetImportDialog id={budget.id} name={budget.name} year={year} view={view} onClose={() => { setDialog(null); reset() }} />}
      {budget && (
        <Dialog
          open={dialog === 'delete'}
          narrow
          onClose={() => setDialog(null)}
          title={`Ta bort ${budget.name}?`}
          foot={
            <>
              <Btn kind="ghost" onClick={() => setDialog(null)}>Avbryt</Btn>
              <Btn
                kind="danger"
                onClick={() => {
                  setDialog(null)
                  act.deleteBudget(budget.id)
                  reset()
                  setQ('budget', null)
                  setQ('vy', null)
                }}
              >
                Ta bort
              </Btn>
            </>
          }
        >
          <p>Budgeten och alla dess belopp tas bort. En budget är planering, inte bokföring, och kan inte återställas.</p>
        </Dialog>
      )}
    </Page>
  )
}

/** One cell of the grid, as the app's BudgetCell: whole kronor at rest, the amount as typed while in it;
 *  a value that is not one amount goes back on leaving; Escape leaves it as it was. */
function BudgetCell({ value, label, onCommit }: { value: number; label: string; onCommit: (n: number) => void }) {
  const [text, setText] = useState<string | null>(null)
  const [cancel, setCancel] = useState(false)
  const commit = () => {
    if (cancel || text === null) {
      setCancel(false)
      setText(null)
      return
    }
    const t = text.replace(/\s/g, '').replace(',', '.').replace(/[−–]/g, '-')
    const n = t === '' ? 0 : Number(t)
    if (Number.isFinite(n) && Math.round(n) !== value) onCommit(Math.round(n))
    setText(null)
  }
  return (
    <input
      className="pa-budcell"
      aria-label={label}
      inputMode="decimal"
      value={text ?? (value !== 0 ? num(value) : '')}
      onFocus={() => setText(value !== 0 ? String(value) : '')}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
        if (e.key === 'Escape') {
          setCancel(true)
          e.currentTarget.blur()
        }
      }}
    />
  )
}

/** Ny budget, as the app's NewBudgetDialog. */
function BudgetNewDialog({ year, onClose, onMade }: { year: number; onClose: () => void; onMade: (id: string) => void }) {
  const { act } = useStore()
  const [name, setName] = useState('')
  const make = () => {
    if (!name.trim()) return
    onMade(act.createBudget(year, name.trim()))
    onClose()
  }
  return (
    <Dialog
      open
      narrow
      onClose={onClose}
      title="Ny budget"
      enter={make}
      foot={
        <>
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn kind="primary" disabled={!name.trim()} onClick={make}>Skapa</Btn>
        </>
      }
    >
      <div className="pa-dlgparas">
        <p className="pa-muted">En namngiven budget för det valda räkenskapsåret. Årets första budget blir standard, den som rapporterna föreslår.</p>
        <Field label="Namn">
          <input className="pa-input" value={name} placeholder={`Budget ${year + 1}`} onChange={(e) => setName(e.target.value)} autoFocus />
        </Field>
      </div>
    </Dialog>
  )
}

/** Fördela ett årsbelopp, as the app's SpreadDialog. */
function BudgetSpreadDialog({ id, view, accounts, onClose }: { id: string; view: string; accounts: string[]; onClose: () => void }) {
  const { act } = useStore()
  const toast = useToast()
  const [acc, setAcc] = useState('')
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState<'even' | 'last_year'>('even')
  const n = Number(amount.replace(/\s/g, '').replace(',', '.').replace(/[−–]/g, '-'))
  const ok = accounts.includes(acc) && Number.isFinite(n) && amount.trim() !== '' && n !== 0
  return (
    <Dialog
      open
      narrow
      onClose={onClose}
      title="Fördela ett årsbelopp"
      foot={
        <>
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn
            kind="primary"
            disabled={!ok}
            onClick={() => {
              const fell = act.spreadBudget(id, view, acc, Math.round(n), method)
              toast('Årsbeloppet är fördelat', fell ? 'Förra året hade inget utfall på kontot, så beloppet fördelades lika.' : undefined)
              onClose()
            }}
          >
            Fördela
          </Btn>
        </>
      }
    >
      <div className="pa-dlgparas">
        <p className="pa-muted">Beloppet läggs ut på årets månader och ersätter kontots månader i den här vyn.</p>
        <Field label="Konto">
          <select className="pa-select" value={acc} onChange={(e) => setAcc(e.target.value)}>
            <option value="">Välj konto</option>
            {accounts.map((a) => (
              <option key={a} value={a}>{a} {ACCOUNTS[a]}</option>
            ))}
          </select>
        </Field>
        <Field label="Belopp för året" hint="Som i resultatrapporten: intäkter positiva, kostnader negativa.">
          <input className="pa-input is-num" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field label="Fördelning">
          <select className="pa-select" value={method} onChange={(e) => setMethod(e.target.value as 'even' | 'last_year')}>
            <option value="even">Lika varje månad</option>
            <option value="last_year">Som förra årets månader</option>
          </select>
        </Field>
      </div>
    </Dialog>
  )
}

/** Kopiera förra årets utfall, as the app's CopyActualsDialog. */
function BudgetCopyDialog({ id, year, view, onClose }: { id: string; year: number; view: string; onClose: () => void }) {
  const { books: b, act } = useStore()
  const toast = useToast()
  const [percent, setPercent] = useState('0')
  const accs = Object.entries(actualsOf(b, year - 1)).filter(([, ms]) => ms.some((x) => x !== 0)).length
  const p = Number(percent.replace(',', '.').replace(/[−–]/g, '-'))
  const ok = percent.trim() !== '' && Number.isFinite(p) && p >= -100 && p <= 1000 && accs > 0
  return (
    <Dialog
      open
      narrow
      onClose={onClose}
      title="Kopiera förra årets utfall"
      foot={
        <>
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn
            kind="primary"
            disabled={!ok}
            onClick={() => {
              act.copyBudgetActuals(id, view, p)
              toast('Förra årets utfall är kopierat')
              onClose()
            }}
          >
            Kopiera
          </Btn>
        </>
      }
    >
      <div className="pa-dlgparas">
        <p className="pa-muted">
          {accs > 0 ? `${accs === 1 ? 'Utfallet för 1 konto' : `Utfallet för ${accs} konton`} läggs in månad för månad och ersätter de kontonas belopp i den här vyn.` : 'Förra året har inget bokfört utfall att kopiera.'}
        </p>
        <Field label="Ändring i procent">
          <input className="pa-input is-num" inputMode="decimal" value={percent} onChange={(e) => setPercent(e.target.value)} />
        </Field>
      </div>
    </Dialog>
  )
}

/** Importera budget, as the app's BudgetImportDialog: a SIE file's #PBUDGET lines, or a spreadsheet saved as
 *  CSV (konto, månad, belopp; or konto and a column per month), read and shown before anything is saved. */
function BudgetImportDialog({ id, name, year, view, onClose }: { id: string; name: string; year: number; view: string; onClose: () => void }) {
  const { act } = useStore()
  const toast = useToast()
  const [read, setRead] = useState<null | { cells: { acc: string; i: number; amount: number }[]; format: string; skipped: string[]; other: number; error?: string }>(null)
  const [sign, setSign] = useState<'revenue' | 'debit'>('revenue')
  const [replace, setReplace] = useState(true)
  const pick = (f: File) =>
    void f.text().then((text) => {
      const cells: { acc: string; i: number; amount: number }[] = []
      const skipped = new Set<string>()
      let other = 0
      const take = (acc: string, i: number, amount: number) => {
        if (!/^[3-8]\d{3}$/.test(acc)) {
          skipped.add(acc)
          return
        }
        if (i >= 0 && i < 12 && Number.isFinite(amount)) cells.push({ acc, i, amount })
      }
      if (/^#FLAGGA|#PBUDGET/m.test(text)) {
        setSign('debit')
        for (const m of text.matchAll(/^#PBUDGET\s+(-?\d+)\s+(\d{6})\s+(\d{4})\s+\{[^}]*\}\s+(-?[\d.]+)/gm)) {
          if (m[1] !== '0' || Number(m[2].slice(0, 4)) !== year) {
            other += 1
            continue
          }
          take(m[3], Number(m[2].slice(4, 6)) - 1, Number(m[4]))
        }
        setRead({ cells, format: 'SIE-filen', skipped: [...skipped], other })
        return
      }
      if (/^PK\u0003\u0004/.test(text)) {
        setRead({ cells: [], format: '', skipped: [], other: 0, error: 'Spara kalkylarket som CSV och välj den filen.' })
        return
      }
      const rows = text.split(/\r?\n/).map((l) => l.split(/[;\t]/).map((c) => c.trim().replace(/^"|"$/g, ''))).filter((r) => r.some(Boolean))
      const amountOf = (c: string) => Number(c.replace(/\s/g, '').replace(',', '.').replace(/[−–]/g, '-'))
      const wide = rows.some((r) => r.length >= 13)
      for (const r of rows) {
        const acc = (r[0] ?? '').slice(0, 4)
        if (!/^\d{4}$/.test(acc)) continue
        if (wide) r.slice(1, 13).forEach((c, i) => c !== '' && take(acc, i, amountOf(c)))
        else {
          const mm = /(\d{4})-?(\d{2})/.exec(r[1] ?? '')
          if (!mm) continue
          if (Number(mm[1]) !== year) {
            other += 1
            continue
          }
          take(acc, Number(mm[2]) - 1, amountOf(r[2] ?? ''))
        }
      }
      setRead({ cells, format: wide ? 'kalkylarket (en kolumn per månad)' : 'kalkylarket (en rad per belopp)', skipped: [...skipped], other })
    })
  const signed = (read?.cells ?? []).map((c) => ({ ...c, amount: sign === 'debit' ? -c.amount : c.amount }))
  const accounts = new Set(signed.map((c) => c.acc)).size
  return (
    <Dialog
      open
      onClose={onClose}
      title="Importera budget"
      foot={
        <>
          <Btn kind="ghost" onClick={onClose}>Avbryt</Btn>
          <Btn
            kind="primary"
            disabled={!signed.length}
            onClick={() => {
              act.importBudget(id, view, signed, replace)
              toast('Budgeten är importerad', `${signed.length} belopp på ${accounts === 1 ? '1 konto' : `${accounts} konton`}.`)
              onClose()
            }}
          >
            Importera
          </Btn>
        </>
      }
    >
      <div className="pa-dlgparas">
        <p className="pa-muted">Läs in en budget i {name} från en SIE-fil (budgetraderna, #PBUDGET) eller ett kalkylark. Du ser vad som läses in innan något sparas.</p>
        <div>
          <label className="pa-btn is-outline" style={{ cursor: 'pointer' }}>
            <Icon name="arrowUpTray" /> Välj fil
            <input type="file" accept=".se,.si,.sie,.csv,.txt,.xlsx" hidden onChange={(e) => e.target.files?.[0] && pick(e.target.files[0])} />
          </label>
          <p className="pa-xs pa-muted" style={{ marginTop: 6 }}>SIE, Excel eller CSV. Kalkylark: kolumnerna konto, månad och belopp (och gärna dim och kod), eller konto och en kolumn per månad.</p>
        </div>
        {read?.error && <p className="pa-bad">{read.error}</p>}
        {read && !read.error && (
          <>
            <p>
              {signed.length} belopp på {accounts === 1 ? '1 konto' : `${accounts} konton`} läses in från {read.format}.
            </p>
            <Field label="Tecken i filen">
              <select className="pa-select" value={sign} onChange={(e) => setSign(e.target.value as 'revenue' | 'debit')}>
                <option value="revenue">Intäkter positiva</option>
                <option value="debit">Debet positivt (SIE)</option>
              </select>
            </Field>
            {read.skipped.length > 0 && <p className="pa-xs pa-muted">Hoppas över, balanskonton (budgeten gäller resultatkonton): {read.skipped.join(', ')}</p>}
            {read.other > 0 && <p className="pa-xs pa-muted">{read.other === 1 ? '1 rad för ett annat räkenskapsår hoppas över.' : `${read.other} rader för andra räkenskapsår hoppas över.`}</p>}
            <label className="pa-switchline">
              <input type="checkbox" className="pa-check" checked={replace} onChange={(e) => setReplace(e.target.checked)} />
              Ersätt budgetens belopp med filens
            </label>
          </>
        )}
      </div>
    </Dialog>
  )
}

// ---------------------------------------------------------------- Fler rapporter

/**
 * The app's report catalog (lib/reports/catalog.ts): every report in its section, with the app's
 * names and one-line texts. forms: the legal forms a report is for (marked after its name, hidden
 * for other forms); calendar: the VAT family, picked per calendar period (Kalender); picksAccount:
 * the row turns into an account search that opens the Huvudbok on that account.
 */
type Rep = { slug: string; title: string; text: string; href: string; forms?: ('AB' | 'EF')[]; mark?: string; calendar?: boolean; employees?: boolean; dims?: boolean; picksAccount?: boolean; terms?: string; route?: boolean }
const CATALOG: { label: string; items: Rep[] }[] = [
  {
    label: 'Löpande',
    items: [
      { slug: 'resultatrapport', title: 'Resultatrapport', text: 'Intäkter minus kostnader för perioden', href: '/reports/resultatrapport' },
      { slug: 'dimension-pnl', title: 'Resultat per dimension', text: 'Resultatrapport per dimension: en kolumn per värde, t.ex. per projekt eller kostnadsställe', href: '/reports/resultat-per-dimension', dims: true },
      { slug: 'dimension-cross', title: 'Resultat per två dimensioner', text: 'Resultatet med en dimension som rader och en annan som kolumner, t.ex. region per kanal', href: '/reports/resultat-per-tva-dimensioner', dims: true, terms: 'korstabell pivot matris region kanal projekt kostnadsställe' },
      { slug: 'balansrapport', title: 'Balansrapport', text: 'Tillgångar, skulder och eget kapital per konto', href: '/reports/balansrapport' },
      { slug: 'trial-balance', title: 'Saldobalans', text: 'Alla konton med ingående och utgående saldo', href: '/reports/saldobalans' },
      { slug: 'kpi', title: 'Nyckeltal', text: 'Marginal, likviditet och andra nyckeltal', href: '/kpi', route: true },
      { slug: 'likviditetsprognos', title: 'Likviditetsprognos', text: 'Banksaldot vecka för vecka de kommande 13 veckorna', href: '/reports/likviditetsprognos', route: true },
    ],
  },
  {
    label: 'Bokslut',
    items: [
      { slug: 'year-end-closing', title: 'Årsbokslut', text: 'Stäng räkenskapsåret: dispositioner, periodiseringar och bokslutstransaktioner', href: '/bookkeeping/year-end', route: true },
      { slug: 'income-statement', title: 'Resultaträkning', text: 'Resultat per kontogrupp, före bokslutstransaktioner', href: '/reports/income-statement' },
      { slug: 'balance-sheet', title: 'Balansräkning', text: 'Ekonomisk ställning vid periodens slut', href: '/reports/balance-sheet' },
      { slug: 'kassaflodesanalys', title: 'Kassaflödesanalys', text: 'Likviditetens förändring under året', href: '/reports/kassaflodesanalys', route: true },
      { slug: 'arsredovisning', title: 'Årsredovisning', text: 'Förvaltningsberättelse, noter och underskrifter', href: '/bookkeeping/year-end/arsredovisning', forms: ['AB'], mark: 'AB / Ek. för.', route: true },
    ],
  },
  {
    label: 'Skatt & moms',
    items: [
      { slug: 'vat-declaration', title: 'Momsdeklaration', text: 'Underlag till momsdeklarationen (rutor)', href: '/reports/vat-declaration', calendar: true },
      { slug: 'periodisk-sammanstallning', title: 'Periodisk sammanställning', text: 'EU-försäljning av varor och tjänster', href: '/reports/periodisk-sammanstallning', calendar: true },
      { slug: 'oss-underlag', title: 'OSS-underlag', text: 'EU-försäljning till konsumenter per land och momssats, i euro', href: '/reports/oss-underlag', calendar: true },
      { slug: 'ink2-declaration', title: 'INK2', text: 'Inkomstdeklaration 2 för aktiebolag', href: '/reports/ink2-declaration', forms: ['AB'], mark: 'AB / Ek. för.' },
    ],
  },
  {
    label: 'Huvudböcker',
    items: [
      { slug: 'huvudbok', title: 'Huvudbok', text: 'Saldo och alla transaktioner per konto', href: '/reports/huvudbok', terms: 'verifikat per konto kontoutdrag' },
      { slug: 'kontoanalys', title: 'Kontoanalys', text: 'Verifikat och saldo på ett konto du väljer', href: '/reports/huvudbok', picksAccount: true, terms: 'konto analys kontoutdrag' },
      { slug: 'grundbok', title: 'Grundbok', text: 'Verifikationer i registreringsordning', href: '/bookkeeping', terms: 'verifikationslista dagbok' },
      { slug: 'kundreskontra', title: 'Kundreskontra', text: 'Utestående kundfordringar med åldersfördelning', href: '/reports/kundreskontra' },
      { slug: 'supplier-ledger', title: 'Leverantörsreskontra', text: 'Utestående leverantörsskulder med åldersfördelning', href: '/reports/leverantorsreskontra' },
    ],
  },
  {
    label: 'Avstämning',
    items: [{ slug: 'bank-reconciliation', title: 'Bankavstämning', text: 'Stäm av banktransaktioner mot bokföringen', href: '/reconciliation', route: true }],
  },
  {
    label: 'Lön',
    items: [
      { slug: 'semesterskuld', title: 'Semesterskuld', text: 'Semesterlöneskuld per anställd på konto 2920 och 2940, med det bokförda saldot bredvid (BFNAR 2016:10)', href: '/reports/semesterskuld', employees: true },
      { slug: 'lonejournal', title: 'Lönejournal', text: 'Bokförda löner per anställd och månad: bruttolön, skatt, nettolön, arbetsgivaravgifter och semesterlöneskuld', href: '/reports/lonejournal', calendar: true },
    ],
  },
  {
    label: 'Export & arkiv',
    items: [
      { slug: 'sie-export', title: 'SIE-export', text: 'Exportera bokföringen som SIE-fil', href: '/export#sie-export', route: true },
      { slug: 'behandlingshistorik', title: 'Behandlingshistorik', text: 'Vem gjorde vad och när: bokförda verifikationer, rättelser och ändringar i systemet (BFL 5 kap. 11 §)', href: '/?vy=gjort' },
      { slug: 'bokslutsbilagor', title: 'Bokslutsbilagor', text: 'Pärmen per räkenskapsår: varje balanskonto per balansdagen med bokfört saldo, underlag, signering och bifogade filer', href: '/reports/bokslutsbilagor' },
      { slug: 'systemdokumentation', title: 'Systemdokumentation', text: 'Hur bokföringen är organiserad, framtagen ur företagets inställningar: kontoplan, delsystem, verifikationsserier, behandlingsregler, behörigheter och integrationer (BFL 5 kap. 11 §)', href: '/reports/systemdokumentation' },
    ],
  },
]

/** Senast öppnad, as the app's useRecentReports: when each report was opened from the list, per company. */
const openedKey = (company: string) => `bf-reports-opened:${company}`
function readOpened(company: string): Record<string, number> {
  try {
    const v = JSON.parse(localStorage.getItem(openedKey(company)) ?? '{}')
    return v && typeof v === 'object' ? v : {}
  } catch {
    return {}
  }
}
function markOpened(company: string, slug: string) {
  try {
    localStorage.setItem(openedKey(company), JSON.stringify({ ...readOpened(company), [slug]: Date.now() }))
  } catch {
    // A browser that keeps nothing still opens the report.
  }
}
const openedLabel = (at?: number) => {
  if (!at) return ''
  const days = Math.floor((Date.now() - at) / 86_400_000)
  if (days === 0) return 'idag'
  if (days === 1) return 'igår'
  const d = new Date(at)
  return isoOf(d.getFullYear(), d.getMonth() + 1, d.getDate())
}

export function MoreReportsPage() {
  const { books: b } = useStore()
  const [, navigate] = useLocation()
  const [search, setSearch] = useKeptHere('sök', '')
  const [picking, setPicking] = useState<string | null>(null)
  const [opened] = useState(() => readOpened(b.id))
  const phone = useIsPhone()
  const dimsOn = b.settings['bk-dimensions'] !== false
  const hasEmployees = b.employees.length > 0
  const term = search.trim().toLowerCase()
  const sections = CATALOG.map((g) => ({
    ...g,
    items: g.items.filter(
      (r) =>
        (!r.forms || r.forms.includes(b.form)) &&
        (!r.dims || dimsOn) &&
        (!r.employees || hasEmployees) &&
        (!term || `${r.title} ${r.text} ${r.terms ?? ''}`.toLowerCase().includes(term)),
    ),
  })).filter((g) => g.items.length > 0)
  // As the app's library: a report with a page of its own (a route) gets no Senast öppnad; a
  // Kontoanalys pick does.
  const open = (r: Rep, account?: string) => {
    if (!r.route || account) markOpened(b.id, r.slug)
    navigate(account ? `/reports/huvudbok?konto=${account}` : r.href)
  }
  return (
    <Page
      title="Fler rapporter"
      help={
        <>
          <p>Alla rapporter öppnas för det valda räkenskapsåret och kan avgränsas till valfri period inne i rapporten. Senast öppnad kommer ihåg vad du använder mest.</p>
          <p>De flesta rapporter öppnas för den period du väljer och kan laddas ner som PDF eller Excel. NE-bilagan visas i stället för INK2 för enskild firma.</p>
        </>
      }
    >
      <div className="pa-toolbar">
        <span className="pa-spacer" />
        <Search value={search} onChange={setSearch} placeholder="Sök rapport" />
      </div>
      {sections.length === 0 ? (
        <p className="pa-muted" style={{ padding: '12px 4px' }}>
          Ingen rapport matchar "{search.trim()}".{' '}
          <button type="button" className="pa-link" onClick={() => setSearch('')}>Rensa sökning</button>
        </p>
      ) : (
        <div className="pa-tablewrap" role="region" aria-label="Rapporter">
          <table className="pa-table pa-replib">
            <thead>
              <tr>
                <th className="is-name">Rapport</th>
                <th className="pa-hide-phone">Beskrivning</th>
                <th className="is-r is-last">Senast öppnad</th>
              </tr>
            </thead>
            <tbody>
              {sections.map((g) => (
                <Fragment key={g.label}>
                  <tr className="pa-replib-head">
                    <td colSpan={3}>{g.label}</td>
                  </tr>
                  {g.items.map((r) => (
                    <tr key={r.slug} className="is-link" onClick={() => (r.picksAccount ? setPicking(r.slug) : open(r))}>
                      <td>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap' }}>
                          <Link href={r.picksAccount ? '#' : r.href} className="pa-replib-name" onClick={(e) => { e.preventDefault(); e.stopPropagation(); if (r.picksAccount) setPicking(r.slug); else open(r) }}>
                            {r.title}
                          </Link>
                          {r.mark && <span className="pa-xs pa-muted">{r.mark}</span>}
                          {r.calendar && <Badge>Kalender</Badge>}
                        </span>
                        <span className="pa-only-phone pa-xs pa-muted" style={{ display: 'block', whiteSpace: 'normal', marginTop: 2 }}>{r.text}</span>
                      </td>
                      <td className="pa-muted pa-hide-phone" onClick={(e) => r.picksAccount && picking === r.slug && e.stopPropagation()}>
                        {r.picksAccount && picking === r.slug && !phone ? <AccountPick onPick={(a) => open(r, a)} onLeave={() => setPicking(null)} /> : r.text}
                      </td>
                      <td className="is-r pa-muted pa-num" style={{ whiteSpace: 'nowrap' }}>{openedLabel(opened[r.slug])}</td>
                    </tr>
                  ))}
                </Fragment>
              ))}
            </tbody>
          </table>
          {picking && phone && <div style={{ marginTop: 8 }}><AccountPick onPick={(a) => open(CATALOG.flatMap((g) => g.items).find((x) => x.slug === picking)!, a)} onLeave={() => setPicking(null)} /></div>}
        </div>
      )}
    </Page>
  )
}

/** Kontoanalys's row: the description becomes an account search; a pick opens the Huvudbok on it. */
function AccountPick({ onPick, onLeave }: { onPick: (account: string) => void; onLeave: () => void }) {
  const { books: b } = useStore()
  const [q, setQ] = useState('')
  // The whole chart of accounts, as the app's (an account only the chart has opens an empty Huvudbok).
  const used = useMemo(() => [...new Set([...Object.keys(ACCOUNTS), ...b.vouchers.flatMap((v) => v.lines.map((l) => l.a))])].sort(), [b])
  const term = q.trim().toLowerCase()
  const hits = used.filter((a) => !term || `${a} ${ACCOUNTS[a] ?? ''}`.toLowerCase().includes(term)).slice(0, 6)
  return (
    <span className="pa-acctpick" onClick={(e) => e.stopPropagation()}>
      <input
        className="pa-input"
        autoFocus
        value={q}
        placeholder="Sök konto, t.ex. 1930"
        aria-label="Välj konto"
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onLeave()
          if (e.key === 'Enter' && hits[0]) onPick(hits[0])
        }}
      />
      <span className="pa-acctpick-list" role="listbox" aria-label="Konton">
        {hits.map((a) => (
          <button key={a} type="button" role="option" aria-selected={false} onMouseDown={(e) => e.preventDefault()} onClick={() => onPick(a)}>
            <b className="pa-num">{a}</b> {ACCOUNTS[a] ?? ''}
          </button>
        ))}
        {hits.length === 0 && <span className="pa-muted pa-xs" style={{ padding: '6px 8px' }}>Inget konto matchar.</span>}
      </span>
    </span>
  )
}

export function SubReportPage() {
  const { slug } = useParams<{ slug: string }>()
  const { books: b } = useStore()
  // The app's addresses for the reports that have a page of their own, and its other names.
  const more = MORE_REPORTS[slug]
  if (more) return <>{more()}</>
  if (slug === 'trial-balance') return <Redirect to="/reports/saldobalans" />
  if (slug === 'supplier-ledger') return <Redirect to="/reports/leverantorsreskontra" />
  if (slug === 'kontoanalys') return <Redirect to="/reports/huvudbok" />
  if (slug === 'bank-reconciliation') return <Redirect to="/reconciliation" />
  const y = repYearOf(b)
  const parent = { label: 'Fler rapporter', href: '/reports' }
  if (slug === 'saldobalans') {
    const ib = openingOf(b, y)
    const mv = movement(b, `${y}-01-01`, endOf(y))
    const accs = [...new Set([...Object.keys(ib), ...Object.keys(mv)])].sort().filter((a) => (Number(a[0]) <= 2 ? (ib[a] ?? 0) || (mv[a] ?? 0) : mv[a]))
    const deb = (a: string) => b.vouchers.filter((v) => v.y === y).reduce((s, v) => s + v.lines.filter((l) => l.a === a).reduce((t, l) => t + l.d, 0), 0)
    const cre = (a: string) => b.vouchers.filter((v) => v.y === y).reduce((s, v) => s + v.lines.filter((l) => l.a === a).reduce((t, l) => t + l.c, 0), 0)
    return (
      <Page title="Saldobalans" parent={parent} meta={<span>{y}</span>}>
        <div className="pa-tablewrap">
          <table className="pa-table">
            <thead>
              <tr>
                <th>Konto</th>
                <th className="is-r pa-hide-phone">Ingående</th>
                <th className="is-r pa-hide-phone">Debet</th>
                <th className="is-r pa-hide-phone">Kredit</th>
                <th className="is-r">Utgående</th>
              </tr>
            </thead>
            <tbody>
              {accs.map((a) => (
                <tr key={a}>
                  <td className="is-cut"><b className="pa-strong">{a}</b> {ACCOUNTS[a]}</td>
                  <td className="is-r pa-hide-phone pa-muted">{Number(a[0]) <= 2 ? num(ib[a] ?? 0) : ''}</td>
                  <td className="is-r pa-hide-phone">{num(deb(a))}</td>
                  <td className="is-r pa-hide-phone">{num(cre(a))}</td>
                  <td className="is-r">{num((Number(a[0]) <= 2 ? ib[a] ?? 0 : 0) + (mv[a] ?? 0))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Page>
    )
  }
  if (slug === 'kundreskontra') {
    const open = b.invoices.filter((i) => i.state === 'sent').sort((x, z) => (x.due < z.due ? -1 : 1))
    return (
      <Page title="Kundreskontra" parent={parent} meta={<span>Per {TODAY}</span>}>
        <ReskontraTable rows={open.map((i) => ({ id: i.id, who: b.custName(i.cust), ref: invTitle(i), due: i.due, amount: i.total, href: `/invoices/${i.id}` }))} />
      </Page>
    )
  }
  if (slug === 'leverantorsreskontra') {
    const open = b.sinvoices.filter((s) => !s.proposed && !s.paid).sort((x, z) => (x.due < z.due ? -1 : 1))
    return (
      <Page title="Leverantörsreskontra" parent={parent} meta={<span>Per {TODAY}</span>}>
        <ReskontraTable rows={open.map((s) => ({ id: s.id, who: b.supName(s.sup), ref: `Faktura ${s.ref}`, due: s.due, amount: s.total, href: `/supplier-invoices/${s.id}` }))} />
      </Page>
    )
  }
  if (slug === 'likviditetsprognos') {
    const start = b.bank.length ? b.bank[b.bank.length - 1].balance : 0
    const events = [
      ...b.invoices.filter((i) => i.state === 'sent').map((i) => ({ date: i.due < TODAY ? TODAY : i.due, text: `${invTitle(i)}, ${b.custName(i.cust)}`, amount: i.total })),
      ...b.sinvoices.filter((s) => !s.proposed && !s.paid).map((s) => ({ date: s.due < TODAY ? TODAY : s.due, text: `${b.supName(s.sup)}, faktura ${s.ref}`, amount: -s.total })),
      ...b.runs.filter((r) => r.state === 'draft').map((r) => ({ date: r.payday, text: `Lön ${r.month}`, amount: -r.rows.reduce((s, x) => s + x.net, 0) })),
    ].sort((x, z) => (x.date < z.date ? -1 : 1))
    let bal = start
    return (
      <Page
        title="Likviditetsprognos"
        parent={parent}
        help={
          <>
            <p>Vart saldot på bankkontona är på väg de kommande 13 veckorna, räknat från det bokföring.ai redan vet.</p>
            <p>In: obetalda kundfakturor på förfallodagen och återkommande fakturor som inte skapats än. Ut: leverantörsfakturor, betalningskön, nettolöner och skatter via skattekontot. Till det kommer prognosrader som du, API:t eller en AI lägger till.</p>
            <p>Varje krona räknas en gång: en faktura i betalningskön räknas på betalningsdagen, en lön som nettolön på utbetalningsdagen och skatten på lönen när skattekontot dras.</p>
            <p>Förfallna fakturor ingår inte, eftersom inget säger när de betalas. De visas för sig under tabellen.</p>
            <p>En prognosrad som en banktransaktion betalar markeras som realiserad och lämnar prognosen. En rad med ett datum före idag ingår inte heller.</p>
          </>
        }
        meta={<span>Från {TODAY}</span>}
      >
        <div className="pa-tablewrap">
          <table className="pa-table">
            <thead>
              <tr>
                <th>Datum</th>
                <th>Vad</th>
                <th className="is-r">Belopp</th>
                <th className="is-r">Saldo</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="is-date">{TODAY}</td>
                <td className="pa-muted">På banken i dag</td>
                <td />
                <td className="is-r is-strong">{num(start)}</td>
              </tr>
              {events.map((e, i) => (
                <tr key={i}>
                  <td className="is-date">{e.date}</td>
                  <td className="is-cut">{e.text}</td>
                  <td className={cx('is-r', e.amount > 0 && 'pa-pos')}>{e.amount > 0 ? '+' : ''}{num(e.amount)}</td>
                  <td className="is-r">{num((bal += e.amount))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Page>
    )
  }
  return (
    <Page title="Rapporten finns under Fler rapporter" parent={parent}>
      <Empty icon="documentChartBar" title="Den här rapporten ligger under Fler rapporter.">
        <Btn href="/reports">Till Fler rapporter</Btn>
      </Empty>
    </Page>
  )
}

function ReskontraTable({ rows }: { rows: { id: string; who: string; ref: string; due: string; amount: number; href: string }[] }) {
  if (rows.length === 0) return <Empty title="Inget obetalt" text="Alla fakturor är betalda." />
  return (
    <div className="pa-tablewrap">
      <table className="pa-table">
        <thead>
          <tr>
            <th>Motpart</th>
            <th>Faktura</th>
            <th>Förfaller</th>
            <th className="is-r pa-hide-phone">Ålder</th>
            <th className="is-r">Belopp</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="is-cut is-strong">
                <Link href={r.href}>{r.who}</Link>
              </td>
              <td className="is-nowrap">{r.ref}</td>
              <td className="is-date">{r.due}</td>
              <td className="is-r pa-hide-phone">{r.due < TODAY ? <Badge tone="warn">{daysBetween(r.due, TODAY)} dgr sen</Badge> : <span className="pa-muted">ej förfallen</span>}</td>
              <td className="is-r">{num(r.amount)}</td>
            </tr>
          ))}
          <tr className="is-sum">
            <td colSpan={4}>Summa</td>
            <td className="is-r">{num(rows.reduce((s, r) => s + r.amount, 0))}</td>
          </tr>
        </tbody>
      </table>
    </div>
  )
}
