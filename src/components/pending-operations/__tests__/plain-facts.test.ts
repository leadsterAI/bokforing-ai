import { describe, expect, it } from 'vitest'
import { moneyLinesAmount, plainFactsOf, readableBankName, spokenDate, titleName, withoutBookWords } from '../plain-facts'
import { headlineAmount, movedAmount } from '../review-model'

type Op = Parameters<typeof plainFactsOf>[0]
const op = (fields: Partial<Op>): Op => ({ operation_type: 'categorize_transaction', preview_data: {}, params: {}, ...fields })

// A service bought from abroad for 4,00 EUR, paid with 46 kr: the moms is
// booked as two pairs of rows, so the debit and the credit sums are 103,50.
const REVERSE_CHARGE_LINES = [
  { account_number: '2645', debit_amount: 11.5, credit_amount: 0 },
  { account_number: '2614', debit_amount: 0, credit_amount: 11.5 },
  { account_number: '4535', debit_amount: 46, credit_amount: 0 },
  { account_number: '4598', debit_amount: 0, credit_amount: 46 },
  { account_number: '5420', debit_amount: 46, credit_amount: 0 },
  { account_number: '1930', debit_amount: 0, credit_amount: 46 },
]

describe('readableBankName: a bank text as a name a person reads', () => {
  it('leaves out the payment words, the card date and the shop number', () => {
    expect(readableBankName('Kortköp 221220 CLAS OHLSON 112 GÖTEBORG KUNGSGATAN')).toBe('Clas Ohlson')
    expect(readableBankName('BG-BET.VIA INTERNET 5566-7786 FASTIGHETSAKTIEBOLAGET KVARNEN I VÄSTRA GÖTALAND')).toBe(
      'Fastighetsaktiebolaget Kvarnen i Västra Götaland',
    )
    expect(readableBankName('Autogiro TELIA SVERIGE AB AVTALSNUMMER 88123456789')).toBe('Telia Sverige AB')
  })

  it('keeps the short capital names as they are written, and small words small', () => {
    expect(readableBankName('Kortköp 241220 SJ AB')).toBe('SJ AB')
    expect(readableBankName('Kortköp 241220 ICA SUPERMARKET GÖTEBORG')).toBe('ICA Supermarket Göteborg')
    expect(readableBankName('Kortköp 241220 OKQ8 KUNGSBACKA')).toBe('OKQ8 Kungsbacka')
    expect(readableBankName('Kortköp 241220 H&M GÖTEBORG')).toBe('H&M Göteborg')
    expect(readableBankName('Kortköp 241220 JULA GÖTEBORG')).toBe('Jula Göteborg')
  })

  it('writes a company form from abroad its own way', () => {
    expect(readableBankName('Kortköp 261226 SERVERHALL EUROPA GMBH')).toBe('Serverhall Europa GmbH')
    expect(readableBankName('Kortköp 261226 NORDISK DESIGN APS')).toBe('Nordisk Design ApS')
  })

  it("keeps a name the bank wrote in mixed case as it stands", () => {
    expect(readableBankName('Serverhall Europa GmbH')).toBe('Serverhall Europa GmbH')
    expect(readableBankName('Svea Material AB')).toBe('Svea Material AB')
  })

  it('names the seller of a card text with a star, and leaves out a long reference number', () => {
    expect(readableBankName('Kortköp UBER *TRIP')).toBe('Uber')
    expect(readableBankName('Kortköp 251220 UBER*EATS')).toBe('Uber')
    expect(readableBankName('Kortköp PAYPAL *SPOTIFY')).toBe('Spotify')
    expect(readableBankName('Skatteverket 16 5599900056')).toBe('Skatteverket')
    expect(readableBankName('BG KUNDBETALNING RINGVÄG BYGG AB')).toBe('Ringväg Bygg AB')
    expect(readableBankName('Bg Kundbetalning Ringväg Bygg AB')).toBe('Ringväg Bygg AB')
    // A short number is part of the name.
    expect(readableBankName('Kanal 5')).toBe('Kanal 5')
    expect(readableBankName('Kortköp 241220 LAGER 157')).toBe('Lager 157')
  })

  it('names a seller written as a web address by its name, not its address', () => {
    expect(readableBankName('Kortköp 251226 GODADDY.COM')).toBe('Godaddy')
    expect(readableBankName('GODADDY.COM 4803505000')).toBe('Godaddy')
    expect(readableBankName('APPLE.COM/BILL')).toBe('Apple')
    expect(readableBankName('discovercars.com')).toBe('Discovercars')
    expect(readableBankName('ZOOM.US 888-799-9666')).toBe('Zoom')
    expect(readableBankName('WWW.NETFLIX.COM')).toBe('Netflix')
    // Not an address: the giro words still go.
    expect(readableBankName('BG-BET.VIA INTERNET 5566-7786 TELIA SVERIGE AB')).toBe('Telia Sverige AB')
  })

  it('leaves out a long code of letters and digits after the name', () => {
    expect(readableBankName('SPOTIFY P1A2B3C4')).toBe('Spotify')
    // A short one is part of the name.
    expect(readableBankName('Kortköp 241220 OKQ8 KUNGSBACKA')).toBe('OKQ8 Kungsbacka')
    expect(readableBankName('Kortköp 241220 TV4 PLAY')).toBe('TV4 Play')
  })

  it('never answers with nothing: a text with no name stays as it is', () => {
    expect(readableBankName('Överföring via internet')).toBe('Överföring via internet')
    expect(readableBankName('')).toBe('')
  })
})

