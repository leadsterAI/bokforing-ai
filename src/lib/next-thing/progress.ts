/**
 * How far the books of one financial year are: its steps in order, from
 * booking what happens to the finished year-end, each counted from the books
 * (read-progress.ts). Hem draws it as one bar, one part per step, and the
 * MCP answer tells the person's AI where the books stand from the same.
 *
 * Nothing here is weighed or guessed: a step with a count shows its share
 * (2 841 of 2 852 booked); a step without one is done or not.
 *
 * Pure.
 */
import { hasEnded } from '@/lib/dates/iso'

export const PROGRESS_STEPS = [
  /** Everything that came in during the year is booked. */
  'booked',
  /** Every purchase has its receipt. */
  'receipts',
  /** The VAT returns of the year are filed (only for a VAT-registered company). */
  'vat',
  /** The books match the bank and the tax account. */
  'matched',
  /** The year is closed: the year-end is done. */
  'year_end',
  /** The annual report and the tax return are filed (a limited company). */
  'annual_report',
] as const

export type ProgressStepKind = (typeof PROGRESS_STEPS)[number]

export interface ProgressFacts {
  year: { periodId: string; start: string; end: string; closed: boolean }
  /** Verifikat booked in the year. */
  booked: number
  /** Bank rows of the year not booked, tax account events and uploaded documents waiting to be booked. */
  toBook: number
  /** Purchases without their receipt. */
  receiptsMissing: number
  /** The year's VAT returns: how many there are and how many are filed; null when the company has no VAT. */
  vat: { filed: number; total: number; nextDue: string | null } | null
  /** Accounts to check against the bank or the tax account: through the year's last day once it has ended. */
  toMatch: number
  /** Some account has ever been signed off against the bank here; with none, nothing has been checked. Absent: not read. */
  matchAdopted?: boolean
  /** The annual report and the return: filed or not; null when the company files none (not a limited company). */
  annualReport: { filed: boolean; due: string | null } | null
  /** Today in Stockholm, YYYY-MM-DD. */
  today: string
}

export type ProgressState = 'done' | 'now' | 'later'

export interface ProgressStep {
  kind: ProgressStepKind
  state: ProgressState
  /** How much of the step is done, 0 to 1. */
  share: number
  /** Done and total, where the step counts something; null otherwise. */
  done: number | null
  total: number | null
  /** What is left, where it is counted. */
  left: number | null
  /** A date the step waits for or falls due on. */
  date: string | null
}

export interface BooksProgress {
  year: ProgressFacts['year']
  steps: ProgressStep[]
  /** The first step not done; null when the year is through. */
  current: ProgressStepKind | null
}

function step(kind: ProgressStepKind, done: boolean, rest: Partial<ProgressStep> = {}): ProgressStep {
  return { kind, state: done ? 'done' : 'later', share: done ? 1 : 0, done: null, total: null, left: null, date: null, ...rest }
}

export function booksProgress(facts: ProgressFacts): BooksProgress {
  const ended = hasEnded(facts.year.end, facts.today)
  const closed = facts.year.closed
  const total = facts.booked + facts.toBook
  const steps: ProgressStep[] = [
    step('booked', closed || (facts.toBook === 0 && facts.booked > 0), {
      share: closed ? 1 : total > 0 ? facts.booked / total : 0,
      done: facts.booked,
      total,
      left: facts.toBook,
    }),
    // Receipts are done once everything is booked and no booking lacks its receipt: a row still to book may be a
    // purchase whose receipt is missing, and an empty year has none to be done with.
    step('receipts', closed || (facts.booked > 0 && facts.toBook === 0 && facts.receiptsMissing === 0), { left: facts.receiptsMissing }),
  ]
  if (facts.vat) {
    const { filed, total: returns, nextDue } = facts.vat
    steps.push(
      step('vat', closed || (returns > 0 && filed >= returns && ended), {
        share: closed ? 1 : returns > 0 ? Math.min(1, filed / returns) : 0,
        done: filed,
        total: returns,
        left: Math.max(0, returns - filed),
        date: nextDue,
      }),
    )
  }
  // Checked against the bank: the year has ended, everything is booked and every account is signed off through its
  // last day. A company that has never signed off an account has checked nothing, whatever the count of what is due says.
  steps.push(step('matched', closed || (ended && facts.toBook === 0 && facts.matchAdopted === true && facts.toMatch === 0), { left: facts.toMatch }))
  steps.push(step('year_end', closed, { date: facts.year.end }))
  if (facts.annualReport) steps.push(step('annual_report', facts.annualReport.filed, { date: facts.annualReport.due }))

  const current = steps.find((s) => s.state !== 'done') ?? null
  if (current) current.state = 'now'
  return { year: facts.year, steps, current: current?.kind ?? null }
}
