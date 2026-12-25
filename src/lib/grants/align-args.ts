import type { SupabaseClient } from '@supabase/supabase-js'
import { grantCounterpartyKey, grantSellerKey } from '@/lib/booking-review/match'
import { createLogger } from '@/lib/logger'

const log = createLogger('grants/align-args')

/**
 * bokföring.ai: a rule the person said yes to (a grant) matches a staged
 * booking field by field, the category too (claim_company_grant: "Exact
 * match ... nothing is fuzzy"). The rule learned the category of the
 * person's first approvals ("expense_travel" from the app's catalog for
 * Uber), while a later proposal from the company's own learned booking
 * carries no category and falls back to "expense_other" (proposal.ts
 * categoryFallback). The booking is the same, account, VAT and lines, yet
 * the rule never took it: found in the owner walk, Uber and the rent kept
 * waiting for a yes after "Ska Uber bokföras av sig själv?" was answered.
 *
 * So the arguments the AI is handed to book a row (suggest_categories'
 * categorize_args) take the rule's category when the rule books that
 * counterparty on the same account with the same VAT and the proposal's own
 * category is only the fallback. A proposal that names a category of its own
 * keeps it, and the claim still checks every field.
 */
export interface ActiveCategorizeGrant {
  counterparty_key: string
  category: string
  account_number: string | null
  vat_treatment: string | null
}

const FALLBACK_CATEGORIES = new Set(['expense_other', 'income_other'])

/** Booking arguments whose category is only the direction's fallback. */
export function hasFallbackCategory(args: unknown): boolean {
  const category = (args as { category?: unknown } | null | undefined)?.category
  return typeof category === 'string' && FALLBACK_CATEGORIES.has(category)
}

/** The VAT as a grant stores it: a reverse charge box rides beside it, not in it. */
function grantVat(vat: string | null | undefined): string | null {
  if (!vat) return null
  return vat.startsWith('reverse_charge') ? 'reverse_charge' : vat
}

export function alignToGrant<T extends { category?: string | null; account_override?: string | null; vat_treatment?: string | null }>(
  args: T | null,
  grant: ActiveCategorizeGrant | undefined,
): T | null {
  if (!args || !grant) return args
  if (!args.category || !FALLBACK_CATEGORIES.has(args.category) || args.category === grant.category) return args
  if (!grant.account_number || args.account_override !== grant.account_number) return args
  if (grantVat(args.vat_treatment) !== grantVat(grant.vat_treatment)) return args
  return { ...args, category: grant.category }
}

/** The company's rules for bank rows that are on, by counterparty key. A failed read aligns nothing. */
export async function activeCategorizeGrants(supabase: SupabaseClient, companyId: string): Promise<Map<string, ActiveCategorizeGrant>> {
  try {
    const { data, error } = await supabase
      .from('company_grants')
      .select('counterparty_key, category, account_number, vat_treatment')
      .eq('company_id', companyId)
      .eq('operation_type', 'categorize_transaction')
      .is('revoked_at', null)
    if (error) {
      log.warn('rules unavailable for the booking arguments; proposals stay as they are', { companyId, code: error.code })
      return new Map()
    }
    return new Map(((data ?? []) as ActiveCategorizeGrant[]).map((g) => [g.counterparty_key, g]))
  } catch (err) {
    log.warn('rules unavailable for the booking arguments; proposals stay as they are', { companyId, error: err instanceof Error ? err.message : String(err) })
    return new Map()
  }
}

/** The grant for a bank row, by the same key the claim uses. */
export function grantForRow(
  grants: Map<string, ActiveCategorizeGrant>,
  tx: { merchant_name?: string | null; original_description?: string | null; description?: string | null },
): ActiveCategorizeGrant | undefined {
  if (grants.size === 0) return undefined
  const key = grantCounterpartyKey(tx.merchant_name, tx.original_description, tx.description)
  if (!key) return undefined
  // Its own key first, else the same seller's rule from another shop, as claim_company_grant looks it up.
  const own = grants.get(key)
  if (own) return own
  const seller = grantSellerKey(key)
  for (const [grantKey, grant] of grants) if (grantSellerKey(grantKey) === seller) return grant
  return undefined
}
