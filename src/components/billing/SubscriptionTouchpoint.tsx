'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { ChevronRightIcon, ClockIcon, CreditCardIcon, LockClosedIcon } from '@/components/icons'
import { useCompany } from '@/contexts/CompanyContext'

/**
 * The chrome-level subscription touchpoint: the paywall is a lifecycle flow,
 * not a settings page, so trial state stays quietly visible in the chrome
 * instead of only inside Inställningar -> Abonnemang.
 *
 *   trial               -> the countdown pill ("Provperiod: N dagar kvar")
 *                          with a second line saying the trial ends in the
 *                          free plan and nothing is charged automatically
 *                          (crm#1502: trial users could not tell).
 *   trial_expired /
 *   lapsed_subscription -> a muted pill linking to /settings/billing. This is
 *                          the navigation affordance a lapsed user could not
 *                          find (2026-08-18 report), so it is NOT dismissable.
 *
 * Hidden for sandbox/demo (no checkout; sandbox companies carry trial grants
 * too) and for paying companies. Muted chrome tone throughout: status colors
 * are data, never chrome.
 */
/** Whole days of the trial left at `now`; null once it has run out. */
function trialDaysLeftAt(trialEndsAt: string | null, now: number): number | null {
  if (!trialEndsAt) return null
  const msLeft = new Date(trialEndsAt).getTime() - now
  return msLeft > 0 ? Math.ceil(msLeft / 86_400_000) : null
}

export function SubscriptionTouchpoint({
  variant,
  onNavigate,
}: {
  variant: 'sidebar' | 'mobile'
  onNavigate?: () => void
}) {
  const { entitlementState, trialEndsAt, isSandbox, subscriptionsOpen = true } = useCompany()
  const tNav = useTranslations('nav')

  // Trial countdown, counted from the first render on: the card stands in the
  // server's picture, so it is there on the first paint instead of appearing
  // once the page's scripts run (bokföring.ai, our rule: the finished layout
  // on the first paint). The server's clock and the browser's can name
  // different days right at a day's turn: the label then keeps the server's
  // words through hydration (suppressHydrationWarning) and is drawn again from
  // the browser's clock once mounted (its key). An hourly tick keeps a
  // long-lived tab from showing yesterday's count.
  const [trialDaysLeft, setTrialDaysLeft] = useState<number | null>(() => trialDaysLeftAt(trialEndsAt, Date.now()))
  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    const update = () => setTrialDaysLeft(trialDaysLeftAt(trialEndsAt, Date.now()))
    update()
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true)
    if (!trialEndsAt) return
    const id = setInterval(update, 3_600_000)
    return () => clearInterval(id)
  }, [trialEndsAt])

  if (isSandbox) return null

  const lapsed =
    entitlementState === 'trial_expired' || entitlementState === 'lapsed_subscription'
  // Until mounted the card stands on the server's word alone (a trial with an
  // end), never on this clock's: had the trial ended between the server's
  // render and the browser's, the card would leave the hydration and React
  // would draw the whole page anew. Once mounted the clock decides.
  const showCountdown =
    entitlementState === 'trial' && (mounted ? trialDaysLeft !== null : trialEndsAt != null)
  if (!lapsed && !showCountdown) return null

  // After the trial where no subscription can be started (no checkout here):
  // the free plan by its own name, and why there is nothing to upgrade to,
  // in Abonnemang's words, never "Uppgradera" to a page that cannot sell one.
  const freeOnly = lapsed && !subscriptionsOpen
  const label = freeOnly
    ? tNav('trial_expired_free')
    : lapsed
      ? tNav(
          entitlementState === 'lapsed_subscription'
            ? 'subscription_lapsed_cta'
            : 'trial_expired_cta',
        )
      : tNav('trial_days_left', { days: trialDaysLeft ?? 0 })
  // A running trial ends in the free plan: no card is on file and no
  // subscription exists until the owner starts one in checkout, so the pill
  // says so where trial users look.
  const sublabel = showCountdown && !lapsed ? tNav('trial_then_free') : null
  // The free plan after the trial says why there is nothing to start (the
  // countdown's own line never shows on a lapsed pill).
  const secondLine = freeOnly ? tNav('subscriptions_not_here') : sublabel
  const Icon = freeOnly ? CreditCardIcon : lapsed ? LockClosedIcon : ClockIcon

  if (variant === 'mobile') {
    return (
      <Link
        href="/settings/billing"
        onClick={onNavigate}
        className="flex items-center gap-3 px-3 min-h-[44px] rounded-lg text-foreground transition-colors active:bg-muted/60"
      >
        <Icon className="h-[18px] w-[18px] flex-shrink-0 text-muted-foreground" />
        <span className="flex-1">
          <span key={mounted ? 'live' : 'served'} className="block text-sm" suppressHydrationWarning>{label}</span>
          {secondLine && <span className="block text-xs text-muted-foreground">{secondLine}</span>}
        </span>
        <ChevronRightIcon className="h-4 w-4 flex-shrink-0 text-muted-foreground" />
      </Link>
    )
  }

  return (
    <div className="flex-shrink-0 px-3 pb-2">
      <Link
        href="/settings/billing"
        className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-muted-foreground hover:bg-secondary/60 hover:text-foreground transition-colors duration-150 bg-control shadow-raised"
      >
        <Icon className="h-3.5 w-3.5 shrink-0" />
        <span className="min-w-0 flex-1">
          {/* Both lines wrap in full: a "..." cut ("Provperiod: 30 dag...")
              makes Safari pop its own box with the whole sentence. */}
          <span key={mounted ? 'live' : 'served'} className="block" suppressHydrationWarning>{label}</span>
          {secondLine && <span className="block text-xs opacity-80">{secondLine}</span>}
        </span>
        <ChevronRightIcon className="h-3.5 w-3.5 shrink-0 opacity-50" />
      </Link>
    </div>
  )
}

export default SubscriptionTouchpoint
