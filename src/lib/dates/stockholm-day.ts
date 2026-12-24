import { todayIsoStockholm } from './iso'

/**
 * bokföring.ai: the Swedish calendar day (`YYYY-MM-DD`) a stored instant or
 * date fell on, for formatting it as a day. The server runs in UTC and the
 * day formatters use the zone they run in, so a time near midnight read a day
 * apart on a page's server picture and in the browser after it (a hydration
 * mismatch). A bare date stays its own day. A value that is no date at all is
 * handed back as it came, for the formatter to say so.
 */
export function stockholmDayOf(value: string): string {
  const at = new Date(value)
  return Number.isNaN(at.getTime()) ? value : todayIsoStockholm(at)
}
