'use client'

import useSWR from 'swr'
import { createClient } from '@/lib/supabase/client'
import { REFERENCE_SWR_OPTIONS } from '@/lib/reference-data/hooks'
import { distinctSeries, readSeriesInUse, seriesFilterLetters } from '@/lib/bookkeeping/series-filter-letters'

/** The series the company has numbered vouchers in, cached per company like the other reference data. */
function useSeriesRead(companyId: string | null | undefined) {
  return useSWR(
    companyId ? ['voucher-series-in-use', companyId] : null,
    ([, id]: [string, string]) => readSeriesInUse(createClient(), id),
    REFERENCE_SWR_OPTIONS,
  )
}

/**
 * The series letters the verifikat list's filter offers: the ones the
 * company has numbered vouchers in (crm#1680).
 */
export function useSeriesFilterLetters(companyId: string | null | undefined, active: string): string[] {
  const { data, error } = useSeriesRead(companyId)
  return seriesFilterLetters(error ? null : (data ?? []), active === 'all' ? null : active)
}

/** Every series in use, also the names an SIE import carried in. Empty until read, or when the read fails. */
export function useSeriesInUse(companyId: string | null | undefined): string[] {
  return useSeriesInUseRead(companyId).series
}

/**
 * bokföring.ai: the series in use, and whether their first read is still on its
 * way (false once it came or failed), so a form can hold the place of the choice
 * they make until it is known (our rule: the finished layout on the first paint).
 */
export function useSeriesInUseRead(companyId: string | null | undefined): { series: string[]; loading: boolean } {
  const { data, error, isLoading } = useSeriesRead(companyId)
  return { series: distinctSeries(data ?? []), loading: Boolean(companyId) && isLoading && !data && !error }
}
