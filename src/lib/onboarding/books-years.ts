/**
 * How many fiscal years the books cover: the company's fiscal years that
 * begin on or before the day of its last booked entry. A fiscal year the
 * company has but nothing is booked in yet (the current year, after earlier
 * years were imported) is not a year of books. Without a booked entry there
 * is no such day, and every fiscal year counts. Pure.
 */
export function yearsOfBooks(books: { periods: { start: string }[]; lastEntryDate: string | null }): number {
  const last = books.lastEntryDate?.slice(0, 10)
  if (!last) return books.periods.length
  const covered = books.periods.filter((period) => period.start <= last).length
  // An entry dated before every fiscal year is not a state the ledger allows: count as before.
  return covered > 0 ? covered : books.periods.length
}

/**
 * The fiscal years a set of SIE files brings into the books: each file's own
 * year (#RAR 0), by its first day. A file's #RAR -1 only names the year before
 * for its comparison figures (#UB -1, #RES -1); the import makes no fiscal year
 * of it. Counting those too, two files of 2025 and 2026 read "Importera 3 år"
 * and one file of 2026 "2 år", while the done card counts the years made
 * (yearsOfBooks). Pure.
 */
export function sieFileYears(headers: { fiscalYears: { yearIndex: number; start: string }[] }[]): string[] {
  const starts = new Set<string>()
  for (const header of headers) {
    for (const year of header.fiscalYears) if (year.yearIndex === 0) starts.add(year.start)
  }
  return Array.from(starts)
}
