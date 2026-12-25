import { NextResponse } from 'next/server'
import { withRouteContext } from '@/lib/api/with-route-context'
import { dbError } from '@/lib/errors/db-error'
import { describeGrantPattern, describeSupplierInvoiceGrantPattern } from '@/lib/suggestions/detectors/grant-candidate'

/** One rule that books by itself, as the rules page lists it. */
export interface AutoBookingRule {
  grant_id: string
  counterparty: string
  /** "konto 5800, moms 6 %": what it books, in the words the question used. */
  booking: string
  /** Bank rows of one counterparty, or a supplier's invoices from the inbox. */
  kind: 'bank' | 'supplier_invoice'
  limit_sek: number
  since: string | null
}

/**
 * GET /api/grants
 *
 * bokföring.ai: the company's rules for booking by itself that are on
 * (lib/grants), for the rules page's "Bokförs av sig själv": each in plain
 * words with its limit, so a person sees what books without asking and can
 * turn it off (POST /api/grants/:id/revoke). RLS decides what the caller
 * sees.
 */
export const GET = withRouteContext('grant.list', async (_request, { supabase, companyId }) => {
  const { data, error } = await supabase
    .from('company_grants')
    .select('id, operation_type, counterparty_label, vat_treatment, account_number, item_lines, amount_limit_sek, accepted_at')
    .eq('company_id', companyId)
    .is('revoked_at', null)
    .order('accepted_at', { ascending: false })
    .limit(200)
  if (error) throw dbError(error, 'company_grants read failed')
  const rules: AutoBookingRule[] = (data ?? []).map((row) => {
    const supplier = row.operation_type === 'create_supplier_invoice_from_inbox'
    const booking = supplier
      ? describeSupplierInvoiceGrantPattern({ item_lines: (row.item_lines as string[] | null) ?? [], vat_treatment: row.vat_treatment as never })
      : describeGrantPattern({ account_number: String(row.account_number ?? ''), vat_treatment: (row.vat_treatment as never) ?? null })
    return {
      grant_id: row.id as string,
      counterparty: (row.counterparty_label as string | null) ?? '',
      booking,
      kind: supplier ? 'supplier_invoice' : 'bank',
      limit_sek: Number(row.amount_limit_sek ?? 0),
      since: (row.accepted_at as string | null) ?? null,
    }
  })
  return NextResponse.json({ data: rules })
})
