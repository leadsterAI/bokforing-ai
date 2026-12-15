// The momsperiod (Inställningar › Moms och skatt › Momsredovisningsperiod) as the app reads it: its
// deadline generator makes one Momsdeklaration row per month, quarter or räkenskapsår, each on its
// statutory day (getVatDeadlineForPeriod in the app's lib/tax/deadline-config.ts) moved to the next
// banking day, and its Moms page lists the periods of the cadence picked. Over 40 miljoner takes
// månadsmoms on the 26th of the month after, and moves the arbetsgivardeklaration there too.
import { TODAY } from './model'
import type { Books } from './store'
import { addDays, isoOf, lastDayOf, MON, MONTHS } from './format'

export type Cadence = 'monthly' | 'quarterly' | 'yearly'
type Settings = Record<string, string | boolean>

/** Swedish bank holidays the deadline rules meet in the demo's window: the ones that can land on a
 *  12th, 17th or 26th (annandag jul, the Easter days, Kristi himmelsfärd) and the fixed ones. */
const HOLIDAYS = new Set([
  '2024-03-29', '2024-04-01', '2024-05-09', '2024-12-24', '2024-12-25', '2024-12-26', '2024-12-31',
  '2025-01-01', '2025-01-06', '2025-04-18', '2025-04-21', '2025-05-29', '2025-12-24', '2025-12-25', '2025-12-26', '2025-12-31',
  '2026-01-01', '2026-01-06', '2026-04-03', '2026-04-06', '2026-05-14', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-31',
  '2027-01-01', '2027-01-06', '2027-03-26', '2027-03-29', '2027-05-01', '2027-05-06', '2027-06-06', '2027-06-25',
  '2027-12-24', '2027-12-25', '2027-12-26', '2027-12-31',
])
export const bankDay = (iso: string) => {
  const wd = new Date(`${iso}T12:00:00Z`).getUTCDay()
  return wd !== 0 && wd !== 6 && !HOLIDAYS.has(iso)
}
export const nextBankDay = (iso: string) => {
  let d = iso
  while (!bankDay(d)) d = addDays(d, 1)
  return d
}
export const monthAfter = (y: number, m: number, n: number) => ({ y: y + Math.floor((m - 1 + n) / 12), m: ((m - 1 + n) % 12) + 1 })

/** The saved momsperiod; null when the company is not momsregistrerat. Over 40 miljoner is månadsmoms. */
export function cadenceOf(s: Settings): Cadence | null {
  if (s['tax-vat'] === false) return null
  if (s['tax-big'] === true) return 'monthly'
  const p = s['tax-period']
  return p === 'Månad' ? 'monthly' : p === 'År' ? 'yearly' : 'quarterly'
}

/** The momsperiod in a word, as Företagsuppgifter and the agents' context state it. */
export function cadenceWord(s: Settings): string {
  const c = cadenceOf(s)
  return c === null ? 'Inte momsregistrerat' : c === 'monthly' ? 'Månad' : c === 'yearly' ? 'År' : 'Kvartal'
}

/** Beskattningsunderlag över 40 miljoner: the 26th, for moms and the arbetsgivardeklaration alike. */
export const isBig = (s: Settings) => s['tax-vat'] !== false && s['tax-big'] === true

