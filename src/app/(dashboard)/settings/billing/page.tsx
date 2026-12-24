import { BillingSettingsContent, type BillingSeed } from '@/components/settings/sections/BillingSettingsContent'
import { readBillingStatus } from '@/lib/billing/status'
import { UPGRADE_REASON_PARAM, parseUpgradeReason } from '@/lib/entitlements/upgrade-reason'
import { getDashboardAuthContext } from '../../request-context'

export const metadata = { title: 'Abonnemang' }

// ?from=<reason> is set by a gated section that sent the person here (the
// assistant without the plan that carries it). Matched against a fixed list;
// anything else is a normal visit and shows no line.
//
// bokföring.ai: the billing status is read here as GET /api/billing/status
// reads it (lib/billing/status.ts), so the page's first picture is the plan
// itself. A settings page is never kept by the browser, and read in the
// browser the page stood as two grey boxes without its intro and tabs, then
// moved its cards 80 px down on every visit. A read that fails leaves the
// page to read on its own, as before.
export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const reason = parseUpgradeReason(params[UPGRADE_REASON_PARAM])
  const initial = await readBillingSeed(params.success === '1')
  return <BillingSettingsContent reason={reason} initial={initial} />
}

/** The status with the clock it was read at, so the server's picture and its hydration agree; null when not read. */
async function readBillingSeed(paidJustNow: boolean): Promise<BillingSeed | null> {
  const { supabase, user } = await getDashboardAuthContext()
  if (!user) return null
  const status = await readBillingStatus(user, supabase).catch(() => {
    // Not seeded: the page reads the status itself and says so there if that fails too.
    return null
  })
  return status ? { status, now: Date.now(), paidJustNow } : null
}
