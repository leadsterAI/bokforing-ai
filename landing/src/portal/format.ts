// Numbers and dates as the stand-in writes them: whole kronor, no separator below
// ten thousand (2340 kr), a comma from there up (13,000 kr; -100,363 kr). Dates in
// lists as 2026-11-03, in sentences as 3 nov 2026.

/** A whole-krona amount without its unit. */
export function num(n: number): string {
  const r = Math.round(n)
  if (Math.abs(r) < 10000) return String(r)
  return (r < 0 ? '-' : '') + Math.abs(r).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

/** A whole-krona amount with its unit. */
export const kr = (n: number) => `${num(n)} kr`

/** A percentage with one decimal where it has one (31,4 %). */
export function pct(n: number, digits = 1): string {
  const v = Math.round(n * 10 ** digits) / 10 ** digits
  return `${String(v).replace('.', ',')} %`
}

export const MONTHS = ['januari', 'februari', 'mars', 'april', 'maj', 'juni', 'juli', 'augusti', 'september', 'oktober', 'november', 'december']
export const MON = ['jan', 'feb', 'mar', 'apr', 'maj', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec']
const WEEKDAYS = ['söndag', 'måndag', 'tisdag', 'onsdag', 'torsdag', 'fredag', 'lördag']

const parts = (iso: string) => iso.split('-').map(Number) as [number, number, number]

/** 3 nov 2026 (the year left out with `noYear`). */
export function dateText(iso: string, noYear = false): string {
  const [y, m, d] = parts(iso)
  return noYear ? `${d} ${MON[m - 1]}` : `${d} ${MON[m - 1]} ${y}`
}

/** Fredag 11 december. */
export function weekdayLine(iso: string): string {
  const [y, m, d] = parts(iso)
  const wd = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]
  return `${wd.charAt(0).toUpperCase()}${wd.slice(1)} ${d} ${MONTHS[m - 1]}`
}

/** The visitor's own date. A company made at sign-up lives on it; the demo company keeps TODAY (model.ts). */
export function realToday(): string {
  const d = new Date()
  return isoOf(d.getFullYear(), d.getMonth() + 1, d.getDate())
}

export function isoOf(y: number, m: number, d: number): string {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

export function addDays(iso: string, n: number): string {
  const [y, m, d] = parts(iso)
  const t = new Date(Date.UTC(y, m - 1, d + n))
  return isoOf(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate())
}

/** Days the banks keep shut on a fixed date (the movable ones never fall inside the demo's weeks). */
const BANK_HOLIDAYS = ['01-01', '01-06', '05-01', '06-06', '12-24', '12-25', '12-26', '12-31']

/** The first banking day on or after a day: not a weekend, not a fixed holiday. */
export function bankDayOnOrAfter(iso: string): string {
  let d = iso
  for (let i = 0; i < 10; i++) {
    const [y, m, day] = parts(d)
    const wd = new Date(Date.UTC(y, m - 1, day)).getUTCDay()
    if (wd !== 0 && wd !== 6 && !BANK_HOLIDAYS.includes(d.slice(5))) return d
    d = addDays(d, 1)
  }
  return d
}

export function daysBetween(a: string, b: string): number {
  const [y1, m1, d1] = parts(a)
  const [y2, m2, d2] = parts(b)
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000)
}

export function lastDayOf(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate()
}

/** 0 = Sunday ... 6 = Saturday. */
export function weekday(iso: string): number {
  const [y, m, d] = parts(iso)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}

/** A deadline that falls on a weekend moves to the Monday after. */
export function nextWeekday(iso: string): string {
  const wd = weekday(iso)
  return wd === 6 ? addDays(iso, 2) : wd === 0 ? addDays(iso, 1) : iso
}

/** A payday that falls on a weekend moves to the Friday before. */
export function prevWeekday(iso: string): string {
  const wd = weekday(iso)
  return wd === 6 ? addDays(iso, -1) : wd === 0 ? addDays(iso, -2) : iso
}

/** "jan–mar 2026" style period name, written with a plain hyphen. */
export function quarterName(y: number, q: number): string {
  const from = MON[(q - 1) * 3]
  const to = MON[(q - 1) * 3 + 2]
  return `${from}-${to} ${y}`
}

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** A file size the way a list shows it. */
export function sizeText(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} kB`
  return `${String(Math.round((bytes / 1024 / 1024) * 10) / 10).replace('.', ',')} MB`
}

/** Join class names, skipping falsy ones. */
export function cx(...names: (string | false | null | undefined)[]): string {
  return names.filter(Boolean).join(' ')
}
