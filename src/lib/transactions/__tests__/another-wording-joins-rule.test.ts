/**
 * bokföring.ai (order F item 19): a new bank wording of a counterparty the
 * company already has a rule for finds that rule, and a booking of it with
 * the same accounts joins the rule instead of starting a second one for the
 * same company. The landlord learned as "fastighets kvarnen" (from
 * "Fastighets AB Kvarnen") is paid with "BG-BET.VIA INTERNET 5566-7786
 * FASTIGHETSAKTIEBOLAGET KVARNEN I VÄSTRA GÖTALAND".
 */
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { createQueuedMockSupabase, createRowsMockSupabase, makeCategorizationTemplate, makeTransaction } from '@/tests/helpers'
import { calculateConfidence, findCounterpartyTemplate, matchingKey, normalizeCounterpartyName, unlearnCounterpartyTemplate, upsertCounterpartyTemplate } from '@/lib/bookkeeping/counterparty-templates'
import type { MappingResult } from '@/types'
import type { CategorizationTemplate } from '@/types'
import { learnFromBankLink } from '../link-learning'

const COMPANY = 'company-1'
const KVARNEN_GIRO = 'BG-BET.VIA INTERNET 5566-7786 FASTIGHETSAKTIEBOLAGET KVARNEN I VÄSTRA GÖTALAND'

describe('the matcher reads a key without the bank wording', () => {
  it('leaves out method words, a reference and a legal form written into the name', () => {
    expect(matchingKey(normalizeCounterpartyName(KVARNEN_GIRO))).toBe('fastighets kvarnen i västra götaland')
    expect(matchingKey(normalizeCounterpartyName('Autogiro TELIA SVERIGE AB AVTALSNUMMER 88123456789'))).toBe('telia sverige')
    expect(matchingKey('aktiebolaget svenska hem')).toBe('svenska hem')
    expect(matchingKey('fastighets kvarnen')).toBe('fastighets kvarnen')
  })

  it('keeps one word, and a word that only starts like a legal form', () => {
    expect(matchingKey('aktiebolaget')).toBe('aktiebolaget')
    expect(matchingKey('bolaget kvarnen')).toBe('bolaget kvarnen')
    expect(matchingKey('betalning')).toBe('betalning')
  })
})

describe('a new wording finds the rule the company has', () => {
  const rules = [
    makeCategorizationTemplate({ id: 't-kvarnen', counterparty_name: 'fastighets kvarnen', occurrence_count: 2, confidence: 0.6, counterparty_aliases: ['fastighets ab kvarnen'] }),
    makeCategorizationTemplate({ id: 't-telia', counterparty_name: 'telia sverige', occurrence_count: 2, confidence: 0.6, counterparty_aliases: ['telia sverige ab'] }),
  ]
  const match = async (text: string) => {
    const { supabase, enqueue } = createQueuedMockSupabase()
    enqueue({ data: rules })
    const tx = makeTransaction({ merchant_name: null, description: text, original_description: text, amount: -100 })
    return findCounterpartyTemplate(supabase as never, COMPANY, tx)
  }

  it('the landlord paid by bankgiro', async () => {
    expect((await match(KVARNEN_GIRO))?.template.id).toBe('t-kvarnen')
  })

  it('the phone company with an agreement number', async () => {
    const found = await match('Autogiro TELIA SVERIGE AB AVTALSNUMMER 88123456789')
    expect(found?.template.id).toBe('t-telia')
    expect(found?.matchMethod).toBe('exact_normalized')
  })

  it('but not another company that shares a word', async () => {
    expect(await match('Fastighetsbolaget Kvarnberget AB')).toBeNull()
  })
})

