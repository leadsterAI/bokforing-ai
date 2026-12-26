import { describe, expect, it } from 'vitest'
import sv from '@/messages/sv.json'
import { GROUP_COUNT_WORDS, subjectLine, waitingLines, type WaitingRow } from '../waiting-list'

const NOW = new Date('2026-12-26T12:00:00Z')
let n = 0
/** The lines with their hard spaces (kronor are written with them) as plain ones. */
const said = (rows: readonly WaitingRow[]) => waitingLines(rows, NOW).map((line) => ({ ...line, say: line.say.replace(/[\u00a0\u202f]/g, ' ') }))

function bankRow(title: string, amount: number, date: string, category = 'expense_consumables'): WaitingRow {
  n += 1
  return {
    id: `op-${n}`,
    operation_type: 'categorize_transaction',
    title: `Kategorisera: ${title} -${amount} SEK`,
    preview_data: {
      date,
      amount,
      currency: 'SEK',
      category,
      lines: [
        { description: title, debit_amount: amount, credit_amount: 0, account_number: '5460' },
        { description: title, debit_amount: 0, credit_amount: amount, account_number: '1930' },
      ],
    },
    params: { category, transaction_id: `tx-${n}` },
    risk_level: 'low',
    actor_type: 'api_key',
    created_at: `2026-12-26T10:00:${String(n).padStart(2, '0')}Z`,
  }
}