describe('plainFactsOf: who, what, when and how much', () => {
  it("a customer's payment names the invoice it pays", () => {
    const facts = plainFactsOf(
      op({
        operation_type: 'match_transaction_invoice',
        preview_data: { customer_name: 'Provkund Åtta AB', invoice_number: '002', invoice_total: 4000, transaction_amount: 4000, transaction_currency: 'SEK', transaction_date: '2026-12-26' },
      }),
      'Matcha: BG KUNDBETALNING PROVKUND ÅTTA AB → 002',
    )
    expect(facts.what).toEqual({ kind: 'invoice_paid', number: '002' })
    expect(facts.paid).toEqual({ value: 4000, currency: 'SEK' })
  })

  it('a bank row: the name from its text, the category, its day and what was paid', () => {
    const facts = plainFactsOf(
      op({
        preview_data: { date: '2026-03-12', amount: 46, currency: 'SEK', category: 'expense_software', lines: REVERSE_CHARGE_LINES, debit_account: '5420', credit_account: '1930' },
      }),
      'Kategorisera: Serverhall Europa GmbH',
    )
    expect(facts).toEqual({
      who: 'Serverhall Europa GmbH',
      subject: null,
      what: { kind: 'category', category: 'expense_software' },
      date: '2026-03-12',
      paid: { value: 46, currency: 'SEK' },
      foreign: null,
    })
  })

  it("the receipt's own currency beside the kronor paid, never the verifikat's Summa", () => {
    const facts = plainFactsOf(
      op({
        preview_data: {
          date: '2026-03-12',
          amount: 46,
          currency: 'SEK',
          category: 'expense_software',
          lines: REVERSE_CHARGE_LINES,
          underlag: { total: 4, currency: 'EUR', vat_amount: 0, document_id: 'd', matches_row_amount: null },
        },
      }),
      'Kategorisera: Serverhall Europa GmbH',
    )
    expect(facts.paid).toEqual({ value: 46, currency: 'SEK' })
    expect(facts.foreign).toEqual({ value: 4, currency: 'EUR' })
  })

  it('a bank row in another currency: the kronor its bank line moves, the row in its own currency beside them', () => {
    const facts = plainFactsOf(
      op({ preview_data: { amount: -4, currency: 'EUR', category: 'expense_software', lines: REVERSE_CHARGE_LINES } }),
      'Kategorisera: Serverhall',
    )
    expect(facts.paid).toEqual({ value: 46, currency: 'SEK' })
    expect(facts.foreign).toEqual({ value: 4, currency: 'EUR' })
  })

  it("an account the agent picked over the category, or a category of Övrigt, is named by the account", () => {
    const lines = [
      { account_number: '6570', debit_amount: 125, credit_amount: 0 },
      { account_number: '1930', debit_amount: 0, credit_amount: 125 },
    ]
    expect(plainFactsOf(op({ preview_data: { category: 'expense_other', lines, debit_account: '6570', credit_account: '1930' } }), 'Kategorisera: Avgift').what).toEqual({
      kind: 'account',
      number: '6570',
    })
    expect(
      plainFactsOf(op({ preview_data: { category: 'expense_software', account_override: '5410', lines, debit_account: '5410' } }), 'x').what,
    ).toEqual({ kind: 'account', number: '5410' })
  })

  it('money in: the income account, not the bank', () => {
    const lines = [
      { account_number: '1930', debit_amount: 5000, credit_amount: 0 },
      { account_number: '3041', debit_amount: 0, credit_amount: 4000 },
      { account_number: '2611', debit_amount: 0, credit_amount: 1000 },
    ]
    expect(plainFactsOf(op({ preview_data: { category: 'income_other', lines, debit_account: '1930', credit_account: '3041' } }), 'x').what).toEqual({
      kind: 'account',
      number: '3041',
    })
  })

  it('an invoice: the customer, its date and its total', () => {
    const facts = plainFactsOf(
      op({ operation_type: 'create_invoice', preview_data: { customer_name: 'Nordljus Media AB', invoice_date: '2026-12-01', total: 12500, currency: 'SEK' } }),
      'Ny faktura: Nordljus Media AB',
    )
    expect(facts).toMatchObject({ who: 'Nordljus Media AB', what: { kind: 'type' }, date: '2026-12-01', paid: { value: 12500, currency: 'SEK' } })
  })

  it('an invoice in euro: the kronor its rows move where they say them', () => {
    const lines = [
      { account_number: '1510', debit_amount: 11500, credit_amount: 0 },
      { account_number: '3308', debit_amount: 0, credit_amount: 11500 },
    ]
    const facts = plainFactsOf(op({ operation_type: 'create_invoice', preview_data: { customer_name: 'Kunde GmbH', total: 1000, currency: 'EUR', lines } }), 'x')
    expect(facts.paid).toEqual({ value: 11500, currency: 'SEK' })
    expect(facts.foreign).toEqual({ value: 1000, currency: 'EUR' })
  })

  it('a new customer names the customer and no amount', () => {
    expect(plainFactsOf(op({ operation_type: 'create_customer', preview_data: { name: 'Provkund Äng AB' } }), 'Ny kund: Provkund Äng AB')).toEqual({
      who: 'Provkund Äng AB',
      subject: null,
      what: { kind: 'type' },
      date: null,
      paid: null,
      foreign: null,
    })
  })

  it('a verifikat made by hand: its own text without the moms words, the cost it books, its day, what was paid', () => {
    const facts = plainFactsOf(
      op({
        operation_type: 'create_voucher',
        preview_data: {
          description: 'Serverhall Europa GmbH, serverhyra december (omvänd skattskyldighet)',
          entry_date: '2026-12-15',
          lines: REVERSE_CHARGE_LINES,
          total_debit: 103.5,
          total_credit: 103.5,
        },
      }),
      'Manuellt verifikat: Serverhall Europa GmbH, serverhyra december (omvänd skattskyldighet)',
    )
    expect(facts).toEqual({
      who: 'Serverhall Europa GmbH, serverhyra december',
      subject: null,
      what: { kind: 'account', number: '5420' },
      date: '2026-12-15',
      paid: { value: 46, currency: 'SEK' },
      foreign: null,
    })
  })

  it('a verifikat made by hand with no cost or income: what kind of proposal it is', () => {
    const lines = [
      { account_number: '1930', debit_amount: 0, credit_amount: 500 },
      { account_number: '1940', debit_amount: 500, credit_amount: 0 },
    ]
    expect(plainFactsOf(op({ operation_type: 'create_voucher', preview_data: { description: 'Till sparkontot', lines } }), 'x').what).toEqual({ kind: 'type' })
  })

  it('a proposal that names no one leaves who empty', () => {
    expect(plainFactsOf(op({ operation_type: 'run_year_end', preview_data: { period_end: '2025-12-31' } }), 'Bokslut 2025').who).toBeNull()
  })
})

