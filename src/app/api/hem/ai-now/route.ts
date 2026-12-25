import { NextResponse } from 'next/server'
import { withRouteContext } from '@/lib/api/with-route-context'
import { readAiNow } from '@/lib/next-thing/ai-now'

/**
 * GET /api/hem/ai-now: what the person's own AI is doing in the active
 * company, or has just done (lib/next-thing/ai-now.ts). Polled by Hem's live
 * line (components/dashboard/HemAiNow.tsx) while the tab is visible: three
 * small reads.
 *
 * Response: { data: AiNow | null } (null: it could not be read; the line stays as it was).
 */
export const GET = withRouteContext('hem.ai_now', async (_request, ctx) => {
  const { supabase, companyId, user } = ctx
  const data = await readAiNow(supabase, { companyId, userId: user.id, now: new Date() })
  return NextResponse.json({ data }, { headers: { 'Cache-Control': 'no-store' } })
})
