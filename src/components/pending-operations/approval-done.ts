/**
 * What an approval did, said after it (the approve page, our own design):
 * the line under Att godkänna's toolbar once a proposal is approved names
 * what happened ("Bokfört: Clas Ohlson, 199 kr.") and the way to it (the
 * verifikat, the invoice, the customer) from what the approval answered.
 *
 * Pure and client-safe: it reads the proposal's kind and the commit route's
 * answer (the result_data the approval wrote), never the database.
 */

type Data = Record<string, unknown>

function record(value: unknown): Data {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Data) : {}
}

function id(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : null
}

/** The words of the line: a message key in pending.done (sv, en). */
export type DoneWords =
  | 'booked'
  | 'invoice'
  | 'customer'
  | 'supplier'
  // A group of new customers or suppliers approved in one press.
  | 'customers'
  | 'suppliers'
  | 'supplier_invoice'
  | 'employee'
  | 'approved'
  | 'rule'
  | 'never'

/** Where the line leads: a message key in pending.done_show, and the address. */
export interface DoneLink {
  label: 'entry' | 'invoice' | 'customer' | 'supplier' | 'customers' | 'suppliers' | 'supplier_invoice' | 'employee' | 'rules'
  href: string
}

export interface ApprovalDone {
  words: DoneWords
  link: DoneLink | null
}

// The kinds whose approval posts a verifikat: "Bokfört".
const BOOKS = new Set([
  'categorize_transaction',
  'create_voucher',
  'post_draft_entry',
  'bulk_book_transactions',
  'match_transaction_invoice',
  'mark_invoice_paid',
  'link_supplier_invoice_voucher',
  'book_vat_settlement',
  'book_supplier_invoice',
  'book_invoice',
  'book_skattekonto_row',
  'correct_entry',
  'reverse_entry',
])

/** What the approval of `operationType` did, from the commit route's answer (`data`). */
export function approvalDone(operationType: string, data: unknown): ApprovalDone {
  const answer = record(data)
  const entry = id(answer.journal_entry_id)
  const entryLink: DoneLink | null = entry ? { label: 'entry', href: `/bookkeeping/${encodeURIComponent(entry)}` } : null
  switch (operationType) {
    case 'create_invoice': {
      const invoice = id(answer.invoice_id)
      return { words: 'invoice', link: invoice ? { label: 'invoice', href: `/invoices/${encodeURIComponent(invoice)}` } : null }
    }
    case 'create_customer': {
      const customer = id(answer.customer_id)
      return { words: 'customer', link: customer ? { label: 'customer', href: `/customers/${encodeURIComponent(customer)}` } : null }
    }
    case 'create_supplier_invoice_from_inbox': {
      // Booked and in the supplier invoices, where it is paid: the way there.
      const supplierInvoice = id(answer.supplier_invoice_id)
      return supplierInvoice
        ? { words: 'supplier_invoice', link: { label: 'supplier_invoice', href: `/supplier-invoices/${encodeURIComponent(supplierInvoice)}` } }
        : { words: 'booked', link: entryLink }
    }
    case 'create_supplier': {
      const supplier = id(answer.supplier_id)
      return { words: 'supplier', link: supplier ? { label: 'supplier', href: `/suppliers/${encodeURIComponent(supplier)}` } : null }
    }
    case 'create_grant':
      // A yes to "Ska ... bokföras av sig själv?": the rule, and where it is turned off.
      return { words: 'rule', link: { label: 'rules', href: '/rules' } }
    case 'create_employee': {
      const employee = id(answer.employee_id)
      return { words: 'employee', link: employee ? { label: 'employee', href: `/salary/employees/${encodeURIComponent(employee)}` } : null }
    }
    default:
      return { words: BOOKS.has(operationType) || entry ? 'booked' : 'approved', link: entryLink }
  }
}

/**
 * A suggestion that the same booking should book by itself from now on
 * (lib/grants/offer.ts, staged by the suggestions): its row asks it as a
 * question with Ja and Nej, and Nej keeps it from being asked again.
 */
export function isBookByItselfQuestion(op: { operation_type: string; params?: Record<string, unknown> | null }): boolean {
  return op.operation_type === 'create_grant' && op.params?.source === 'suggestion'
}

/**
 * Booked by itself: approved under the company's own rule for this
 * counterparty (the grant the approval names), not by a person. Historik
 * says so, so the owner sees the difference.
 */
export function bookedByRule(op: { status: string; result_data?: unknown }): boolean {
  return op.status === 'committed' && Object.keys(record(record(op.result_data).grant)).length > 0
}
