/**
 * The month-end currency revaluation choice (#523, company_settings.
 * fx_revaluation_monthly) through updateCompanySettings: the schema let the
 * field through, but the write was built from a list that left it out, so the
 * settings page's "Vid bokslutet och varje månadsskifte" saved as nothing.
 */
import { describe, expect, it } from 'vitest'
import { createQueuedMockSupabase } from '@/tests/helpers'
import { createLogger } from '@/lib/logger'
import { filedVatPeriodsReopenedBy } from '@/lib/vat/filed-periods-reopened'
import { updateCompanySettings } from '../settings-service'

const COMPANY = '00000000-0000-4000-8000-000000000001'
const USER = '00000000-0000-4000-8000-0000000000aa'
const STORED = { id: 'cs-1', company_id: COMPANY, entity_type: 'aktiebolag', company_name: 'Test AB', fx_revaluation_monthly: false }

async function save(body: Record<string, unknown>) {
  const { supabase, enqueue, findCalls } = createQueuedMockSupabase()
  enqueue({ data: STORED }) // the stored row
  enqueue({ data: { ...STORED, ...body } }) // update ... returning
  enqueue({ data: null, count: 5 }) // system deadlines exist: no self-heal
  const outcome = await updateCompanySettings(
    { supabase: supabase as never, companyId: COMPANY, userId: USER, log: createLogger('test') },
    body,
    { adminVerified: true, via: 'app', findReopenedFiledVatPeriods: filedVatPeriodsReopenedBy },
  )
  expect(outcome.ok).toBe(true)
  const update = findCalls('company_settings', 'update')[0]
  return (update?.[0] ?? {}) as Record<string, unknown>
}

describe('the month-end currency revaluation setting', () => {
  it('writes the choice when it is turned on', async () => {
    expect(await save({ fx_revaluation_monthly: true })).toMatchObject({ fx_revaluation_monthly: true })
  })

  it('writes it when it is turned off again', async () => {
    expect(await save({ fx_revaluation_monthly: false })).toMatchObject({ fx_revaluation_monthly: false })
  })
})

describe('the leasing register opt-in (K3 kap. 20)', () => {
  it('writes finance_lease_capitalisation, which the same list left out', async () => {
    expect(await save({ finance_lease_capitalisation: true })).toMatchObject({ finance_lease_capitalisation: true })
  })
})

/**
 * The guard for both: every settings field the save accepts is a field the
 * save writes. toUpdatePayload names each column by hand; a new field added to
 * UpdateSettingsSchema alone validated, answered 200 and wrote nothing.
 */
describe('the settings save writes every field it accepts', () => {
  it('lists each UpdateSettingsSchema field in toUpdatePayload, or says why not', async () => {
    const { readFileSync } = await import('node:fs')
    const { join } = await import('node:path')
    const { UpdateSettingsSchema } = await import('@/lib/api/schemas')
    // Not columns: recorded in the audit log by the save (accounting-method-change.ts).
    const NOT_WRITTEN = new Set(['accounting_method_correction_reason'])
    const source = readFileSync(join(__dirname, '..', 'settings-service.ts'), 'utf8')
    const start = source.indexOf('function toUpdatePayload')
    const end = source.indexOf('\n}\n', start)
    const written = new Set([...source.slice(start, end).matchAll(/^\s+(\w+):\s*c\./gm)].map((m) => m[1]))
    const accepted = Object.keys(UpdateSettingsSchema.shape)
    expect(accepted.length).toBeGreaterThan(100)
    expect(accepted.filter((key) => !written.has(key) && !NOT_WRITTEN.has(key))).toEqual([])
  })
})