export type VatPeriod = {
  /** 2026-4 (a quarter), 2026-m12 (a month), 2026-ar (a räkenskapsår). */
  key: string
  cadence: Cadence
  y: number
  /** The quarter, the month, or 1 for a year. */
  n: number
  from: string
  to: string
  due: string
  /** As the period picker names it: Kvartal 4 2026, December 2026, Räkenskapsår 2026. */
  pick: string
  /** As the deadline row's title names it (the app's periodLabel): Q4 2026, december 2026, 2026. */
  label: string
  /** As the page's heading names it: okt-dec 2026, december 2026, räkenskapsår 2026. */
  name: string
  /** The months a quarter covers (okt-dec); '' for the others. */
  span: string
  /** The month the eSKD file names (202612). */
  eskd: string
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** The statutory day of a period, moved to the next banking day. */
export function dueOf(cadence: Cadence, y: number, n: number, s: Settings, form: 'AB' | 'EF'): string {
  if (cadence === 'monthly') {
    const big = isBig(s)
    const t = monthAfter(y, n, big ? 1 : 2)
    return nextBankDay(isoOf(t.y, t.m, big ? 26 : t.m === 1 || t.m === 8 ? 17 : 12))
  }
  if (cadence === 'quarterly') return nextBankDay(n === 4 ? isoOf(y + 1, 2, 12) : isoOf(y, n * 3 + 2, n === 2 ? 17 : 12))
  // Helårsmoms. An enskild firma's follows its inkomstdeklaration (12 May); with EU trade every form
  // declares by 26 February. An aktiebolag with a calendar räkenskapsår: 17 August when the
  // declaration is filed digitally, 12 July on paper (SFL 26 kap. 33 b §).
  const eu = s['tax-eu'] === true
  if (eu) return nextBankDay(isoOf(y + 1, 2, 26))
  if (form === 'EF') return nextBankDay(isoOf(y + 1, 5, 12))
  return nextBankDay(s['tax-paper'] === 'På pappersblankett' ? isoOf(y + 1, 7, 12) : isoOf(y + 1, 8, 17))
}

export function vatPeriod(cadence: Cadence, y: number, n: number, s: Settings, form: 'AB' | 'EF'): VatPeriod {
  const due = dueOf(cadence, y, n, s, form)
  if (cadence === 'monthly')
    return { key: `${y}-m${n}`, cadence, y, n, from: isoOf(y, n, 1), to: isoOf(y, n, lastDayOf(y, n)), due, pick: `${cap(MONTHS[n - 1])} ${y}`, label: `${MONTHS[n - 1]} ${y}`, name: `${MONTHS[n - 1]} ${y}`, span: '', eskd: `${y}${String(n).padStart(2, '0')}` }
  if (cadence === 'quarterly') {
    const span = `${MON[(n - 1) * 3]}-${MON[n * 3 - 1]}`
    return { key: `${y}-${n}`, cadence, y, n, from: isoOf(y, (n - 1) * 3 + 1, 1), to: isoOf(y, n * 3, lastDayOf(y, n * 3)), due, pick: `Kvartal ${n} ${y}`, label: `Q${n} ${y}`, name: `${span} ${y}`, span, eskd: `${y}${String(n * 3).padStart(2, '0')}` }
  }
  return { key: `${y}-ar`, cadence, y, n: 1, from: isoOf(y, 1, 1), to: isoOf(y, 12, 31), due, pick: `Räkenskapsår ${y}`, label: String(y), name: `räkenskapsår ${y}`, span: '', eskd: `${y}12` }
}

/** A period from its key, or null for a key of no cadence. */
export function periodFromKey(key: string | null, s: Settings, form: 'AB' | 'EF'): VatPeriod | null {
  const k = key ?? ''
  let m = /^(\d{4})-m(\d{1,2})$/.exec(k)
  if (m && Number(m[2]) >= 1 && Number(m[2]) <= 12) return vatPeriod('monthly', Number(m[1]), Number(m[2]), s, form)
  m = /^(\d{4})-([1-4])$/.exec(k)
  if (m) return vatPeriod('quarterly', Number(m[1]), Number(m[2]), s, form)
  m = /^(\d{4})-ar$/.exec(k)
  if (m) return vatPeriod('yearly', Number(m[1]), 1, s, form)
  return null
}

/** The periods of a cadence that have started, newest first, within the books' years. */
export function periodsOf(cadence: Cadence, years: number[], s: Settings, form: 'AB' | 'EF'): VatPeriod[] {
  const out: VatPeriod[] = []
  const per = cadence === 'monthly' ? 12 : cadence === 'quarterly' ? 4 : 1
  for (const y of [...years].sort((a, b) => b - a))
    for (let n = per; n >= 1; n--) {
      const p = vatPeriod(cadence, y, n, s, form)
      if (p.from <= TODAY) out.push(p)
    }
  return out
}

/** The deadline row's id for a period: vat-2026-4, vat-2026-m12, vat-2026-ar. */
export const vatDeadlineId = (p: Pick<VatPeriod, 'key'>) => `vat-${p.key}`

/** The deadline row of a period, as the app's generator titles it. */
export const vatDeadline = (p: VatPeriod) => ({ id: vatDeadlineId(p), date: p.due, title: `Momsdeklaration ${p.label}`, kind: 'moms' as const, href: `/reports/vat-declaration?period=${p.key}` })

/** The declaration's boxes for a period, from the vouchers (the quarter's own settlement left out). */
export function vatBoxes(b: Books, p: Pick<VatPeriod, 'from' | 'to'>) {
  let out25 = 0
  let sales = 0
  let inInv = 0
  let inCard = 0
  let nInv = 0
  let nBank = 0
  for (const v of b.vouchers) {
    if (v.date < p.from || v.date > p.to || v.kind === 'vat') continue
    let touched = false
    for (const l of v.lines) {
      if (l.a === '2611') { out25 += l.c - l.d; touched = true }
      if (l.a === '3001') sales += l.c - l.d
      if (l.a === '2641') {
        if (v.kind === 'purchase') inInv += l.d - l.c
        else inCard += l.d - l.c
        touched = true
      }
    }
    if (touched) {
      if (v.kind === 'sale') nInv++
      else nBank++
    }
  }
  const b48 = inInv + inCard
  return { b05: sales, b10: out25, b48, inInv, inCard, b49: out25 - b48, nInv, nBank }
}
