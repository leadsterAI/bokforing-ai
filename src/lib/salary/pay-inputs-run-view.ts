/**
 * The pay inputs one salary run pays, as its Löneunderlag fold lists them.
 *
 * The register is read by date: a run's avvikelseperiod holds the rows dated
 * in it. A row approved after the month it is dated in was paid (a late
 * report: lib/salary/late-day-carry.ts, or the calendar's own late day) is
 * carried to a later run (carried_to_run_id): that run pays it, the earlier
 * one never did. So the run's own rows are the window's rows not carried
 * elsewhere, and the rows carried to it from any date. Pure.
 */
export interface RunViewRow {
  id: string
  input_date: string
  created_at: string
  carried_to_run_id: string | null
}

export function runPayInputs<T extends RunViewRow>(windowRows: readonly T[], carriedRows: readonly T[], runId: string): T[] {
  const own = windowRows.filter((row) => !row.carried_to_run_id || row.carried_to_run_id === runId)
  const seen = new Set(own.map((row) => row.id))
  const carried = carriedRows.filter((row) => row.carried_to_run_id === runId && !seen.has(row.id))
  return [...own, ...carried].sort(
    (a, b) => a.input_date.localeCompare(b.input_date) || a.created_at.localeCompare(b.created_at),
  )
}
