import { describe, expect, it } from 'vitest'
import { approvalDone, bookedByRule, isBookByItselfQuestion } from '../approval-done'

describe('approvalDone: what an approval did, and the way to it', () => {
  it('a booking leads to its verifikat', () => {
    expect(approvalDone('categorize_transaction', { journal_entry_id: 'je-1', category: 'expense_office' })).toEqual({
      words: 'booked',
      link: { label: 'entry', href: '/bookkeeping/je-1' },
    })
    expect(approvalDone('create_voucher', { journal_entry_id: 'je-2', voucher_number: 4 })).toEqual({
      words: 'booked',
      link: { label: 'entry', href: '/bookkeeping/je-2' },
    })
  })

  it('a new invoice, customer, supplier or employee leads to what was made', () => {
    expect(approvalDone('create_invoice', { invoice_id: 'inv-1', invoice_number: null })).toEqual({ words: 'invoice', link: { label: 'invoice', href: '/invoices/inv-1' } })
    expect(approvalDone('create_supplier_invoice_from_inbox', { supplier_invoice_id: 'si-1', registration_journal_entry_id: 'je-9' })).toEqual({
      words: 'supplier_invoice',
      link: { label: 'supplier_invoice', href: '/supplier-invoices/si-1' },
    })
    expect(approvalDone('create_customer', { customer_id: 'c-1' })).toEqual({ words: 'customer', link: { label: 'customer', href: '/customers/c-1' } })
    expect(approvalDone('create_supplier', { supplier_id: 's-1' })).toEqual({ words: 'supplier', link: { label: 'supplier', href: '/suppliers/s-1' } })
    expect(approvalDone('create_employee', { employee_id: 'e-1' })).toEqual({ words: 'employee', link: { label: 'employee', href: '/salary/employees/e-1' } })
  })

  it('says booked for a kind that books even when the answer names no verifikat, and approved for the rest', () => {
    expect(approvalDone('bulk_book_transactions', {})).toEqual({ words: 'booked', link: null })
    expect(approvalDone('update_company_settings', { company_name: 'x' })).toEqual({ words: 'approved', link: null })
    expect(approvalDone('remember_fact', null)).toEqual({ words: 'approved', link: null })
  })

  it('a verifikat named in the answer is booked whatever the kind', () => {
    expect(approvalDone('run_currency_revaluation', { journal_entry_id: 'je-3' })).toEqual({ words: 'booked', link: { label: 'entry', href: '/bookkeeping/je-3' } })
  })
})

describe('a rule said yes to', () => {
  it('leads to the rules, where it is turned off', () => {
    expect(approvalDone('create_grant', { grant_id: 'g-1' })).toEqual({ words: 'rule', link: { label: 'rules', href: '/rules' } })
  })

  it('is asked as a question only when the suggestions staged it', () => {
    expect(isBookByItselfQuestion({ operation_type: 'create_grant', params: { source: 'suggestion' } })).toBe(true)
    expect(isBookByItselfQuestion({ operation_type: 'create_grant', params: { operation_type: 'create_supplier_invoice_from_inbox' } })).toBe(false)
    expect(isBookByItselfQuestion({ operation_type: 'categorize_transaction', params: { source: 'suggestion' } })).toBe(false)
  })
})

describe('bookedByRule', () => {
  it('a booking the rule made, not a person', () => {
    expect(bookedByRule({ status: 'committed', result_data: { grant: { grant_id: 'g-1', grant_version: 1 }, journal_entry_id: 'je' } })).toBe(true)
    expect(bookedByRule({ status: 'committed', result_data: { approver: { actor_type: 'user' }, journal_entry_id: 'je' } })).toBe(false)
    expect(bookedByRule({ status: 'rejected', result_data: { grant: { grant_id: 'g-1' } } })).toBe(false)
    expect(bookedByRule({ status: 'committed', result_data: null })).toBe(false)
  })
})
