'use client'

import { useCallback } from 'react'
import useSWR from 'swr'
import { useCompanyOptional } from '@/contexts/CompanyContext'
import { useLaunchAvailability } from '@/lib/launch/use-launch-availability'

/** The fields of a month's AGI deadline the run page reads. */
export interface AgiPeriodDeadline {
  id: string
  is_completed: boolean
  /** When it was ticked off: the filing day at midday UTC when one was given. */
  completed_at: string | null
  /** The moment of the tick (markStandsForPay reads the later of the two). */
  status_changed_at: string | null
}

/**
 * The month's arbetsgivardeklaration deadline in a list of deadlines
 * (tax_deadline_type arbetsgivardeklaration, tax_period YYYY-MM, the
 * deadline generator's key, lib/tax/deadline-config.ts), or null.
 */
export function findAgiPeriodDeadline(rows: unknown, period: string): AgiPeriodDeadline | null {
  if (!Array.isArray(rows)) return null
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue
    const r = row as Record<string, unknown>
    if (r.tax_deadline_type !== 'arbetsgivardeklaration' || r.tax_period !== period) continue
    if (typeof r.id !== 'string') continue
    return {
      id: r.id,
      is_completed: r.is_completed === true,
      completed_at: typeof r.completed_at === 'string' ? r.completed_at : null,
      status_changed_at: typeof r.status_changed_at === 'string' ? r.status_changed_at : null,
    }
  }
  return null
}

async function fetchAgiDeadline([url, period]: readonly [string, string, string | null]): Promise<AgiPeriodDeadline | null> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${url} ${res.status}`)
  return findAgiPeriodDeadline(((await res.json()) as { data?: unknown } | null)?.data, period)
}

/**
 * Where this installation has no Skatteverket connection (lib/launch), the
 * AGI is filed on Skatteverket's website and no kvittens ever comes back
 * here. The person records the filing by ticking the month's AGI deadline
 * off with the day it was filed (POST /api/deadlines/:id/complete), from the
 * run's AGI panel or from Frister: that deadline is what the run page reads,
 * so a filed month stops asking for its AGI. The AGI generator still counts
 * only a kvittens as filed (lib/deadlines/agi-period-filed.ts).
 *
 * `period` is the redovisningsperiod, YYYY-MM; null skips the read, and so
 * does an installation with the connection. `deadline` is null until read,
 * and when the month has none.
 */
export function useAgiFiledOutside(period: string | null): {
  /** True once the launch answer says there is no connection to file through. */
  closed: boolean
  deadline: AgiPeriodDeadline | null
  refresh: () => void
} {
  const companyId = useCompanyOptional()?.company?.id ?? null
  const closed = useLaunchAvailability()?.skatteverket === false
  const { data, mutate } = useSWR(
    period && closed ? (['/api/deadlines?type=tax', period, companyId] as const) : null,
    fetchAgiDeadline,
    { shouldRetryOnError: false },
  )
  const refresh = useCallback(() => {
    void mutate()
  }, [mutate])
  return { closed, deadline: data ?? null, refresh }
}