describe('the reading never widens a match to another company (a review of this change)', () => {
  const matchWith = async (rules: ReturnType<typeof makeCategorizationTemplate>[], text: string, amount = -500) => {
    const { supabase, enqueue } = createQueuedMockSupabase()
    enqueue({ data: rules })
    const tx = makeTransaction({ merchant_name: null, description: text, original_description: text, amount })
    return findCounterpartyTemplate(supabase as never, COMPANY, tx)
  }
  const rule = (id: string, name: string, count: number) =>
    makeCategorizationTemplate({ id, counterparty_name: name, occurrence_count: count, confidence: 0.6, counterparty_aliases: [] })

  it('a rule keyed by the reading itself comes before one read the same', async () => {
    const found = await matchWith([rule('t-anna', 'anna', 1), rule('t-ins-anna', 'insättning anna', 9)], 'Överföring Anna')
    expect(found?.template.id).toBe('t-anna')
  })

  it('a reading of one word is no match for a rule keyed otherwise', async () => {
    expect(await matchWith([rule('t-ins-anna', 'insättning anna', 9)], 'Överföring Anna')).toBeNull()
  })

  it('no fuzzy match on the reading', async () => {
    expect(await matchWith([rule('t-hanna', 'hanna', 5)], 'Överföring Anna')).toBeNull()
    expect(await matchWith([rule('t-eric', 'eric', 5)], 'Swish betalning ERIK')).toBeNull()
  })

  it('a legal form split out of a word does not make a kind-of-firm word or a place a name', async () => {
    const giro = rule('t-giro', normalizeCounterpartyName(KVARNEN_GIRO), 2)
    expect(await matchWith([giro], 'Fastighets AB Västra')).toBeNull()
    expect(await matchWith([rule('t-ab-kvarnen', 'aktiebolaget kvarnen', 3)], 'Restaurang Kvarnen')).toBeNull()
  })
})

type Row = Record<string, unknown>
let writes: { table: string; method: string; row: unknown }[]
beforeEach(() => {
  writes = []
})

const RENT_LINES = [
  { id: 'l1', journal_entry_id: 'je-1', account_number: '5010', debit_amount: 2750, credit_amount: 0, currency: 'SEK', amount_in_currency: null },
  { id: 'l2', journal_entry_id: 'je-1', account_number: '1930', debit_amount: 0, credit_amount: 2750, currency: 'SEK', amount_in_currency: null },
]

function world(templates: Row[], lines: Row[] = RENT_LINES) {
  return createRowsMockSupabase(
    {
      transactions: [
        {
          id: 'tx-1', company_id: COMPANY, date: '2026-12-22', amount: -2750, currency: 'SEK',
          merchant_name: null, original_description: KVARNEN_GIRO, description: KVARNEN_GIRO,
          counterparty_account: null, cash_account_id: null, journal_entry_id: 'je-1',
          reconciliation_method: 'manual', invoice_id: null, supplier_invoice_id: null, transaction_voucher_links: [],
        },
      ],
      journal_entries: [{ id: 'je-1', company_id: COMPANY, status: 'posted', source_type: 'manual' }],
      journal_entry_lines: lines,
      transaction_voucher_links: [],
      categorization_templates: templates,
      invoices: [],
      invoice_payments: [],
      supplier_invoices: [],
      supplier_invoice_payments: [],
    },
    writes,
  ).supabase
}

const landlord = (overrides: Row = {}): Row => ({
  id: 'tpl-kvarnen', company_id: COMPANY, counterparty_name: 'fastighets kvarnen', counterparty_aliases: ['fastighets ab kvarnen'],
  debit_account: '5010', credit_account: '1930', vat_treatment: null, vat_account: null, line_pattern: null,
  occurrence_count: 2, confidence: 0.6, corrections: 0, source: 'user_approved', is_active: true, mode: 'propose',
  ...overrides,
})