describe('a proposal that names no one says what it is about', () => {
  it('an account checked through a day: its name without currency and number, and any difference', () => {
    const signoff = op({
      operation_type: 'reconciliation_signoff',
      preview_data: { through_date: '2025-12-31', unexplained_difference: 0, external_balance: 128018.2 },
    })
    const withName = { ...signoff, title_i18n: { key: 'reconciliation_signoff', values: ['Företagskonto (SEK) (1930)', '2025-12-31'] } }
    expect(plainFactsOf(withName, 'x').subject).toEqual({ kind: 'account_checked', account: 'Företagskonto', accountKind: null, through: '2025-12-31', difference: 0 })
    expect(plainFactsOf(signoff, 'x').subject).toEqual({ kind: 'account_checked', account: null, accountKind: null, through: '2025-12-31', difference: 0 })
    // The tax account is named by words of ours in its title: it is said as the tax account, never "Kontot".
    const tax = {
      ...op({ operation_type: 'reconciliation_signoff', preview_data: { through_date: '2025-12-31', account_key: 'skattekonto' } }),
      title_i18n: { key: 'reconciliation_signoff', values: [{ key: 'skattekonto_account', values: ['1630'] }, '2025-12-31'] },
    }
    expect(plainFactsOf(tax, 'x').subject).toMatchObject({ account: null, accountKind: 'tax' })
  })

  it('a VAT return filed, the tax account booked, rows matched, bookings that need no receipt', () => {
    const filed = op({
      operation_type: 'mark_vat_period_filed',
      preview_data: { would_mark: { period_start: '2025-01-01', period_end: '2025-03-31', filed_on: '2026-02-12' } },
    })
    expect(plainFactsOf(filed, 'x').subject).toEqual({ kind: 'vat_filed', start: '2025-01-01', end: '2025-03-31', filedOn: '2026-02-12' })
    expect(plainFactsOf(op({ operation_type: 'book_skattekonto_rows', preview_data: { row_count: 3, total_amount: -1200 } }), 'x').subject).toEqual({ kind: 'tax_rows', count: 3 })
    const matched = {
      ...op({ operation_type: 'reconciliation_match', preview_data: { pair_count: 3, account_key: 'skattekonto' } }),
      title_i18n: { key: 'reconciliation_match', values: [{ key: 'row_count', values: ['3'] }, { key: 'skattekonto_account', values: ['1630'] }] },
    }
    expect(plainFactsOf(matched, 'x').subject).toEqual({ kind: 'rows_matched', account: null, accountKind: 'tax', count: 3 })
    const exempt = op({ operation_type: 'mark_no_document_required', preview_data: { would_exempt: 2, reason: 'Bokslutsposter.' } })
    expect(plainFactsOf(exempt, 'x').subject).toEqual({ kind: 'no_receipt', count: 2, reason: 'Bokslutsposter.' })
  })

  it("the VAT of a period with what is to pay, a year's close with its result", () => {
    const vat = op({
      operation_type: 'book_vat_settlement',
      preview_data: { period: { start: '2026-07-01', end: '2026-09-30' }, filed_net: 140135, period_label: 'Kvartal 3 2026' },
    })
    expect(plainFactsOf(vat, 'Bokför momsredovisning Kvartal 3 2026').subject).toEqual({ kind: 'vat', start: '2026-07-01', end: '2026-09-30', net: 140135 })
    const yearEnd = op({
      operation_type: 'run_year_end',
      preview_data: { period_start: '2025-01-01', period_end: '2025-12-31', result_appropriation: { amount: 5200, direction: 'loss' } },
    })
    expect(plainFactsOf(yearEnd, 'Bokslut: Räkenskapsår 2025').subject).toEqual({ kind: 'year_end', start: '2025-01-01', end: '2025-12-31', result: -5200 })
  })

  it("a month's salary pays out its net; its employer declaration names the month", () => {
    const salary = op({
      operation_type: 'book_salary_run',
      preview_data: { period: '2026-09', employee_count: 3, payment_date: '2026-09-25', total_net: 31415, total_gross: 40000 },
    })
    const facts = plainFactsOf(salary, 'Bokför lönekörning 2026-09: 3 anställda, netto 31415 kr')
    expect(facts.subject).toEqual({ kind: 'salary', month: '2026-09', employees: 3, paidOn: '2026-09-25' })
    expect(facts.paid).toEqual({ value: 31415, currency: 'SEK' })
    expect(plainFactsOf(op({ operation_type: 'generate_agi', preview_data: { period: '2026-09', payment_date: '2026-09-25' } }), 'x').subject).toEqual({
      kind: 'agi',
      month: '2026-09',
      paidOn: '2026-09-25',
    })
  })

  it("a year's depreciation, and none where the proposal names no year", () => {
    const named = op({ operation_type: 'post_annual_depreciation', preview_data: { period_name: 'Räkenskapsår 2025', item_count: 4, total_amount: 3200 } })
    expect(plainFactsOf(named, 'x').subject).toEqual({ kind: 'depreciation', start: null, end: null, year: '2025', count: 4 })
    expect(plainFactsOf(op({ operation_type: 'post_annual_depreciation', preview_data: {} }), 'x').subject).toBeNull()
  })
})

