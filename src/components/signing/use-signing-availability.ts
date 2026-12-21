'use client'

import { useEffect, useLayoutEffect, useState } from 'react'
import { useCompanyOptional } from '@/contexts/CompanyContext'
import { fetchSigningAvailability, SIGNING_UNAVAILABLE_VIEW, type SigningAvailabilityView } from './signing-client'

/**
 * One read of GET /api/signing/availability per page load, shared by every
 * component that asks (the Arkiv record, the Signeringar page, the
 * årsredovisning page, the plan card): what to offer that starts or chases a
 * signing. All false until it answered, and all false when the read fails,
 * so a broken read never offers a dead flow. `known` is true once the server
 * answered: only then may a page say signing is not offered or not in the
 * plan, rather than that nothing was found.
 *
 * bokföring.ai: the company's last answer is kept in this browser and shown
 * before the first paint, then the fresh read changes it in place (our rule:
 * a page shows what it knew last time at once). Without it the årsredovisning's
 * Underskrifter step read "med BankID eller på papper" and offered BankID
 * links for the ~2 s the read took, then said paper only.
 */
type SigningAvailabilityAnswer = SigningAvailabilityView & { known: boolean }

const UNKNOWN: SigningAvailabilityAnswer = { ...SIGNING_UNAVAILABLE_VIEW, known: false }

const KEPT_PREFIX = 'bokforing:signing-availability:v1:'

function keptAnswer(companyId: string | null): SigningAvailabilityAnswer | null {
  if (!companyId) return null
  try {
    const raw = window.localStorage.getItem(KEPT_PREFIX + companyId)
    if (!raw) return null
    const view = JSON.parse(raw) as Partial<SigningAvailabilityView>
    return { offered: view.offered === true, available: view.available === true, arsredovisning: view.arsredovisning === true, known: true }
  } catch {
    // Storage switched off (private browsing) or a copy that does not parse: the page waits for the read, as before.
    return null
  }
}

function keep(companyId: string | null, view: SigningAvailabilityView) {
  if (!companyId) return
  try {
    window.localStorage.setItem(
      KEPT_PREFIX + companyId,
      JSON.stringify({ offered: view.offered, available: view.available, arsredovisning: view.arsredovisning }),
    )
  } catch {
    // Storage full or switched off: the next visit reads the server first, as before.
  }
}

// One read per page load and company: a company switch inside the page reads again (the server answers for the
// active company), so one company's answer is never kept under another's id.
let shared: { companyId: string | null; answer: Promise<SigningAvailabilityAnswer> } | null = null

function readAvailability(companyId: string | null): Promise<SigningAvailabilityAnswer> {
  if (!shared || shared.companyId !== companyId) {
    const answer: Promise<SigningAvailabilityAnswer> = fetchSigningAvailability().then(
      (view) => ({ ...view, known: true }),
      () => {
        if (shared?.answer === answer) shared = null
        return UNKNOWN
      },
    )
    shared = { companyId, answer }
  }
  return shared.answer
}

export function useSigningAvailability(): SigningAvailabilityAnswer {
  const companyId = useCompanyOptional()?.company?.id ?? null
  const [availability, setAvailability] = useState<SigningAvailabilityAnswer>(UNKNOWN)
  // Before the first paint (never on the server, so hydration sees what the server drew).
  // Another company in the same page starts from its own kept answer, or from nothing known.
  useLayoutEffect(() => {
    setAvailability(keptAnswer(companyId) ?? UNKNOWN)
  }, [companyId])
  useEffect(() => {
    let cancelled = false
    void readAvailability(companyId).then((value) => {
      if (value.known) keep(companyId, value)
      if (!cancelled) setAvailability(value)
    })
    return () => {
      cancelled = true
    }
  }, [companyId])
  return availability
}
