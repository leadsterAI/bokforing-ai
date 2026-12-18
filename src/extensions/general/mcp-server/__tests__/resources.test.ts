import { describe, it, expect } from 'vitest'
import { createQueuedMockSupabase } from '@/tests/helpers'
import { canonicalResourceUri, dataResources, findCompanyScopedResource, findResource, parseResourceQuery } from '../resources'
import { isSkillUri, skillSlugFromUri, skillUri } from '@/lib/agent-skills/types'

describe('mcp resource registry', () => {
  it('exposes all data resources with required fields', () => {
    expect(dataResources).toHaveLength(13)
    const uris = dataResources.map((r) => r.uri).sort()
    expect(uris).toEqual([
      'bokforing://arkiv/graph',
      'bokforing://arkiv/map',
      'bokforing://arkiv/missing',
      'bokforing://attention',
      'bokforing://booking-templates',
      'bokforing://capabilities',
      'bokforing://chart-of-accounts',
      'bokforing://company/current',
      'bokforing://ledger/context',
      'bokforing://period/active',
      'bokforing://recent-activity',
      'bokforing://reconciliation/summary',
      'bokforing://settings/vat-treatments',
    ])

    for (const r of dataResources) {
      expect(r.name).toBeTruthy()
      expect(r.description.length).toBeGreaterThan(20)
      expect(r.mimeType).toBe('application/json')
      expect(typeof r.read).toBe('function')
    }
  })

  it('matches base URI ignoring query string', () => {
    const r = findResource('bokforing://recent-activity?limit=5')
    expect(r?.uri).toBe('bokforing://recent-activity')
  })

  it('returns null for unknown URI', () => {
    expect(findResource('bokforing://does-not-exist')).toBeNull()
  })

  it('reads an address under the earlier Accounted:// scheme as the same resource', () => {
    expect(canonicalResourceUri('Accounted://ledger/context')).toBe('bokforing://ledger/context')
    expect(canonicalResourceUri('ui://widget/x')).toBe('ui://widget/x')
    expect(findResource('Accounted://recent-activity?limit=5')?.uri).toBe('bokforing://recent-activity')
    expect(findResource('accounted://chart-of-accounts')?.uri).toBe('bokforing://chart-of-accounts')
    const id = '11111111-1111-4111-8111-111111111111'
    for (const scheme of ['bokforing', 'Accounted']) {
      const scoped = findCompanyScopedResource(`${scheme}://company/${id}/period%2Factive`)
      expect(scoped?.companyId).toBe(id)
      expect(scoped?.uri).toBe('bokforing://period/active')
    }
  })

  it('skill URIs: new ones are bokforing://skill/, earlier ones still name their skill', () => {
    expect(skillUri('month-end-close')).toBe('bokforing://skill/month-end-close')
    expect(skillSlugFromUri('bokforing://skill/month-end-close')).toBe('month-end-close')
    expect(skillSlugFromUri('Accounted://skill/swedish-vat%2Fatom')).toBe('swedish-vat/atom')
    expect(isSkillUri('Accounted://skill/x')).toBe(true)
    expect(isSkillUri('bokforing://attention')).toBe(false)
  })

  it('parses query params from URI', () => {
    const q = parseResourceQuery('bokforing://recent-activity?limit=5&offset=10')
    expect(q?.get('limit')).toBe('5')
    expect(q?.get('offset')).toBe('10')
  })

  it('returns undefined when no query', () => {
    expect(parseResourceQuery('bokforing://capabilities')).toBeUndefined()
  })
})