describe('booked from the booking screen', () => {
  const templateWrites = () => writes.filter((w) => w.table === 'categorization_templates')

  it('as the rule books it: the rule takes the new wording, no second rule', async () => {
    const result = await learnFromBankLink(world([landlord()]) as never, COMPANY, { transactionId: 'tx-1', journalEntryId: 'je-1' }, 'explicit')

    expect(result).toEqual({ outcome: 'learned' })
    expect(templateWrites()).toHaveLength(1)
    expect(templateWrites()[0].method).toBe('update')
    expect(templateWrites()[0].row).toMatchObject({ occurrence_count: 3 })
    const aliases = (templateWrites()[0].row as { counterparty_aliases: string[] }).counterparty_aliases
    expect(aliases).toContain(normalizeCounterpartyName(KVARNEN_GIRO))
    expect(aliases).toContain(KVARNEN_GIRO.toLowerCase())
    expect(templateWrites()[0].row).not.toHaveProperty('counterparty_name')
  })

  it('when the rule of the text itself was removed, the active rule of the counterparty takes the booking', async () => {
    const removed: Row = {
      ...landlord(), id: 'tpl-removed', counterparty_name: normalizeCounterpartyName(KVARNEN_GIRO),
      counterparty_aliases: [KVARNEN_GIRO.toLowerCase()], occurrence_count: 1, is_active: false, mode: 'paused',
    }
    await learnFromBankLink(world([landlord(), removed]) as never, COMPANY, { transactionId: 'tx-1', journalEntryId: 'je-1' }, 'explicit')

    expect(templateWrites()).toHaveLength(1)
    expect(templateWrites()[0]).toMatchObject({ method: 'update', row: { occurrence_count: 3 } })
    expect((templateWrites()[0].row as { counterparty_aliases: string[] }).counterparty_aliases).toContain('fastighets ab kvarnen')
  })

  it('with moms the rule does not book: a rule of its own, the landlord rule untouched', async () => {
    const lines = [
      { id: 'l1', journal_entry_id: 'je-1', account_number: '5010', debit_amount: 2200, credit_amount: 0, currency: 'SEK', amount_in_currency: null },
      { id: 'l3', journal_entry_id: 'je-1', account_number: '2640', debit_amount: 550, credit_amount: 0, currency: 'SEK', amount_in_currency: null },
      { id: 'l2', journal_entry_id: 'je-1', account_number: '1930', debit_amount: 0, credit_amount: 2750, currency: 'SEK', amount_in_currency: null },
    ]
    await learnFromBankLink(world([landlord()], lines) as never, COMPANY, { transactionId: 'tx-1', journalEntryId: 'je-1' }, 'explicit')

    expect(templateWrites()).toHaveLength(1)
    expect(templateWrites()[0]).toMatchObject({ method: 'insert', row: { counterparty_name: normalizeCounterpartyName(KVARNEN_GIRO) } })
  })

  it('on other accounts: a rule of its own, the landlord rule untouched', async () => {
    await learnFromBankLink(world([landlord({ debit_account: '5020' })]) as never, COMPANY, { transactionId: 'tx-1', journalEntryId: 'je-1' }, 'explicit')

    expect(templateWrites()).toHaveLength(1)
    expect(templateWrites()[0]).toMatchObject({
      method: 'insert',
      row: { counterparty_name: normalizeCounterpartyName(KVARNEN_GIRO), debit_account: '5010' },
    })
  })
})

