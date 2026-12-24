import { describe, expect, it } from 'vitest'
import { billingViewOf } from '../BillingSettingsContent'

// bokföring.ai: Abonnemang's first picture (the page's server read) and the read behind it share this parse.
const NOW = Date.parse('2026-12-24T12:00:00Z')
const DAY = 86_400_000

describe('billingViewOf', () => {
  it('refuses an answer without its booleans: never a made-up view', () => {
    expect(billingViewOf(null, { now: NOW, paidJustNow: false })).toBeNull()
    expect(billingViewOf({ isPaying: 'no', configured: false }, { now: NOW, paidJustNow: false })).toBeNull()
    expect(billingViewOf({ isPaying: false }, { now: NOW, paidJustNow: false })).toBeNull()
  })

  it('counts the trial days from the clock it is given', () => {
    const body = { isPaying: false, configured: false, trialEndsAt: new Date(NOW + 2.5 * DAY).toISOString() }
    expect(billingViewOf(body, { now: NOW, paidJustNow: false })?.view.daysLeft).toBe(3)
    // The same answer computed a day later says two: the clock is the caller's, never the render's.
    expect(billingViewOf(body, { now: NOW + DAY, paidJustNow: false })?.view.daysLeft).toBe(2)
    expect(billingViewOf({ ...body, trialEndsAt: new Date(NOW - DAY).toISOString() }, { now: NOW, paidJustNow: false })?.view.daysLeft).toBe(0)
  })

  it('carries the checkout return and the plan the card starts on', () => {
    const paying = billingViewOf({ isPaying: true, configured: true, subscriptionPlan: 'monthly' }, { now: NOW, paidJustNow: true })
    expect(paying?.view.paidJustNow).toBe(true)
    expect(paying?.plan).toBe('monthly')
    const byra = billingViewOf(
      { isPaying: false, configured: true, byraClientPrice: { plan: 'yearly', amountExVat: 1500 } },
      { now: NOW, paidJustNow: false },
    )
    expect(byra?.plan).toBe('yearly')
    expect(byra?.view.byraClientPrice).toEqual({ plan: 'yearly', amountExVat: 1500 })
    expect(billingViewOf({ isPaying: false, configured: false }, { now: NOW, paidJustNow: false })?.plan).toBeNull()
  })

  it('reads an agreement and a team agreement as before', () => {
    const team = billingViewOf(
      { isPaying: false, configured: false, teamAgreement: { teamName: 'Byrån AB' }, coverage: { kind: 'team', coveredUntil: null } },
      { now: NOW, paidJustNow: false },
    )
    expect(team?.view.teamAgreement).toEqual({ teamName: 'Byrån AB' })
    expect(team?.view.agreement).toEqual({ until: null })
    expect(
      billingViewOf({ isPaying: false, configured: false, teamAgreement: { teamName: '' } }, { now: NOW, paidJustNow: false })?.view
        .teamAgreement,
    ).toBeNull()
  })
})
