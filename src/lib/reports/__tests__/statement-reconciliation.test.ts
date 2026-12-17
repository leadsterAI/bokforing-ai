/**
 * reconcileStatements: the comparison a customer used to do for us.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/reports/trial-balance', () => ({
  generateTrialBalance: vi.fn(),
}))
vi.mock('@/lib/bokslut/tax-provision/tax-adjustment-service', () => ({
  // INK2S 4.9 (lib/bokslut/assets/building-tax-service): no buildings here.
  loadBuildingTaxAdjustment: vi.fn(async () => ({ net: 0, lines: [], warnings: [] })),
  // INK2S 4.17 and 4.18: no buildings or markanläggningar either.
  loadAccumulatedTaxDeductions: vi.fn(async () => ({
    buildings: { amount: 0, assets: [], withoutPlan: [] },
    landImprovements: { amount: 0, assets: [], withoutPlan: [] },
  })),
  loadTaxAdjustmentSnapshot: vi.fn(),
}))

import { generateTrialBalance } from '@/lib/reports/trial-balance'
import { loadTaxAdjustmentSnapshot } from '@/lib/bokslut/tax-provision/tax-adjustment-service'
import { reconcileStatements } from '../statement-reconciliation'
import { CLOSED_ROWS, EXPECTED, rowsForMode, tbRow } from './closed-year-fixture'

const COMPANY_ID = 'company-1'
const PERIOD_ID = 'period-1'

function makeSupabase(isClosed = true) {
  const period = {
    id: PERIOD_ID,
    name: 'Räkenskapsår 2025',
    period_start: '2025-01-01',
    period_end: '2025-12-31',
    is_closed: isClosed,
    closing_entry_id: isClosed ? 'closing-1' : null,
    previous_period_id: null,
  }
  function chain(result: unknown): Record<string, unknown> {
    const c: Record<string, unknown> = {}
    for (const m of ['select', 'eq', 'in', 'gte', 'lte', 'lt', 'neq', 'or', 'order', 'limit', 'contains']) {
      c[m] = () => c
    }
    c.single = async () => result
    c.maybeSingle = async () => result
    c.range = async () => result
    return c
  }
  return {
    from: (table: string) => {
      if (table === 'fiscal_periods') return chain({ data: period, error: null })
      if (table === 'company_settings') {
        return chain({
          data: {
            company_name: 'Testbolaget',
            org_number: '5560000000',
            entity_type: 'aktiebolag',
            address_line1: 'Testgatan 1',
            postal_code: '11122',
            city: 'Stockholm',
            email: 'test@example.com',
          },
          error: null,
        })
      }
      if (table === 'companies') return chain({ data: { entity_type: 'aktiebolag' }, error: null })
      if (table === 'journal_entries') {
        return chain({ data: isClosed ? { status: 'posted' } : null, error: null })
      }
      return chain({ data: [], error: null })
    },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(loadTaxAdjustmentSnapshot).mockResolvedValue(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    { nonDeductibleExpenses: 0, nonTaxableIncome: 0 } as any,
  )
  vi.mocked(generateTrialBalance).mockImplementation(async (_s, _c, _p, opts) => ({
    rows: rowsForMode(opts.closingEntry),
    totalDebit: 0,
    totalCredit: 0,
    isBalanced: true,
  }))
})

describe('reconcileStatements', () => {
  it('reports the ledger, statutory and operational figures side by side', async () => {
    const result = await reconcileStatements(makeSupabase(), COMPANY_ID, PERIOD_ID)

    const byFamily = Object.fromEntries(result.figures.map((f) => [f.family, f]))
    expect(byFamily.ledger.aretsResultat).toBe(EXPECTED.netResult)
    expect(byFamily.statutory.aretsResultat).toBe(EXPECTED.netResult)
    expect(byFamily.statutory.surface).toBe('INK2R (3.26/3.27)')
    // Operational reports before dispositions and tax, and says so.
    expect(byFamily.operational.aretsResultat).toBe(EXPECTED.resultAfterFinancial)
    // Every year-end verifikat is left out, the bokslut's avskrivningar too, and the note says so.
    expect(byFamily.operational.note).toContain('före bokslutets verifikat')
  })

  it('reconciles when the declaration matches the books', async () => {
    const result = await reconcileStatements(makeSupabase(), COMPANY_ID, PERIOD_ID)

    expect(result.disagreements).toEqual([])
    expect(result.isReconciled).toBe(true)
  })

  it('flags the declaration disagreeing with the booked result', async () => {
    // The reported shape: the form reads 0 while 2099 carries the real result.
    vi.mocked(generateTrialBalance).mockImplementation(async (_s, _c, _p, opts) => ({
      rows: opts.closingEntry === 'include' ? CLOSED_ROWS : CLOSED_ROWS,
      totalDebit: 0,
      totalCredit: 0,
      isBalanced: true,
    }))

    const result = await reconcileStatements(makeSupabase(), COMPANY_ID, PERIOD_ID)

    expect(result.isReconciled).toBe(false)
    expect(result.disagreements[0]).toContain('stämmer inte med det fastställda bokslutet')
    // Whole kronor as a person reads them, with the account the result went to.
    expect(result.disagreements[0]).toContain('442\u00a0000\u00a0kr')
    expect(result.disagreements[0]).toContain('på konto 2099')
  })

  it('does not flag an open year, where 2099 is legitimately empty', async () => {
    const result = await reconcileStatements(makeSupabase(false), COMPANY_ID, PERIOD_ID)

    expect(result.isReconciled).toBe(true)
    const ledger = result.figures.find((f) => f.family === 'ledger')
    expect(ledger?.note).toContain('inte stängt')
  })
})

describe('reconcileStatements: a failing generator must not read as reconciled', () => {
  it('surfaces a declaration that could not be generated', async () => {
    // Regression: the old implementation called the generator and caught ANY
    // throw as "wrong entity type", mapping it to a null figure that the
    // comparison then skipped. A real generator bug therefore reported
    // isReconciled: true, the exact opposite of this function's purpose.
    vi.mocked(generateTrialBalance).mockImplementation(async (_s, _c, _p, opts) => {
      if (opts.closingEntry === 'exclude-final') {
        throw new Error(
          'Closed fiscal period is missing closing_entry_id; statutory pre-closing balances cannot be generated safely',
        )
      }
      return { rows: rowsForMode(opts.closingEntry), totalDebit: 0, totalCredit: 0, isBalanced: true }
    })

    const result = await reconcileStatements(makeSupabase(), COMPANY_ID, PERIOD_ID)

    expect(result.isReconciled).toBe(false)
    expect(result.disagreements.some((d) => d.includes('kunde inte genereras'))).toBe(true)
    const statutory = result.figures.find((f) => f.family === 'statutory')
    expect(statutory?.aretsResultat).toBeNull()
    expect(statutory?.note).toContain('closing_entry_id')
  })

  it('reports no statutory figure for an unsupported entity form, without inventing a disagreement', async () => {
    const supabase = {
      from: (table: string) => {
        const chain = (result: unknown): Record<string, unknown> => {
          const c: Record<string, unknown> = {}
          for (const m of ['select', 'eq', 'in', 'gte', 'lte', 'lt', 'neq', 'or', 'order', 'limit', 'contains']) {
            c[m] = () => c
          }
          c.single = async () => result
          c.maybeSingle = async () => result
          c.range = async () => result
          return c
        }
        if (table === 'company_settings') return chain({ data: { entity_type: 'handelsbolag' }, error: null })
        if (table === 'companies') return chain({ data: { entity_type: 'handelsbolag' }, error: null })
        return makeSupabase().from(table)
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any

    const result = await reconcileStatements(supabase, COMPANY_ID, PERIOD_ID)

    const statutory = result.figures.find((f) => f.family === 'statutory')
    expect(statutory?.aretsResultat).toBeNull()
    expect(statutory?.note).toContain('stöds')
    expect(result.isReconciled).toBe(true)
  })
})

describe('reconcileStatements: ekonomisk förening', () => {
  it('reconciles against INK2R like an aktiebolag', async () => {
    const supabase = {
      from: (table: string) => {
        function chain(result: unknown): Record<string, unknown> {
          const c: Record<string, unknown> = {}
          for (const m of ['select', 'eq', 'in', 'gte', 'lte', 'lt', 'neq', 'or', 'order', 'limit', 'contains']) {
            c[m] = () => c
          }
          c.single = async () => result
          c.maybeSingle = async () => result
          c.range = async () => result
          return c
        }
        if (table === 'company_settings') {
          return chain({
            data: {
              company_name: 'Testkooperativet',
              org_number: '7696001234',
              entity_type: 'ekonomisk_forening',
              address_line1: 'Testgatan 1',
              postal_code: '11122',
              city: 'Stockholm',
              email: 'test@example.com',
            },
            error: null,
          })
        }
        if (table === 'companies') return chain({ data: { entity_type: 'ekonomisk_forening' }, error: null })
        return makeSupabase().from(table)
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any

    const result = await reconcileStatements(supabase, COMPANY_ID, PERIOD_ID)

    const statutory = result.figures.find((f) => f.family === 'statutory')
    expect(statutory?.surface).toBe('INK2R (3.26/3.27)')
    // The surface alone is also emitted when INK2 generation throws (with a
    // null amount and a disagreement), so require the declaration itself.
    expect(statutory?.aretsResultat).not.toBeNull()
    expect(result.isReconciled).toBe(true)
  })
})

describe('reconcileStatements: entity-type resolution must not fail silently', () => {
  it('throws when the companies lookup genuinely fails', async () => {
    // Regression: resolveEntityType ignored both queries' error, so a DB
    // failure returned null, landed in the unsupported-form branch and
    // reported isReconciled: true. That is the same silent-false-reconciled
    // bug the surrounding refactor exists to close, one level down.
    const chain = (result: unknown): Record<string, unknown> => {
      const c: Record<string, unknown> = {}
      for (const m of ['select', 'eq', 'in', 'gte', 'lte', 'lt', 'neq', 'or', 'order', 'limit', 'contains']) {
        c[m] = () => c
      }
      c.single = async () => result
      c.maybeSingle = async () => result
      c.range = async () => result
      return c
    }
    const supabase = {
      from: (table: string) => {
        if (table === 'company_settings') return chain({ data: null, error: { message: 'no rows' } })
        if (table === 'companies') return chain({ data: null, error: { message: 'permission denied' } })
        return makeSupabase().from(table)
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any

    await expect(reconcileStatements(supabase, COMPANY_ID, PERIOD_ID)).rejects.toThrow(
      /Failed to resolve entity type: permission denied/,
    )
  })

  it('still tolerates a missing company_settings row', async () => {
    // .single() errors on zero rows and many companies have no settings row,
    // so that specific failure must fall through to companies, not throw.
    const chain = (result: unknown): Record<string, unknown> => {
      const c: Record<string, unknown> = {}
      for (const m of ['select', 'eq', 'in', 'gte', 'lte', 'lt', 'neq', 'or', 'order', 'limit', 'contains']) {
        c[m] = () => c
      }
      c.single = async () => result
      c.maybeSingle = async () => result
      c.range = async () => result
      return c
    }
    const base = makeSupabase()
    const supabase = {
      from: (table: string) => {
        if (table === 'company_settings') return chain({ data: null, error: { message: 'no rows' } })
        return base.from(table)
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any

    const result = await reconcileStatements(supabase, COMPANY_ID, PERIOD_ID)
    const statutory = result.figures.find((f) => f.family === 'statutory')
    expect(statutory?.surface).toBe('INK2R (3.26/3.27)')
  })
})

describe('reconcileStatements: enskild firma', () => {
  // An enskild firma's year-end closes the result straight into 2010 (Dr 8999
  // / Cr 2010), and 2010 also carries the owner's capital. Reading 2099 found
  // 0 and told every owner "Deklarationen stämmer inte med det fastställda
  // bokslutet" (seen 16 Dec 2026 on a real bokslut, test-12).
  const BEFORE_CLOSE = [
    tbRow('1930', 'Företagskonto', 438_207),
    tbRow('2010', 'Eget kapital', -92_500),
    tbRow('2012', 'Avräknad skatt och avgifter', 108_000),
    tbRow('2013', 'Övriga egna uttag', 240_000),
    tbRow('2018', 'Övriga egna insättningar', -10_000),
    tbRow('2650', 'Redovisningskonto för moms', -137_070.4),
    tbRow('3041', 'Försäljning tjänster inom Sverige, 25 % moms', -570_000),
    tbRow('5410', 'Förbrukningsinventarier', 11_992),
    tbRow('5420', 'Programvaror', 4_800),
    tbRow('5810', 'Biljetter', 1_250),
    tbRow('6110', 'Kontorsmateriel', 796),
    tbRow('6212', 'Mobiltelefon', 3_830.4),
    tbRow('6570', 'Bankkostnader', 780),
    tbRow('8310', 'Ränteintäkter från omsättningstillgångar', -85),
  ]
  const CLOSED = [
    ...BEFORE_CLOSE.map((row) => (row.account_number === '2010' ? tbRow('2010', 'Eget kapital', -639_136.6) : row)),
    tbRow('8999', 'Årets resultat', 546_636.6),
  ]

  function efSupabase() {
    return {
      from: (table: string) => {
        const chain = (result: unknown): Record<string, unknown> => {
          const c: Record<string, unknown> = {}
          for (const m of ['select', 'eq', 'in', 'gte', 'lte', 'lt', 'neq', 'or', 'order', 'limit', 'contains']) {
            c[m] = () => c
          }
          c.single = async () => result
          c.maybeSingle = async () => result
          c.range = async () => result
          return c
        }
        if (table === 'company_settings') {
          return chain({
            data: { company_name: 'Testfirman', org_number: '7707071234', entity_type: 'enskild_firma' },
            error: null,
          })
        }
        if (table === 'companies') return chain({ data: { entity_type: 'enskild_firma', org_number: '7707071234' }, error: null })
        return makeSupabase().from(table)
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any
  }

  it('reads the booked result off the closing entry into 2010, and agrees with the NE-bilaga', async () => {
    vi.mocked(generateTrialBalance).mockImplementation(async (_s, _c, _p, opts) => ({
      rows: opts.closingEntry === 'include' ? CLOSED : BEFORE_CLOSE,
      totalDebit: 0,
      totalCredit: 0,
      isBalanced: true,
    }))

    const result = await reconcileStatements(efSupabase(), COMPANY_ID, PERIOD_ID)

    const ledger = result.figures.find((f) => f.family === 'ledger')
    expect(ledger?.surface).toBe('Bokfört resultat (konto 2010)')
    expect(ledger?.aretsResultat).toBe(546_636)
    const statutory = result.figures.find((f) => f.family === 'statutory')
    expect(statutory?.surface).toBe('NE-bilaga (R11)')
    expect(statutory?.aretsResultat).not.toBeNull()
    expect(result.disagreements).toEqual([])
    expect(result.isReconciled).toBe(true)
  })

  it('still flags an NE-bilaga that disagrees with what the closing entry booked', async () => {
    // The closing entry booked half the result: a real disagreement.
    const HALF = [
      ...BEFORE_CLOSE.map((row) => (row.account_number === '2010' ? tbRow('2010', 'Eget kapital', -365_818.3) : row)),
      tbRow('8999', 'Årets resultat', 273_318.3),
    ]
    vi.mocked(generateTrialBalance).mockImplementation(async (_s, _c, _p, opts) => ({
      rows: opts.closingEntry === 'include' ? HALF : BEFORE_CLOSE,
      totalDebit: 0,
      totalCredit: 0,
      isBalanced: true,
    }))

    const result = await reconcileStatements(efSupabase(), COMPANY_ID, PERIOD_ID)

    expect(result.isReconciled).toBe(false)
    expect(result.disagreements[0]).toContain('273\u00a0318\u00a0kr på konto 2010')
  })
})
