import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

const mocks = vi.hoisted(() => ({
  provider: null as null | { name: string; lookup: ReturnType<typeof vi.fn>; search: ReturnType<typeof vi.fn> },
  take: vi.fn(() => true),
  original: vi.fn(),
}))

vi.mock('../provider', () => ({
  registerProvider: () => mocks.provider,
  takeRegisterCall: (...args: unknown[]) => mocks.take(...(args as [])),
}))
vi.mock('@/extensions/general/tic/lib/lookup', () => ({
  lookupCompanyByOrgNumber: (...args: unknown[]) => mocks.original(...args),
}))

import { lookupCompanyForAgent } from '../agent-lookup'
import type { RegisterCompany, RegisterLookup } from '../types'

/*
 * bokföring.ai: the person's AI looks a company up in the same register as the
 * way in (it was told "Registry lookup unavailable (NOT_CONFIGURED)" while the
 * sign-up page filled the same company from the register).
 */
const COMPANY: RegisterCompany = {
  orgNumber: '5560000001',
  name: 'Exempelbolaget AB',
  entityType: 'aktiebolag',
  legalFormName: 'Övriga aktiebolag',
  active: true,
  address: { street: 'STORGATAN 1', postalCode: '111 22', city: 'STOCKHOLM' },
  municipality: 'Stockholm',
  registrationDate: '2019-05-14',
  startDate: null,
  industries: [{ code: '62010', name: 'Dataprogrammering' }],
  registrations: { vat: true, fTax: true, employer: false },
  fiscalYearEnd: '2025-08-31',
  revenueSek: 1_200_000,
  revenueBand: null,
  website: null,
}

function registerAnswers(answer: RegisterLookup) {
  const provider = { name: 'leadster+scb', lookup: vi.fn(async () => answer), search: vi.fn() }
  mocks.provider = provider
  return provider
}

describe('lookupCompanyForAgent', () => {
  const proxy = process.env.TIC_API_PROXY_URL
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.take.mockReturnValue(true)
    delete process.env.TIC_API_PROXY_URL
  })
  afterEach(() => {
    if (proxy === undefined) delete process.env.TIC_API_PROXY_URL
    else process.env.TIC_API_PROXY_URL = proxy
  })

  it('answers from our register in the original shape: name, form, address, F-skatt, moms, a split year', async () => {
    registerAnswers({ status: 'found', company: COMPANY })
    const found = await lookupCompanyForAgent('5560000001', { purpose: 'mcp_lookup', subject: 'key-1' })
    expect(found).toMatchObject({
      companyName: 'Exempelbolaget AB',
      isCeased: false,
      legalEntityType: 'AB',
      address: { street: 'Storgatan 1', postalCode: '111 22', city: 'Stockholm' },
      registration: { fTax: true, vat: true },
      fiscalYear: { startMonthDay: '09-01', endMonthDay: '08-31' },
      registrationDate: Date.parse('2019-05-14T00:00:00Z'),
    })
    expect(mocks.original).not.toHaveBeenCalled()
    expect(mocks.take).toHaveBeenCalledWith('key-1', 'lookup')
  })

  it('a number the register does not know is null, as the original lookup says it', async () => {
    registerAnswers({ status: 'not_found' })
    await expect(lookupCompanyForAgent('5560000001', { subject: 'key-1' })).resolves.toBeNull()
  })

  it('a register that does not answer is never "not known": it throws the original error with its code', async () => {
    registerAnswers({ status: 'unavailable', reason: 'timeout' })
    await expect(lookupCompanyForAgent('5560000001', { subject: 'key-1' })).rejects.toMatchObject({ name: 'TICAPIError', code: 'TIMEOUT' })
  })

  it('too many lookups in a short time are refused before the register is asked', async () => {
    registerAnswers({ status: 'found', company: COMPANY })
    mocks.take.mockReturnValue(false)
    await expect(lookupCompanyForAgent('5560000001', { subject: 'key-1' })).rejects.toMatchObject({ code: 'RATE_LIMIT_EXCEEDED' })
    expect(mocks.provider?.lookup).not.toHaveBeenCalled()
  })

  it('where the original company-data service is set up, or no register is, the original lookup answers', async () => {
    mocks.original.mockResolvedValue(null)
    mocks.provider = null
    await lookupCompanyForAgent('5560000001', { subject: 'key-1' })
    const register = registerAnswers({ status: 'found', company: COMPANY })
    process.env.TIC_API_PROXY_URL = 'http://127.0.0.1:1/tic'
    await lookupCompanyForAgent('5560000001', { subject: 'key-1' })
    expect(mocks.original).toHaveBeenCalledTimes(2)
    expect(register.lookup).not.toHaveBeenCalled()
  })
})