describe('spokenPeriod: a period as a person says it', () => {
  const NOW = new Date('2026-12-25T12:00:00Z')
  it('a year, a month, months of a year, a broken year, any other days', async () => {
    const { spokenPeriod, spokenMonth } = await import('@/lib/dates/spoken')
    expect(spokenPeriod('2025-01-01', '2025-12-31', 'sv', NOW)).toBe('2025')
    expect(spokenPeriod('2026-09-01', '2026-09-30', 'sv', NOW)).toBe('september')
    expect(spokenPeriod('2025-02-01', '2025-02-28', 'sv', NOW)).toBe('februari 2025')
    expect(spokenPeriod('2026-07-01', '2026-09-30', 'sv', NOW)).toBe('juli–september')
    expect(spokenPeriod('2025-07-01', '2025-09-30', 'sv', NOW)).toBe('juli–september 2025')
    expect(spokenPeriod('2024-07-01', '2025-06-30', 'sv', NOW)).toBe('juli 2024 – juni 2025')
    expect(spokenPeriod('2026-03-03', '2026-04-09', 'sv', NOW)).toBe('3 mars – 9 april')
    expect(spokenMonth('2026-02', 'sv', NOW)).toBe('februari')
  })
})

describe('the amount is what was paid, never a debit and credit sum', () => {
  it('a voucher with the reverse charge reads 46, not 103,50', () => {
    expect(movedAmount(REVERSE_CHARGE_LINES)).toBe(46)
    expect(headlineAmount({ operation_type: 'create_voucher', preview_data: { lines: REVERSE_CHARGE_LINES, total_debit: 103.5, total_credit: 103.5 } })).toEqual({
      value: 46,
      currency: 'SEK',
    })
  })

  it('what a supplier is owed, where no bank row moves', () => {
    const lines = [
      { account_number: '4535', debit_amount: 1000, credit_amount: 0 },
      { account_number: '4598', debit_amount: 0, credit_amount: 1000 },
      { account_number: '2645', debit_amount: 250, credit_amount: 0 },
      { account_number: '2614', debit_amount: 0, credit_amount: 250 },
      { account_number: '5420', debit_amount: 1000, credit_amount: 0 },
      { account_number: '2440', debit_amount: 0, credit_amount: 1000 },
    ]
    expect(movedAmount(lines)).toBe(1000)
  })

  it('the moms to pay for a period, from its redovisningskonto', () => {
    const lines = [
      { account_number: '2611', debit_amount: 5000, credit_amount: 0 },
      { account_number: '2641', debit_amount: 0, credit_amount: 1200 },
      { account_number: '2650', debit_amount: 0, credit_amount: 3800 },
    ]
    expect(movedAmount(lines)).toBe(3800)
  })

  it('a move between two of the bank accounts: the sum moved', () => {
    const lines = [
      { account_number: '1940', debit_amount: 2000, credit_amount: 0 },
      { account_number: '1930', debit_amount: 0, credit_amount: 2000 },
    ]
    expect(movedAmount(lines)).toBe(2000)
  })

  it('the kronor a bank line moves, for a row in another currency', () => {
    expect(moneyLinesAmount(REVERSE_CHARGE_LINES)).toBe(46)
    expect(moneyLinesAmount([{ account_number: '5420', debit_amount: 10, credit_amount: 0 }])).toBeNull()
  })
})

