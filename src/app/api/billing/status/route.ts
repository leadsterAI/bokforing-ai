import { NextResponse } from 'next/server'
import { requireAuth } from '@/lib/auth/require-auth'
import { readBillingStatus } from '@/lib/billing/status'

/**
 * GET /api/billing/status: the billing section's status (lib/billing/status.ts,
 * where the reads and what each field means are described). bokföring.ai: the
 * body moved there unchanged, so Abonnemang's page reads the same answer on
 * the server for its first picture.
 */
export async function GET() {
  const { user, supabase, error } = await requireAuth()
  if (error) return error
  return NextResponse.json(await readBillingStatus(user, supabase))
}
