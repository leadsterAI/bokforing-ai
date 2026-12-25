import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { resolveSekAmountOrNull } from '@/lib/bookkeeping/currency-utils'
import { categorizeBodyFor, statedAtShare, type BookingProposal } from '@/lib/bookkeeping/proposal'
import { previewProposalLines } from '@/lib/bookkeeping/proposal-preview'
import type { Logger } from '@/lib/logger'
import { roundOre } from '@/lib/money'
import type { Transaction } from '@/types'
import type { BankLineFinal } from './classify'

/**
 * bokföring.ai: whether a bank row booked on the booking screen from a
 * suggestion it filled in (the book route's proposal_id) was booked as that
 * suggestion's own lines. The lines door carries no moms in its final
 * (finalFromLines), so the log's match on the business account alone said
 * "bokförde enligt förslaget" also over a moms line taken out or a split
 * changed. The suggestion's lines are previewed again here, as the screen
 * filled them (previewProposalLines, with a refund's share stated as there),
 * and compared account by account to the öre, without the bank leg: that is
 * the bank row's whatever the suggestion said.
 *
 * Null when the preview could not be made: the caller then leaves the
 * decision to the log's own rule.
 */
export async function bookedAsSuggested(
  ctx: { supabase: SupabaseClient; companyId: string; log: Logger },
  input: {
    transaction: Transaction
    proposal: BookingProposal
    booked: BankLineFinal['lines']
    /** The bank leg's ledgers as booked (the route's settlement account). */
    settlementLedgers: readonly string[]
  },
): Promise<boolean | null> {
  const { transaction, proposal } = input
  try {
    const sek = resolveSekAmountOrNull(transaction.amount, transaction.amount_sek, transaction.currency, transaction.exchange_rate)
    const outcome = await previewProposalLines(ctx, {
      transaction_id: transaction.id,
      booking: categorizeBodyFor(statedAtShare(proposal, transaction.amount, sek)),
    })
    if (!outcome.ok) return null
    const suggested = netByAccount(
      outcome.lines.filter((l) => !l.settlement).map((l) => ({ account: l.account, net: l.side === 'debet' ? l.amount : -l.amount })),
    )
    const settlement = new Set(input.settlementLedgers)
    const booked = netByAccount(
      input.booked.filter((l) => !settlement.has(l.account)).map((l) => ({ account: l.account, net: l.debit - l.credit })),
    )
    return sameNets(suggested, booked)
  } catch (err) {
    ctx.log.warn('booked-as-suggested preview failed', { transactionId: transaction.id, err })
    return null
  }
}

function netByAccount(lines: Array<{ account: string; net: number }>): Map<string, number> {
  const out = new Map<string, number>()
  for (const { account, net } of lines) out.set(account, roundOre((out.get(account) ?? 0) + net))
  // An account whose lines cancel out books nothing.
  for (const [account, net] of out) if (net === 0) out.delete(account)
  return out
}

function sameNets(a: Map<string, number>, b: Map<string, number>): boolean {
  if (a.size !== b.size) return false
  for (const [account, net] of a) if (b.get(account) !== net) return false
  return true
}