describe('undoing a booking that joined a rule', () => {
  /** A categorization_templates table over fixed rows: eq filters, an alias filter, and the updates it gets. */
  function table(rows: CategorizationTemplate[]) {
    const updates: Array<{ payload: Record<string, unknown>; filters: Record<string, unknown> }> = []
    const from = vi.fn(() => {
      const filters: Record<string, unknown> = {}
      let alias: string | null = null
      const matching = () =>
        rows.filter((r) =>
          Object.entries(filters).every(([col, val]) => (r as unknown as Record<string, unknown>)[col] === val) &&
          (alias === null || (r.counterparty_aliases ?? []).includes(alias)),
        )
      const chain = {
        select: () => chain,
        eq: (col: string, val: unknown) => {
          filters[col] = val
          return chain
        },
        contains: (_col: string, val: string[]) => {
          alias = val[0] ?? null
          return chain
        },
        order: () => chain,
        limit: () => chain,
        maybeSingle: async () => ({ data: matching()[0] ?? null, error: null }),
        update: (payload: Record<string, unknown>) => {
          const updateFilters: Record<string, unknown> = {}
          const updateChain = {
            eq: (col: string, val: unknown) => {
              updateFilters[col] = val
              return updateChain
            },
            then: (resolve: (v: { error: null }) => void) => {
              updates.push({ payload, filters: updateFilters })
              resolve({ error: null })
            },
          }
          return updateChain
        },
      }
      return chain
    })
    return { supabase: { from } as never, updates }
  }

  it('takes it back from the active rule it joined, not the removed rule of its own text', async () => {
    const key = normalizeCounterpartyName(KVARNEN_GIRO)
    const active = makeCategorizationTemplate({
      id: 'tpl-kvarnen', counterparty_name: 'fastighets kvarnen', counterparty_aliases: ['fastighets ab kvarnen', key, KVARNEN_GIRO.toLowerCase()],
      debit_account: '5010', credit_account: '1930', vat_treatment: null, vat_account: null, occurrence_count: 3, is_active: true, mode: 'propose',
    })
    const removed = makeCategorizationTemplate({
      id: 'tpl-removed', counterparty_name: key, counterparty_aliases: [KVARNEN_GIRO.toLowerCase()],
      debit_account: '5010', credit_account: '1930', vat_treatment: null, vat_account: null, occurrence_count: 1, is_active: false, mode: 'paused',
    })
    const t = table([removed, active])
    const bankLine = makeTransaction({ merchant_name: null, description: KVARNEN_GIRO, original_description: KVARNEN_GIRO })
    const lines = [
      { account_number: '5010', debit_amount: 2750, credit_amount: 0 },
      { account_number: '1930', debit_amount: 0, credit_amount: 2750 },
    ]

    const outcome = await unlearnCounterpartyTemplate(t.supabase, COMPANY, bankLine, lines)

    expect(outcome).toBe('decremented')
    expect(t.updates).toHaveLength(1)
    expect(t.updates[0].filters).toMatchObject({ id: 'tpl-kvarnen' })
    expect(t.updates[0].payload).toEqual({ occurrence_count: 2, confidence: calculateConfidence(2) })
  })
})

describe('booked through categorize (Att göra, agents, the API)', () => {
  const rent: MappingResult = {
    rule: null,
    debit_account: '5010',
    credit_account: '1930',
    risk_level: 'NONE',
    confidence: 0.9,
    requires_review: false,
    default_private: false,
    vat_lines: [],
    description: KVARNEN_GIRO,
  }
  const giroRow = () =>
    makeTransaction({ id: 'tx-giro', merchant_name: null, description: KVARNEN_GIRO, original_description: KVARNEN_GIRO, amount: -2750, date: '2026-12-22' })

  it('joins the landlord rule as one more booking, with the new wording as an alias', async () => {
    const supabase = createRowsMockSupabase({ categorization_templates: [landlord()] }, writes).supabase
    await upsertCounterpartyTemplate(supabase as never, COMPANY, giroRow(), rent, 'user_approved')

    const templateWrites = writes.filter((w) => w.table === 'categorization_templates')
    expect(templateWrites).toHaveLength(1)
    expect(templateWrites[0]).toMatchObject({ method: 'update', row: { occurrence_count: 3 } })
    expect((templateWrites[0].row as { counterparty_aliases: string[] }).counterparty_aliases).toContain(normalizeCounterpartyName(KVARNEN_GIRO))
  })

  it('a booking with moms the rule does not book teaches a rule of its own', async () => {
    const supabase = createRowsMockSupabase({ categorization_templates: [landlord()] }, writes).supabase
    const withVat: MappingResult = { ...rent, debit_account: '5010', vat_lines: [{ account_number: '2640', debit_amount: 550, credit_amount: 0, description: 'Ingående moms' }] }
    await upsertCounterpartyTemplate(supabase as never, COMPANY, giroRow(), withVat, 'user_approved')

    const templateWrites = writes.filter((w) => w.table === 'categorization_templates')
    expect(templateWrites).toHaveLength(1)
    expect(templateWrites[0]).toMatchObject({ method: 'insert', row: { counterparty_name: normalizeCounterpartyName(KVARNEN_GIRO) } })
  })
})
