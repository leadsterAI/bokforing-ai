import { NextResponse } from 'next/server'
import { z } from 'zod'
import { withRouteContext } from '@/lib/api/with-route-context'
import { validateBody } from '@/lib/api/validate'
import { grantOfferAfterApproval } from '@/lib/grants/offer'

const OfferBodySchema = z.object({
  operation_id: z.string().uuid(),
})

/**
 * POST /api/grants/offer
 *
 * bokföring.ai: after the person approved a proposal, whether to ask now if
 * that booking should be done by itself from now on (lib/grants/offer.ts):
 * the second time a counterparty was booked the same way, the rule's
 * proposal is staged if it is not there yet and named with its question.
 * Yes approves that proposal and no rejects it with "Visa aldrig", through
 * the routes every proposal uses. Staging makes it a write.
 */
export const POST = withRouteContext(
  'grant.offer',
  async (request, { supabase, companyId, user }) => {
    const validation = await validateBody(request, OfferBodySchema)
    if (!validation.success) return validation.response
    const offer = await grantOfferAfterApproval(supabase, { companyId, userId: user.id, operationId: validation.data.operation_id })
    return NextResponse.json({ data: offer })
  },
  { requireWrite: true },
)
