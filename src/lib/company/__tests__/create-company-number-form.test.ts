import { describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'

vi.mock('@/lib/supabase/server', () => ({ createServiceClient: () => ({}) }))

import { COMPANY_CREATION_ERRORS, createCompanyCore } from '../create-company'
import { ORG_NUMBER_REFUSALS } from '../org-number-refusals'

// Synthetic numbers: Skatteverket's test personnummer 900101-2385 and a made-up 559100-0624.
const year = { startDate: '2026-01-01', endDate: '2026-12-31', name: '2026' }

function create(entityType: 'aktiebolag' | 'enskild_firma', orgNumber: string) {
  const createRow = vi.fn(async () => ({ data: 'never', error: null }))
  const result = createCompanyCore({} as SupabaseClient, { entityType, companyName: 'Exempel', orgNumber, settings: {}, fiscalPeriod: year }, createRow)
  return { result, createRow }
}

describe('createCompanyCore: the number and the form agree', () => {
  it('refuses an aktiebolag with a personnummer before writing anything', async () => {
    const { result, createRow } = create('aktiebolag', '900101-2385')
    expect(await result).toEqual({ error: COMPANY_CREATION_ERRORS.org_number_is_personnummer })
    expect(createRow).not.toHaveBeenCalled()
  })

  it("refuses an enskild firma with a legal person's number", async () => {
    const { result, createRow } = create('enskild_firma', '559100-0624')
    expect(await result).toEqual({ error: COMPANY_CREATION_ERRORS.org_number_not_personnummer })
    expect(createRow).not.toHaveBeenCalled()
  })

  it('reports both as refusals of the number to the API and MCP', () => {
    expect(ORG_NUMBER_REFUSALS[COMPANY_CREATION_ERRORS.org_number_is_personnummer]).toBeTruthy()
    expect(ORG_NUMBER_REFUSALS[COMPANY_CREATION_ERRORS.org_number_not_personnummer]).toBeTruthy()
    expect(ORG_NUMBER_REFUSALS[COMPANY_CREATION_ERRORS.org_number_invalid]).toBe('Invalid organisationsnummer.')
  })
})
