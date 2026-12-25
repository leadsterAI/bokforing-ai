import { describe, expect, it } from 'vitest'
import { monthEnd, readPayrollDue } from '../payroll-due'

/*
 * bokföring.ai: "gör nästa" runs the month's salaries for a company that pays
 * them here, near or after the payday, until the run is booked.
 */
const COMPANY = '0d6f2b1e-1111-4222-8333-444455556666'

function db(employees: Array<Record<string, unknown>>, runs: Array<Record<string, unknown>>) {
  return {
    from(table: string) {
      const chain: Record<string, unknown> = {}
      for (const name of ['select', 'eq', 'neq', 'limit']) chain[name] = () => chain
      chain.then = (resolve: (value: unknown) => unknown) =>
        resolve({ data: table === 'employees' ? employees : table === 'salary_runs' ? runs : [], error: null })
      return chain
    },
  }
}

const ANNA = { employment_start: '2026-01-01', employment_end: null, monthly_salary: 32000, hourly_rate: null }
const read = (employees: Array<Record<string, unknown>>, runs: Array<Record<string, unknown>>, today: string, paysSalaries = true) =>
  readPayrollDue(db(employees, runs) as never, { companyId: COMPANY, today, paysSalaries, payDay: 25, soonDays: 14 })

describe('readPayrollDue', () => {
  it('is due near the payday, and after it while the run is not booked', async () => {
    // 25 December 2026 is a holiday: paid the banking day before, the 23rd.
    expect(await read([ANNA], [], '2026-12-10')).toEqual({ employees: 1, payday: '2026-12-23', month: '2026-12' })
    expect(await read([ANNA], [{ status: 'draft', payment_date: '2026-12-23' }], '2026-12-25')).toEqual({ employees: 1, payday: '2026-12-23', month: '2026-12' })
  })

  it('is not due far from the payday, once the run is booked, or without employees paid here', async () => {
    expect(await read([ANNA], [], '2026-12-01')).toBeNull()
    expect(await read([ANNA], [{ status: 'booked', payment_date: '2026-12-23' }], '2026-12-25')).toBeNull()
    expect(await read([], [], '2026-12-25')).toBeNull()
    expect(await read([{ ...ANNA, monthly_salary: 0 }], [], '2026-12-25')).toBeNull()
    expect(await read([{ ...ANNA, employment_end: '2026-11-30' }], [], '2026-12-25')).toBeNull()
    expect(await read([ANNA], [], '2026-12-25', false)).toBeNull()
  })

  it('knows the last day of a month', () => {
    expect(monthEnd('2026-02')).toBe('2026-02-28')
    expect(monthEnd('2026-12')).toBe('2026-12-31')
  })
})
