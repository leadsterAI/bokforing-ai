import { BillingSettingsContent, type BillingSeed } from '@/components/settings/sections/BillingSettingsContent'
import { readBillingStatus } from '@/lib/billing/status'
import { UPGRADE_REASON_PARAM, parseUpgradeReason } from '@/lib/entitlements/upgrade-reason'
import { createLogger } from '@/lib/logger'
import { getDashboardAuthContext } from '../../request-context'

const log = createLogger('settings/billing')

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

/**
 * The longest the page waits for the status before it is drawn without it: a
 * paying company's read asks Stripe, whose client waits up to 80 s. Past it the
 * browser reads the status, as before.
 */
const SEED_WAIT_MS = 1200

/** The status with the clock it was read at, so the server's picture and its hydration agree; null when not read. */
async function readBillingSeed(paidJustNow: boolean): Promise<BillingSeed | null> {
  const { supabase, user } = await getDashboardAuthContext()
  if (!user) return null
  let timer: ReturnType<typeof setTimeout> | undefined
  const status = await Promise.race([
    readBillingStatus(user, supabase).catch((err) => {
      // Not seeded: the page reads the status itself and says so there if that fails too.
      log.warn('billing status read for the page failed', err as Error)
      return null
    }),
    new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), SEED_WAIT_MS)
    }),
  ]).finally(() => clearTimeout(timer))
  return status ? { status, now: Date.now(), paidJustNow } : null
}
