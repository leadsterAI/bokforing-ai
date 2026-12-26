import { describe, expect, it } from 'vitest'
import { DEADLINE_SOON_DAYS, listNextThings, pickNextThing, type NextThingFacts } from '../next-thing'

function facts(over: Partial<NextThingFacts> = {}): NextThingFacts {
  return {
    counts: {},
    incomplete: false,
    openQuestions: 0,
    ai: { connected: true, client: 'claude', skipped: false },
    setup: { open: false, booksIn: true, fresh: false, bankIn: true },
    nextDeadline: null,
    yearToClose: null,
    canWrite: true,
    today: '2026-12-25',
    ...over,
  }
}

describe('pickNextThing', () => {
  it('says all is done when nothing waits, and names the next deadline', () => {
    expect(pickNextThing(facts()).kind).toBe('done')
    const next = pickNextThing(facts({ nextDeadline: { title: 'Momsdeklaration', dueDate: '2027-02-12', vat: true } }))
    expect(next).toMatchObject({ kind: 'done', date: '2027-02-12', title: 'Momsdeklaration' })
  })

  it('never says done when a count could not be read', () => {
    expect(pickNextThing(facts({ incomplete: true })).kind).toBe('not_read')
  })

  it('asks for the yes on prepared work before anything the AI would do', () => {
    const next = pickNextThing(facts({ counts: { pending_operations: 12, book_transaction: 40 } }))
    expect(next).toMatchObject({ kind: 'approve', who: 'you', count: 12, href: '/pending' })
  })

  it('puts money that went wrong first', () => {
    const next = pickNextThing(facts({ counts: { payment_failed: 1, pending_operations: 3 } }))
    expect(next).toMatchObject({ kind: 'payment_problem', who: 'you', count: 1 })
  })

  it('hands booking to the connected AI with its task', () => {
    const next = pickNextThing(facts({ counts: { book_transaction: 11, inbox_document: 3 } }))
    expect(next).toMatchObject({ kind: 'book', who: 'ai', count: 14, task: 'bookkeep', href: '/att-bokfora' })
  })

  it('asks to connect an AI when there is work for one and none is connected', () => {
    const next = pickNextThing(facts({ ai: { connected: false, client: null, skipped: false }, counts: { book_transaction: 11 } }))
    expect(next).toMatchObject({ kind: 'connect_ai', who: 'you', href: '/connect-ai' })
  })

  it('gives the work to the person who chose to go on without an AI', () => {
    const next = pickNextThing(facts({ ai: { connected: false, client: null, skipped: true }, counts: { book_transaction: 11 } }))
    expect(next).toMatchObject({ kind: 'book', who: 'you', task: null })
  })

  it('lets a read-only member see the work but hand nothing to an AI', () => {
    const next = pickNextThing(facts({ canWrite: false, counts: { book_transaction: 2 } }))
    expect(next).toMatchObject({ kind: 'book', who: 'you', task: null })
  })

  it('takes a VAT deadline only when it is close, and gives it to the AI', () => {
    const soon = facts({ nextDeadline: { title: 'Moms', dueDate: '2027-01-08', vat: true } })
    expect(pickNextThing(soon)).toMatchObject({ kind: 'deadline', who: 'ai', task: 'vat', date: '2027-01-08' })
    const far = facts({ nextDeadline: { title: 'Moms', dueDate: '2027-02-12', vat: true } })
    expect(pickNextThing(far).kind).toBe('done')
    expect(DEADLINE_SOON_DAYS).toBeLessThan(49)
  })

  it('names an ended VAT period once: as unfiled, not again as the deadline it falls due on', () => {
    const things = listNextThings(facts({
      today: '2027-02-02',
      vatUnfiled: { count: 1, oldestEnd: '2026-12-31' },
      nextDeadline: { title: 'Momsdeklaration oktober–december', dueDate: '2027-02-12', vat: true },
    }))
    expect(things.filter((thing) => thing.kind === 'deadline')).toEqual([expect.objectContaining({ count: 1, date: '2026-12-31', task: 'vat' })])
    // Another deadline, not VAT, is still named.
    const other = listNextThings(facts({
      today: '2027-02-02',
      vatUnfiled: { count: 1, oldestEnd: '2026-12-31' },
      nextDeadline: { title: 'Arbetsgivardeklaration', dueDate: '2027-02-12', vat: false },
    }))
    expect(other.filter((thing) => thing.kind === 'deadline')).toHaveLength(2)
  })

  it('closes an ended year once everything before it is done', () => {
    const year = { periodId: 'p1', start: '2025-01-01', end: '2025-12-31' }
    expect(pickNextThing(facts({ yearToClose: year }))).toMatchObject({ kind: 'year_end', who: 'ai', task: 'year-end', periodId: 'p1' })
    const kinds = listNextThings(facts({ yearToClose: year, counts: { book_transaction: 5, verifikat_missing_document: 2 } })).map((t) => t.kind)
    expect(kinds).toEqual(['book', 'receipts', 'year_end'])
  })

  it('names a closed year\'s annual report after the year-end, with its last day, for the AI to prepare', () => {
    const yearToFile = { periodId: 'p25', start: '2025-01-01', end: '2025-12-31', due: '2026-07-31' }
    expect(pickNextThing(facts({ today: '2026-03-02', yearToFile }))).toMatchObject({
      kind: 'annual_report', who: 'ai', task: 'skill:arsredovisning', date: '2026-07-31', periodId: 'p25',
      href: '/bookkeeping/year-end/arsredovisning?period=p25',
    })
    const year = { periodId: 'p26', start: '2026-01-01', end: '2026-12-31' }
    // By then the 2025 report is past its day, so it comes first; the 2026 year-end follows.
    const kinds = listNextThings(facts({ today: '2027-03-02', yearToClose: year, yearToFile })).map((t) => t.kind)
    expect(kinds).toEqual(['annual_report', 'year_end'])
  })

  it('brings the month\'s salaries before the booking backlog, to the AI', () => {
    const list = listNextThings(facts({ payroll: { employees: 2, payday: '2026-12-23', month: '2026-12' }, counts: { book_transaction: 4 } }))
    expect(list.map((t) => t.kind)).toEqual(['payroll', 'book'])
    expect(list[0]).toMatchObject({ who: 'ai', task: 'payroll', count: 2, date: '2026-12-23', href: '/salary' })
    expect(listNextThings(facts({ payroll: null })).map((t) => t.kind)).toEqual([])
  })

  it('brings a deadline past its day (an AGI) before the booking backlog, as the person\'s', () => {
    const things = listNextThings(facts({ today: '2026-12-26', counts: { book_transaction: 3 }, overdueDeadline: { title: 'Arbetsgivardeklaration november', dueDate: '2026-12-12', annualReport: false } }))
    expect(things.map((t) => t.kind)).toEqual(['deadline', 'book'])
    expect(things[0]).toMatchObject({ who: 'you', date: '2026-12-12', title: 'Arbetsgivardeklaration november' })
  })

  it('brings an annual report past its last day before the booking backlog, and one still ahead after the year-end', () => {
    const late = { periodId: 'p25', start: '2025-01-01', end: '2025-12-31', due: '2026-07-31' }
    const kinds = listNextThings(facts({ today: '2026-12-26', yearToFile: late, counts: { book_transaction: 4, verifikat_missing_document: 2 } })).map((t) => t.kind)
    expect(kinds).toEqual(['annual_report', 'book', 'receipts'])
    const ahead = { ...late, due: '2027-07-31' }
    const later = listNextThings(facts({ today: '2026-12-26', yearToFile: ahead, counts: { book_transaction: 4 } })).map((t) => t.kind)
    expect(later).toEqual(['book', 'annual_report'])
  })

  it('names the annual report once near its last day: as the year to file, not again as a deadline', () => {
    const yearToFile = { periodId: 'p25', start: '2025-01-01', end: '2025-12-31', due: '2026-07-31' }
    const things = listNextThings(facts({
      today: '2026-07-20',
      yearToFile,
      nextDeadline: { title: 'Årsredovisning till Bolagsverket 2025', dueDate: '2026-07-31', vat: false, annualReport: true },
    }))
    expect(things.map((t) => t.kind)).toEqual(['annual_report'])
    // Another year's annual report deadline is still named: only the same due date is the same filing.
    const other = listNextThings(facts({
      today: '2026-07-20',
      yearToFile: { periodId: 'p24', start: '2024-01-01', end: '2024-12-31', due: '2025-07-31' },
      nextDeadline: { title: 'Årsredovisning till Bolagsverket 2025', dueDate: '2026-07-31', vat: false, annualReport: true },
    }))
    // The 2024 report is past its day, so it comes first.
    expect(other.map((t) => t.kind)).toEqual(['annual_report', 'deadline'])
  })

  it('runs the getting-started steps in their order; once Kom igång is closed the old books are not asked for again', () => {
    const empty = (open: boolean) => facts({ ai: { connected: false, client: null, skipped: false }, setup: { open, booksIn: false, fresh: false, bankIn: false } })
    expect(listNextThings(empty(true)).map((t) => t.kind)).toEqual(['connect_ai', 'move_books', 'bank_file'])
    expect(listNextThings(empty(false)).map((t) => t.kind)).toEqual(['connect_ai', 'bank_file'])
  })

  it('asks the person for the bank statement when the books\' bank stops long ago, before the AI books or checks against it', () => {
    const behind = facts({ today: '2026-12-25', setup: { open: false, booksIn: true, bankIn: true, bankThrough: '2025-12-31', bankLive: false }, counts: { reconciliation_due: 2 } })
    const things = listNextThings(behind)
    expect(things[0]).toMatchObject({ kind: 'bank_file', who: 'you', date: '2026-01-01' })
    expect(things.map((t) => t.kind)).toEqual(['bank_file', 'reconcile'])
    // A bank that sends its rows by itself, or rows from last month, ask for nothing.
    expect(listNextThings(facts({ setup: { open: false, booksIn: true, bankIn: true, bankThrough: '2025-12-31', bankLive: true } }))).toEqual([])
    expect(listNextThings(facts({ setup: { open: false, booksIn: true, bankIn: true, bankThrough: '2026-11-30', bankLive: false } }))).toEqual([])
  })

  it('opens the page of what is to pay when one kind waits, and the invoices to pay when several do', () => {
    expect(pickNextThing(facts({ counts: { attested_to_pay: 3 } }))).toMatchObject({ kind: 'pay', count: 3, href: '/supplier-invoices?tab=to_pay' })
    expect(pickNextThing(facts({ counts: { supplier_invoice_approval: 2 } }))).toMatchObject({ kind: 'pay', href: '/supplier-invoices?tab=registered' })
    expect(pickNextThing(facts({ counts: { expense_payout: 1 } }))).toMatchObject({ kind: 'pay', href: '/expenses' })
    expect(pickNextThing(facts({ counts: { skattekonto_payment_due: 1 } }))).toMatchObject({ kind: 'pay', href: '/skattekonto' })
    expect(pickNextThing(facts({ counts: { attested_to_pay: 1, skattekonto_payment_due: 1 } }))).toMatchObject({ kind: 'pay', count: 2, href: '/supplier-invoices?tab=to_pay' })
    // The invoices to pay list neither an utlägg nor the tax account: the first kind's own page.
    expect(pickNextThing(facts({ counts: { expense_payout: 1, skattekonto_payment_due: 1 } }))).toMatchObject({ kind: 'pay', count: 2, href: '/expenses' })
  })

  it("asks for the yes on the app's own questions too, as on the AI's proposals", () => {
    expect(pickNextThing(facts({ counts: { suggestion: 1 } }))).toMatchObject({ kind: 'approve', who: 'you', count: 1, href: '/pending' })
    expect(pickNextThing(facts({ counts: { suggestion: 2, pending_operations: 3 } }))).toMatchObject({ kind: 'approve', count: 5 })
    // Counted as the page lists them: the worklist's count stops at three, and holds the app's other offers too.
    expect(pickNextThing(facts({ counts: { suggestion: 3, pending_operations: 1 }, appQuestions: 5 }))).toMatchObject({ kind: 'approve', count: 6 })
    expect(pickNextThing(facts({ counts: { suggestion: 3 }, appQuestions: 1 }))).toMatchObject({ kind: 'approve', count: 3 })
  })

  it('leaves the receipts that wait in a proposal out of the receipts step', () => {
    expect(pickNextThing(facts({ counts: { verifikat_missing_document: 3 }, receiptsWaiting: 1 }))).toMatchObject({ kind: 'receipts', count: 2 })
    // Every missing receipt has come in a proposal: the yes is the approve step's, nothing is missing.
    expect(listNextThings(facts({ counts: { verifikat_missing_document: 2, pending_operations: 2 }, receiptsWaiting: 2 })).map((next) => next.kind)).toEqual(['approve'])
  })

  it('never says all is done for a company whose bank has not come in', () => {
    const fresh = facts({ setup: { open: false, booksIn: false, fresh: true, bankIn: false } })
    expect(pickNextThing(fresh).kind).toBe('bank_file')
  })
})