describe('chart-of-accounts resource', () => {
  it('pages past the PostgREST 1000-row cap and reports the full total', async () => {
    const { supabase, enqueue, findCalls } = createQueuedMockSupabase()
    const makeAccount = (n: number) => ({
      account_number: String(n),
      account_name: `Konto ${n}`,
      account_class: Math.floor(n / 1000),
      account_type: 'asset',
      normal_balance: 'debit',
      is_active: true,
      default_vat_code: null,
    })
    // Page 1: exactly PAGE_SIZE class-1 rows; page 2: 290 class-2 rows.
    enqueue({ data: Array.from({ length: 1000 }, (_, i) => makeAccount(1000 + i)) })
    enqueue({ data: Array.from({ length: 290 }, (_, i) => makeAccount(2000 + i)) })

    const r = findResource('bokforing://chart-of-accounts')!
    const result = (await r.read({
      supabase: supabase as never,
      companyId: 'company-1',
      userId: 'user-1',
      scopes: [],
    })) as { total: number; classes: Record<string, { accounts: unknown[] }> }

    expect(result.total).toBe(1290)
    expect(result.classes['1'].accounts).toHaveLength(1000)
    expect(result.classes['2'].accounts).toHaveLength(290)
    // Paging invariant: ordered on the unique account_number, two ranges.
    expect(findCalls('chart_of_accounts', 'order')).toEqual([
      ['account_number', { ascending: true }],
      ['account_number', { ascending: true }],
    ])
    expect(findCalls('chart_of_accounts', 'range')).toEqual([
      [0, 999],
      [1000, 1999],
    ])
  })
})

describe('vat-treatments resource', () => {
  it('returns matrix for all customer types without DB access', async () => {
    const r = findResource('bokforing://settings/vat-treatments')!
    const result = (await r.read({
      // Pure-function resource: no DB calls
      supabase: undefined as never,
      companyId: 'irrelevant',
      userId: 'irrelevant',
      scopes: [],
    })) as {
      treatments: string[]
      by_customer_type: Record<string, unknown>
      individual_services_supplied_abroad: { default_rule: { treatment: string; rate: number; momsRuta: string } }
    }

    expect(result.treatments).toContain('standard_25')
    expect(result.treatments).toContain('reverse_charge')
    expect(Object.keys(result.by_customer_type)).toEqual([
      'individual',
      'swedish_business',
      'eu_business',
      'non_eu_business',
    ])
    // ML 6 kap. 58-59 §§: a private customer outside the EU whose card states it.
    expect(result.individual_services_supplied_abroad.default_rule).toMatchObject({
      treatment: 'export',
      rate: 0,
      momsRuta: '40',
    })
  })
})

