/**
 * The title both staging doors give a proposal that categorises a bank row
 * (lib/booking-review/stage-categorization.ts and the categorize tool of the
 * MCP server): "Kategorisera: <bank text> <amount> <currency>", the amount
 * as a raw number and the currency code (the word null for a row stored
 * without one). The review walk reads the bank text back from it
 * (./walk-streak.ts walkPartyOf); the queue shows it without the amount.
 *
 * Its own module, with no imports, so a page that only shows a title does
 * not carry the review walk.
 */

/** The amount and the currency the title ends with. */
export const CATEGORIZE_AMOUNT_SUFFIX = /\s+-?\d+(?:\.\d+)?\s+(?:[A-Z]{3}|null)$/

/**
 * A categorisation's title as a person reads it: without the raw amount and
 * currency it ends with ("-2255.4 SEK"), which every screen that shows the
 * title already shows beside it, formatted. The stored title keeps them
 * (agents, the API and walkPartyOf read it); this is for display only, and
 * works on the title in either language, since the values are the same.
 */
export function categorizeTitleShown(title: string): string {
  const suffix = CATEGORIZE_AMOUNT_SUFFIX.test(title) ? CATEGORIZE_AMOUNT_SUFFIX : WRITTEN_AMOUNT_SUFFIX
  const shown = title.replace(suffix, '').trimEnd()
  return shown.length > 0 ? shown : title
}

/**
 * The same ending once a title's message is rendered for a person, where the
 * amount is written the Swedish way and SEK as kr (staged-title.ts
 * writeAmounts): "−2 255,40 kr", "−12,50 EUR".
 */
const WRITTEN_AMOUNT_SUFFIX = /\s+[-\u2212]?\d[\d\u00a0\u202f ]*(?:,\d+)?\s+(?:[A-Z]{3}|kr|null)$/