describe('waitingLines: the one list a "gör nästa" ends with', () => {
  it('says the same seller booked the same way as one line, in the place of the first, with every id', () => {
    const a = bankRow('Telia Sverige AB', 499, '2026-10-03')
    const b = bankRow('Clas Ohlson', 1200, '2026-10-05')
    const c = bankRow('Telia Sverige AB', 499, '2026-11-03')
    const d = bankRow('Telia Sverige AB', 501, '2026-12-03')
    const lines = said([a, b, c, d])
    expect(lines.map((line) => line.say)).toEqual(['Telia Sverige AB, 3 betalningar, 1 499 kr', 'Clas Ohlson, 5 oktober, 1 200 kr'])
    expect(lines[0].operation_ids).toEqual([a.id, c.id, d.id])
    expect(lines[0].alone).toBeUndefined()
  })

  it('counts trips as trips', () => {
    const lines = said([bankRow('Uber', 120, '2026-12-01', 'expense_travel'), bankRow('Uber', 80, '2026-12-02', 'expense_travel')])
    expect(lines.map((line) => line.say)).toEqual(['Uber, 2 resor, 200 kr'])
  })

  it('keeps one that cannot be undone, and the app\'s own question, each by itself', () => {
    const high: WaitingRow = { ...bankRow('Telia Sverige AB', 499, '2026-10-03'), risk_level: 'high' }
    const plain = bankRow('Telia Sverige AB', 499, '2026-11-03')
    const rule: WaitingRow = {
      id: 'rule-1',
      operation_type: 'create_grant',
      title: 'Ska Telia Sverige AB bokföras av sig själv från och med nu, upp till 600 kr?',
      preview_data: { counterparty: 'Telia Sverige AB' },
      params: {},
      risk_level: 'high',
      actor_type: 'system',
      created_at: '2026-12-26T11:00:00Z',
    }
    const lines = said([high, plain, rule])
    expect(lines).toEqual([
      { say: 'Telia Sverige AB, 3 oktober, 499 kr', operation_ids: [high.id], kind: 'categorize_transaction', alone: true, final: true },
      { say: 'Telia Sverige AB, 3 november, 499 kr', operation_ids: [plain.id], kind: 'categorize_transaction' },
      { say: rule.title, operation_ids: ['rule-1'], kind: 'create_grant', in_app: true, question: true },
    ])
  })

  it('keeps a proposal with a warning, or one only the person approves, by itself and says why', () => {
    const warned: WaitingRow = {
      ...bankRow('Telia Sverige AB', 499, '2025-02-03'),
      preview_data: { ...(bankRow('Telia Sverige AB', 499, '2025-02-03').preview_data as object), compliance_warning: 'Momsen för januari–mars 2025 är redan deklarerad.' },
    }
    const plain = bankRow('Telia Sverige AB', 499, '2025-03-03')
    const second = bankRow('Telia Sverige AB', 499, '2025-04-03')
    const supplierPayee: WaitingRow = { ...bankRow('Leverantören AB', 1000, '2025-04-04'), operation_type: 'confirm_supplier_payee', title: 'Bekräfta mottagare: Leverantören AB' }
    const lines = said([warned, plain, second, supplierPayee])
    expect(lines[0]).toMatchObject({ operation_ids: [warned.id], alone: true, note: 'Momsen för januari–mars 2025 är redan deklarerad.' })
    expect(lines[1]).toMatchObject({ operation_ids: [plain.id, second.id] })
    expect(lines[1].alone).toBeUndefined()
    expect(lines[2]).toMatchObject({ operation_ids: [supplierPayee.id], alone: true, in_app: true })
  })

  it('names new customers by kind, whoever each is', () => {
    const customer = (name: string): WaitingRow => {
      n += 1
      return { id: `c-${n}`, operation_type: 'create_customer', title: `Ny kund: ${name}`, preview_data: { name }, params: { name }, risk_level: 'low', actor_type: 'api_key', created_at: `2026-12-26T09:00:${String(n).padStart(2, '0')}Z` }
    }
    const lines = said(['Provkund Ett AB', 'Provkund Två AB', 'Provkund Tre AB', 'Provkund Fyra AB', 'Provkund Fem AB'].map(customer))
    expect(lines.map((line) => line.say)).toEqual(['5 nya kunder: Provkund Ett AB, Provkund Två AB, Provkund Tre AB och 2 till'])
    expect(lines[0].operation_ids).toHaveLength(5)
  })

  it('says a proposal about no one by what it is about, in Att godkänna\'s words', () => {
    const mark: WaitingRow = {
      id: 'mark-1',
      operation_type: 'mark_no_document_required',
      title: 'Inget underlag krävs för 13 verifikat',
      preview_data: { would_exempt: 13, reason: 'Kontoutdraget' },
      params: { journal_entry_ids: [], reason: 'Kontoutdraget' },
      risk_level: 'low',
      actor_type: 'api_key',
      created_at: '2026-12-26T12:00:00Z',
    }
    expect(said([mark]).map((line) => line.say)).toEqual(['Inget kvitto behövs för 13 bokningar (Kontoutdraget)'])
    // A sign-off names its account by the title's values.
    const signoff: WaitingRow = {
      ...mark,
      id: 'sign-1',
      operation_type: 'reconciliation_signoff',
      title: 'Markera Aktiekapital (2081) som avstämt t.o.m. 2025-12-31',
      title_i18n: { key: 'reconciliation_signoff', values: ['Aktiekapital (2081)', '2025-12-31'] },
      preview_data: { account_key: 'manual:2081', through_date: '2025-12-31', unexplained_difference: 0 },
      params: { account_key: 'manual:2081', through_date: '2025-12-31' },
    }
    expect(said([signoff]).map((line) => line.say)).toEqual(['Aktiekapital, stämmer till och med 31 december 2025'])
    const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ')
    expect(plain(subjectLine({ kind: 'vat', start: '2025-01-01', end: '2025-03-31', net: 4250 }, NOW))).toMatch(/^Momsen för .+, 4 250 kr att betala till Skatteverket$/)
    expect(plain(subjectLine({ kind: 'year_end', start: '2025-01-01', end: '2025-12-31', result: 120000 }, NOW))).toMatch(/^Bokslut för .+, året stängs, vinst 120 000 kr$/)
    // The heads are the approve page's own.
    const words = (sv as unknown as { pending: { plain_subject: Record<string, string> } }).pending.plain_subject
    expect(words.vat).toBe('Momsen för {period}')
    expect(words.year_end).toBe('Bokslut för {period}')
    expect(words.salary).toBe('Lön för {period}')
    expect(words.agi).toBe('Arbetsgivardeklaration för {period}')
    expect(words.vat_filed).toBe('Momsdeklarationen för {period}')
    expect(words.depreciation).toBe('Värdeminskning för {period}')
    expect(words.no_receipt).toContain('other {Inget kvitto behövs för # bokningar}')
  })

  it('counts with the words Att godkänna uses', () => {
    const groupCount = (sv as unknown as { pending: { group_count: string } }).pending.group_count
    for (const [kind, word] of Object.entries(GROUP_COUNT_WORDS)) expect(groupCount).toContain(`${kind} {{count} ${word}}`)
    expect(groupCount).toContain('other {{count} förslag}')
  })
})
