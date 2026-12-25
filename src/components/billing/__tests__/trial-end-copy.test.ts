import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createTranslator } from 'next-intl'
import sv from '@/messages/sv.json'
import en from '@/messages/en.json'
import { PAID_PLAN_ONLY_CAPABILITIES, TRIAL_CAPABILITIES } from '@/lib/entitlements/keys'
import { FREE_EMAILS_PER_MONTH } from '@/lib/usage/kinds'

/**
 * crm#1502: a trial user could not find anywhere that the trial does NOT turn
 * into a paid plan by itself. The trial is a set of capability grants seeded at
 * company creation, not a Stripe subscription, so nothing renews: only a
 * checkout the owner starts creates a subscription. The trial chip and the top
 * of Inställningar -> Abonnemang now say so.
 */

const navSv = createTranslator({ locale: 'sv', messages: sv, namespace: 'nav' })
const navEn = createTranslator({ locale: 'en', messages: en, namespace: 'nav' })
const billSv = createTranslator({ locale: 'sv', messages: sv, namespace: 'settings_billing' })
const billEn = createTranslator({ locale: 'en', messages: en, namespace: 'settings_billing' })

describe('trial end copy', () => {
  it('the trial chip says the trial ends in the free plan, in both locales', () => {
    expect(navSv('trial_then_free')).toBe('Sedan gratis, inget dras automatiskt')
    expect(navEn('trial_then_free')).toBe('Then free, nothing is charged automatically')
  })

  it('the billing page states that nothing is charged without an own subscription', () => {
    const text = billSv('trial_end_free_note', { included: FREE_EMAILS_PER_MONTH })
    expect(text).toContain('När provperioden slutar fortsätter du gratis.')
    expect(text).toContain('Inget dras om du inte själv startar ett abonnemang.')
    expect(text).toContain('bokföring, fakturor och rapporter fortsätter som vanligt')
    const textEn = billEn('trial_end_free_note', { included: FREE_EMAILS_PER_MONTH })
    expect(textEn).toContain('When the trial ends you continue for free.')
    expect(textEn).toContain('Nothing is charged unless you start a subscription yourself.')
  })

  it('the trial grants only paid capabilities that pause at its end, none plan-only', () => {
    // Every trial capability is a paid one that pauses at trial end; none is
    // plan-only, so the trial never implies a plan the user did not pick.
    expect(PAID_PLAN_ONLY_CAPABILITIES).toEqual([])
    expect(TRIAL_CAPABILITIES.length).toBeGreaterThan(0)
  })

  it('the billing page shows the note only while a trial runs and nothing covers the company', () => {
    const src = readFileSync(
      join(__dirname, '../../settings/sections/BillingSettingsContent.tsx'),
      'utf8',
    )
    // bokföring.ai: the note names what pauses on this installation (pauseNote, lib/launch/plan-services).
    expect(src).toMatch(
      /selling && daysLeft !== null && daysLeft > 0 && \(\s*<p[^>]*>\{pauseNote\('trial_end_free_note'\)\}<\/p>/,
    )
  })

  // bokföring.ai: the notes that name what pauses here keep the original's two promises.
  it('the notes naming what pauses on this installation keep both promises, in both locales', () => {
    for (const text of [billSv('trial_end_free_note_here', { paused: 'tolkningen av underlag' }), billSv('trial_end_free_note_none')]) {
      expect(text).toContain('När provperioden slutar fortsätter du gratis.')
      expect(text).toContain('Inget dras om du inte själv startar ett abonnemang.')
      expect(text).toContain('okföring, fakturor och rapporter fortsätter som vanligt')
    }
    for (const text of [billEn('trial_end_free_note_here', { paused: 'the AI reading of documents' }), billEn('trial_end_free_note_none')]) {
      expect(text).toContain('When the trial ends you continue for free.')
      expect(text).toContain('Nothing is charged unless you start a subscription yourself.')
    }
    expect(billSv('trial_end_free_note_here', { paused: 'tolkningen av underlag' })).toContain('Då pausas tolkningen av underlag;')
    expect(billSv('paused_mail', { included: FREE_EMAILS_PER_MONTH })).toBe(`e-post utöver ${FREE_EMAILS_PER_MONTH} mejl i månaden`)
    // After the trial, and on the free plan's line: what paused, or that nothing did.
    expect(billSv('trial_ended_here', { paused: 'kopplingarna till webshoparna' })).toBe('Provperioden har löpt ut: kopplingarna till webshoparna har pausats.')
    expect(billSv('trial_ended_none')).toMatch(/^Provperioden har löpt ut\. /)
    expect(billSv('without_note_here', { paused: 'kopplingarna till webshoparna' })).toBe('Utan abonnemang pausas kopplingarna till webshoparna. Bokföringen och allt du sparat finns kvar.')
    expect(billEn('trial_ended_here', { paused: 'the webshop connections' })).toBe('Your trial has ended. Paused now: the webshop connections.')
  })

  it('the chip shows the sub-line only on the running countdown, never on a lapsed pill', () => {
    const src = readFileSync(join(__dirname, '../SubscriptionTouchpoint.tsx'), 'utf8')
    expect(src).toContain("const sublabel = showCountdown && !lapsed ? tNav('trial_then_free') : null")
  })

  // Where no subscription can be started (no checkout here), nothing after the
  // trial asks for one: the line over the page (TrialEndedLine, before #5804 a
  // dialog) stays away, and the chip names the free plan and says why in
  // Abonnemang's own words.
  it('after the trial, an installation that sells no subscription asks for none', () => {
    const chip = readFileSync(join(__dirname, '../SubscriptionTouchpoint.tsx'), 'utf8')
    expect(chip).toContain('const freeOnly = lapsed && !subscriptionsOpen')
    expect(chip).toContain("const secondLine = freeOnly ? tNav('subscriptions_not_here') : sublabel")
    const line = readFileSync(join(__dirname, '../TrialEndedLine.tsx'), 'utf8')
    expect(line).toContain('!subscriptionsOpen ||')
    const layout = readFileSync(join(__dirname, '../../../app/(dashboard)/layout.tsx'), 'utf8')
    expect(layout).toContain('subscriptionsOpen={isStripeConfigured()}')
    expect(navSv('trial_expired_free')).toBe(billSv('free_title'))
    expect(navSv('subscriptions_not_here')).toBe(billSv('cta_coming_soon'))
    expect(navEn('trial_expired_free')).toBe(billEn('free_title'))
    expect(navEn('subscriptions_not_here')).toBe(billEn('cta_coming_soon'))
  })
})
