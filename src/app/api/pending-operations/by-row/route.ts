import { NextResponse } from 'next/server'
import { withRouteContext } from '@/lib/api/with-route-context'
import { getErrorMessage as getUserErrorMessage } from '@/lib/errors/get-error-message'
import { ROW_BOOKING_PROPOSAL_TYPES, firstProposalByRow } from '@/lib/pending-operations/by-row'

/**
 * GET /api/pending-operations/by-row
 *
 * Which bank rows a waiting proposal would book: { data: { [transaction_id]:
 * proposal_id } }, the oldest proposal for each row. Bankrader reads it so a
 * row your AI has already proposed opens that proposal on Att godkänna
 * instead of being booked by hand beside it. Only the ids: the proposal
 * itself is read where it is reviewed. A sample of the oldest 1000 waiting
 * proposals of these kinds (one page); more than that waits behind them.
 */
export const GET = withRouteContext('pending_operation.by_row', async (_request, { supabase, companyId }) => {
  const { data, error } = await supabase
    .from('pending_operations')
    .select('id, operation_type, params')
    .eq('company_id', companyId)
    .eq('status', 'pending')
    .in('operation_type', [...ROW_BOOKING_PROPOSAL_TYPES])
    .order('created_at', { ascending: true })
    .limit(1000)
  if (error) return NextResponse.json({ error: getUserErrorMessage(error) }, { status: 500 })
  const ops = (data ?? []) as Array<{ id: string; operation_type: string; params: Record<string, unknown> | null }>
  return NextResponse.json({ data: firstProposalByRow(ops) })
})
