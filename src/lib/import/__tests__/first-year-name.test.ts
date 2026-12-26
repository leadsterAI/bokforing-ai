import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/logger', () => ({ createLogger: () => ({ warn: vi.fn(), info: vi.fn(), error: vi.fn() }) }))

import { renameFirstYearAfterImport } from '../first-year-name'

/*
 * bokföring.ai: once the year before it is moved in from the old program, the
 * year set up as the company's first takes the plain name (its annual report
 * printed "Årsredovisning Första räkenskapsåret" for the second year).
 */
function years(rows: Array<{ id: string; name: string; period_start: string; period_end: string }>, failUpdate = false) {
  const updates: Array<{ id: unknown; values: unknown }> = []
  return {
    updates,
    supabase: {
      from: () => {
        const filters: Record<string, unknown> = {}
        let values: unknown = null
        const chain: Record<string, unknown> = {}
        chain.select = () => chain
        chain.eq = (column: string, value: unknown) => {
          filters[column] = value
          if (values !== null && column === 'id') {
            updates.push({ id: value, values })
            return Promise.resolve({ error: failUpdate ? { message: 'refused' } : null })
          }
          return chain
        }
        chain.update = (v: unknown) => {
          values = v
          return chain
        }
        chain.maybeSingle = async () => ({
          data: rows.find((r) => (filters.id ? r.id === filters.id : r.period_start === filters.period_start)) ?? null,
          error: null,
        })
        return chain
      },
    },
  }
}

const EARLIER = { id: 'fp-2425', name: 'Räkenskapsår 2024/2025', period_start: '2024-09-01', period_end: '2025-08-31' }
const FIRST = { id: 'fp-2526', name: 'Första räkenskapsåret 2025/2026', period_start: '2025-09-01', period_end: '2026-08-31' }

describe('renameFirstYearAfterImport', () => {
  it('gives the year after the imported one its plain name when it was named as the first', async () => {
    const { supabase, updates } = years([EARLIER, FIRST])
    await expect(renameFirstYearAfterImport(supabase as never, 'co-1', 'fp-2425')).resolves.toBe(true)
    expect(updates).toEqual([{ id: 'fp-2526', values: { name: 'Räkenskapsår 2025/2026' } }])
  })

  it('leaves a year named any other way, and a year with nothing after it', async () => {
    const renamed = years([EARLIER, { ...FIRST, name: 'Vårt andra år' }])
    await expect(renameFirstYearAfterImport(renamed.supabase as never, 'co-1', 'fp-2425')).resolves.toBe(false)
    expect(renamed.updates).toEqual([])
    const alone = years([EARLIER])
    await expect(renameFirstYearAfterImport(alone.supabase as never, 'co-1', 'fp-2425')).resolves.toBe(false)
  })

  it('never throws when the rename is refused', async () => {
    const { supabase } = years([EARLIER, FIRST], true)
    await expect(renameFirstYearAfterImport(supabase as never, 'co-1', 'fp-2425')).resolves.toBe(false)
  })
})
