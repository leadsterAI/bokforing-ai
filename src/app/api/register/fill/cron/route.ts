import { NextResponse } from 'next/server'
import { withServiceCronContext } from '@/lib/api/with-cron-context'
import { registerProvider } from '@/lib/register/provider'
import { fillCompaniesFromRegister } from '@/lib/register/fill-later'

// bokföring.ai: companies made while the register could not answer are filled
// in from it once it answers (lib/register/fill-later.ts). Scheduled on
// Docker (EXTRA_JOBS in scripts/generate-crontabs.ts), every 15 minutes.
export const maxDuration = 120
// No lookup starts after this; the next run carries on with the rest.
const RUN_BUDGET_MS = 90_000

export const GET = withServiceCronContext('cron.register_fill', async (_request, ctx) => {
  const provider = registerProvider()
  if (!provider) return NextResponse.json({ data: { skipped: 'no_register' } })
  const run = await fillCompaniesFromRegister(ctx.supabase, provider, { deadline: ctx.startedAt + RUN_BUDGET_MS })
  // Counts only: an org number can be a personnummer.
  ctx.log.info('register fill run finished', { ...run })
  return NextResponse.json({ data: run })
})
