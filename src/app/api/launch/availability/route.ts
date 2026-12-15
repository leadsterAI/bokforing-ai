import { NextResponse } from 'next/server'
import { withRouteContext } from '@/lib/api/with-route-context'
import { launchAvailability } from '@/lib/launch/availability'

/**
 * GET /api/launch/availability: which outside services this installation can
 * run (lib/launch/types.ts). Booleans only, never a credential. Any signed-in
 * member may read it.
 */
export const GET = withRouteContext('launch.availability', async () => {
  return NextResponse.json({ data: await launchAvailability() }, { headers: { 'Cache-Control': 'no-store' } })
})