describe('withoutBookWords: an agent\'s text without the words a person cannot read', () => {
  it('takes out the reverse charge in brackets or as its own part', () => {
    expect(withoutBookWords('Serverhall Europa GmbH, serverhyra december (omvänd skattskyldighet)')).toBe('Serverhall Europa GmbH, serverhyra december')
    expect(withoutBookWords('Serverhall Europa GmbH, 4,00 EUR, 2 dec, omvänd skattskyldighet enligt fakturan.')).toBe('Serverhall Europa GmbH, 4,00 EUR, 2 dec')
    expect(withoutBookWords('Molntjänst (reverse charge, EU)')).toBe('Molntjänst')
  })

  it('leaves every other text as it stands, decimal commas too', () => {
    expect(withoutBookWords('Bauhaus Göteborg, skruv 1,30 kr')).toBe('Bauhaus Göteborg, skruv 1,30 kr')
    expect(withoutBookWords('Omvänd skattskyldighet')).toBe('Omvänd skattskyldighet')
  })
})

describe('spokenDate and titleName', () => {
  const now = new Date(2026, 11, 25)
  it('a day as a person says it, the year only when it is not this year', () => {
    expect(spokenDate('2026-03-12', 'sv', now)).toBe('12 mars')
    expect(spokenDate('2025-03-12', 'sv', now)).toBe('12 mars 2025')
    expect(spokenDate('2026-03-12', 'en', now)).toBe('12 March')
    expect(spokenDate('not a date', 'sv', now)).toBe('not a date')
  })

  it('the part of a title after its kind', () => {
    expect(titleName('Kategorisera: Svea Material AB')).toBe('Svea Material AB')
    expect(titleName('Bokslut 2025')).toBe('Bokslut 2025')
  })
})

describe('spokenDateRange', () => {
  const now = new Date(2026, 11, 25)
  it('one day, two in a month, or first to last', async () => {
    const { spokenDateRange } = await import('../plain-facts')
    expect(spokenDateRange(['2026-12-21', '2026-12-21'], 'sv', now)).toBe('21 december')
    expect(spokenDateRange(['2026-12-22', '2026-12-21'], 'sv', now)).toBe('21–22 december')
    expect(spokenDateRange(['2026-11-30', '2026-12-02'], 'sv', now)).toBe('30 november – 2 december')
    expect(spokenDateRange([], 'sv', now)).toBeNull()
  })
})
