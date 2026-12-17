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
