import { NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth/require-auth'
import { launchAvailability } from '@/lib/launch/availability'

/**
 * GET /api/launch/availability: which outside services this installation can
 * run (lib/launch/types.ts). Booleans only, never a credential. Any signed-in
 * person may read it, also before a company exists (the onboarding asks
 * before the company is made), so requireAuth() directly rather than the
 * company route context, as /api/user/ui-state does.
 */
export async function GET() {
  const { error } = await requireAuth()
  if (error) return error
  return NextResponse.json({ data: await launchAvailability() }, { headers: { 'Cache-Control': 'no-store' } })
}