describe('capabilities resource: payroll:write', () => {
  type CapabilitiesResult = {
    pays_salaries: boolean
    capabilities: Array<{ tool: string; scope: string; state_blocked: boolean; reason: string | null }>
  }

  async function readPayroll(settings: Record<string, unknown> | null, companyRow: unknown = null) {
    const { supabase, enqueue, findCalls } = createQueuedMockSupabase()
    enqueue({ data: { id: 'period-1', is_closed: false, locked_at: null, opening_balances_set: true, period_end: '2099-12-31' } })
    enqueue({ data: settings })
    enqueue({ data: companyRow })
    const r = findResource('bokforing://capabilities')!
    const result = (await r.read({
      supabase: supabase as never,
      companyId: 'company-1',
      userId: 'user-1',
      scopes: ['payroll:write'],
    })) as CapabilitiesResult
    const payroll = result.capabilities.find((c) => c.tool === 'gnubok_create_salary_run')!
    return { result, payroll, findCalls }
  }

  // Same rule as the dashboard's payroll section (offersPayroll): on by
  // default for a juridisk person, opt-in via pays_salaries for an enskild firma.
  it.each([
    ['aktiebolag', false, false],
    ['aktiebolag', true, false],
    ['ideell_forening', false, false],
    ['ideell_forening', true, false],
    ['enskild_firma', false, true],
    ['enskild_firma', true, false],
  ] as const)('%s with pays_salaries=%s -> blocked=%s', async (entityType, paysSalaries, blocked) => {
    const { result, payroll, findCalls } = await readPayroll({
      bookkeeping_locked_through: null,
      vat_registered: true,
      pays_salaries: paysSalaries,
      entity_type: entityType,
    })
    expect(payroll.scope).toBe('payroll:write')
    expect(payroll.state_blocked).toBe(blocked)
    expect(payroll.reason === null).toBe(!blocked)
    // The raw flag is still reported as stored.
    expect(result.pays_salaries).toBe(paysSalaries)
    // A resolved settings form needs no second read.
    expect(findCalls('companies', 'select')).toHaveLength(0)
  })

  it('falls back to the canonical companies row when settings carry no form', async () => {
    const { payroll, findCalls } = await readPayroll(
      { bookkeeping_locked_through: null, vat_registered: true, pays_salaries: false, entity_type: null },
      { entity_type: 'aktiebolag' },
    )
    expect(findCalls('companies', 'select')).toHaveLength(1)
    expect(payroll.state_blocked).toBe(false)
  })

  it('leaves an unresolvable form to the flag instead of failing the resource', async () => {
    const off = await readPayroll({ bookkeeping_locked_through: null, vat_registered: true, pays_salaries: false, entity_type: null }, null)
    expect(off.payroll.state_blocked).toBe(true)
    const on = await readPayroll({ bookkeeping_locked_through: null, vat_registered: true, pays_salaries: true, entity_type: null }, null)
    expect(on.payroll.state_blocked).toBe(false)
  })

  it('propagates a failed companies read instead of reporting payroll as blocked', async () => {
    const { supabase, enqueue } = createQueuedMockSupabase()
    enqueue({ data: { id: 'period-1', is_closed: false, locked_at: null, opening_balances_set: true, period_end: '2099-12-31' } })
    enqueue({ data: { bookkeeping_locked_through: null, vat_registered: true, pays_salaries: false, entity_type: null } })
    enqueue({ data: null, error: { message: 'connection reset' } })
    const r = findResource('bokforing://capabilities')!
    await expect(r.read({
      supabase: supabase as never,
      companyId: 'company-1',
      userId: 'user-1',
      scopes: ['payroll:write'],
    })).rejects.toThrow('Failed to load company entity type')
  })
})

describe('capabilities and period/active: a failed read is never a blocker or a lock that is not there', () => {
  const TIMEOUT = { message: 'canceling statement due to statement timeout', code: '57014' }
  const ctx = (supabase: unknown) => ({ supabase: supabase as never, companyId: 'company-1', userId: 'user-1', scopes: ['transactions:write' as const] })

  it('capabilities: an unread period is not "no fiscal period covers today"', async () => {
    const { supabase, enqueue } = createQueuedMockSupabase()
    enqueue({ data: null, error: TIMEOUT })
    enqueue({ data: { bookkeeping_locked_through: null, vat_registered: true, pays_salaries: false, entity_type: 'aktiebolag' } })
    await expect(findResource('Accounted://capabilities')!.read(ctx(supabase))).rejects.toThrow(/Failed to read active period/)
  })

  it('capabilities: unread settings do not hide the company lock', async () => {
    const { supabase, enqueue } = createQueuedMockSupabase()
    enqueue({ data: { id: 'period-1', is_closed: false, locked_at: null, opening_balances_set: true, period_end: '2099-12-31' } })
    enqueue({ data: null, error: TIMEOUT })
    await expect(findResource('Accounted://capabilities')!.read(ctx(supabase))).rejects.toThrow(/Failed to read company settings/)
  })

  it('period/active: an unread company lock is not "no company lock"', async () => {
    const { supabase, enqueue } = createQueuedMockSupabase()
    enqueue({ data: { id: 'period-1', name: '2026', is_closed: false, locked_at: null } })
    enqueue({ data: null, error: TIMEOUT })
    await expect(findResource('Accounted://period/active')!.read(ctx(supabase))).rejects.toThrow(/Failed to read company lock/)
  })
})
