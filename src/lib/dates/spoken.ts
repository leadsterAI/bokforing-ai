import { formatDayMonth } from '@/lib/utils'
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
