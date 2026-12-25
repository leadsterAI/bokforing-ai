import { formatDayMonth, formatMonth } from '@/lib/utils'
import { todayIsoStockholm } from '@/lib/dates/iso'

/**
 * A day as a person says it: "12 mars", with the year only when it is not
 * this year in Sweden ("12 mars 2025"). For lists a person reads at a glance
 * (Att godkänna, the receipts inbox); a bookkeeper's table keeps ÅÅÅÅ-MM-DD.
 * `now` is passed so the answer is the same on the server and in the browser.
 */
export function spokenDate(date: string, locale: string, now: Date = new Date()): string {
  if (!/^\d{4}-\d{2}-\d{2}/.test(date)) return date
  const day = date.slice(0, 10)
  return formatDayMonth(day, locale, { withYear: day.slice(0, 4) !== todayIsoStockholm(now).slice(0, 4) })
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}/

/** Whether the day is the last of its month. */
function isMonthEnd(day: string): boolean {
  const year = Number(day.slice(0, 4))
  const month = Number(day.slice(5, 7))
  return Number(day.slice(8, 10)) === new Date(Date.UTC(year, month, 0)).getUTCDate()
}

/**
 * A period as a person says it: a calendar year ("2025"), one month
 * ("september", with its year when it is not this year), months of one year
 * ("juli–september 2025"), months over two years ("juli 2024 – juni 2025"),
 * else from the first day to the last ("3 mars – 9 april").
 */
export function spokenPeriod(start: string, end: string, locale: string, now: Date = new Date()): string {
  if (!ISO_DAY.test(start) || !ISO_DAY.test(end)) return `${start} – ${end}`
  const first = start.slice(0, 10)
  const last = end.slice(0, 10)
  if (first.slice(8, 10) !== '01' || !isMonthEnd(last)) return `${spokenDate(first, locale, now)} – ${spokenDate(last, locale, now)}`
  const year = first.slice(0, 4)
  if (year !== last.slice(0, 4)) return `${formatMonth(first, locale, { year: true })} – ${formatMonth(last, locale, { year: true })}`
  if (first.slice(5, 7) === '01' && last.slice(5, 7) === '12') return year
  const withYear = year !== todayIsoStockholm(now).slice(0, 4)
  if (first.slice(0, 7) === last.slice(0, 7)) return formatMonth(first, locale, { year: withYear })
  return `${formatMonth(first, locale)}–${formatMonth(last, locale, { year: withYear })}`
}

/** A month ("2026-09") as a person says it: "september", with its year when it is not this year. */
export function spokenMonth(month: string, locale: string, now: Date = new Date()): string {
  if (!/^\d{4}-\d{2}$/.test(month)) return month
  const last = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate()
  return spokenPeriod(`${month}-01`, `${month}-${String(last).padStart(2, '0')}`, locale, now)
}
