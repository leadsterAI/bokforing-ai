'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useFiscalScope } from '@/components/providers/FiscalScopeProvider'
import type { SuggestedVoucherDate } from '@/lib/bookkeeping/suggested-voucher-date'
import { todayIsoStockholm } from '@/lib/dates/iso'

/** What the next blank verifikat takes over from the one just made. */
export interface CreatedVoucher {
  entryDate: string
  /** A12; null for a saved draft, which has no number. */
  voucher: string | null
  /** The series the person picked, kept for the next one; null when it was the form's own default. */
  chosenSeries: string | null
}

/**
 * Verifikat typed one after another: after each one its host shows a blank
 * form instead of closing. `round` is the form's key. A new form per verifikat,
 * not one cleared by hand: a file that failed to attach, a mall's source type
 * or a saldo read before the booking must never follow into the next one.
 */
export function useVoucherRun() {
  const [run, setRun] = useState<{ round: number; previous: CreatedVoucher | null }>({ round: 0, previous: null })
  const next = useCallback(
    (previous: CreatedVoucher) => setRun((r) => ({ round: r.round + 1, previous })),
    [],
  )
  return { ...run, next }
}

interface VoucherDateOptions {
  /** The date handed to the form by what is being booked; nothing is suggested over it. */
  initialDate?: string
  /** Ask which date to open on (suggested-voucher-date.ts). */
  suggest: boolean
  previous: CreatedVoucher | null
  series: string
  /** The series the person picked in this form; null while it is the form's own. */
  pickedSeries: string | null
  /** The person has typed a text or a row. */
  started: boolean
  /** The date is being confirmed or posted: nothing is asked, and an answer on its way is dropped. */
  held: boolean
  /**
   * bokföring.ai: the suggestion read for this form by its page (on the
   * server, for a full load): the date it opens on, so the first picture has
   * it. The form still asks, and its answer has the last word.
   */
  seeded?: { date: string; sameAs: string | null; periodId: string | null } | null
}

/**
 * Whether the form asks which date to open on. A series the person picks
 * always does. One the form falls into itself (the company's default, the
 * receipts series once a receipt is attached, a mall's own) does only while
 * the form is blank and first: a date must not move under rows already typed,
 * and after a verifikat the date stays.
 */
export function asksForVoucherDate(
  form: Pick<VoucherDateOptions, 'suggest' | 'series' | 'pickedSeries' | 'started'> & { hasPrevious: boolean },
): boolean {
  if (!form.suggest || !form.series) return false
  return form.pickedSeries === form.series || (!form.hasPrevious && !form.started)
}

/**
 * The form's date: the one handed to it, else the one of the verifikat made
 * just before, else the suggestion for the series, else today. It follows the
 * series until the person sets a date, and never after. `sameAs` names the
 * verifikat the date is taken from while it still is.
 */
export function useVoucherDate({ initialDate, suggest, previous, series, pickedSeries, started, held, seeded = null }: VoucherDateOptions) {
  const { periodId, ready } = useFiscalScope()
  // Read for the year the form asks for (the app's, known from the first
  // render once the layout kept it), else not used.
  const seed = seeded && ready && seeded.periodId === periodId ? seeded : null
  const [entryDate, setEntryDate] = useState(initialDate ?? previous?.entryDate ?? seed?.date ?? todayIsoStockholm())
  const [sameAs, setSameAs] = useState(previous ? previous.voucher : (seed?.sameAs ?? null))
  const settled = useRef(false)
  const asks = ready && !held && asksForVoucherDate({ suggest, series, pickedSeries, started, hasPrevious: previous !== null })
  const previousDate = previous?.entryDate ?? null
  const previousVoucher = previous?.voucher ?? null
  useEffect(() => {
    if (!asks || settled.current) return
    const request = new AbortController()
    const query = new URLSearchParams({ series })
    if (periodId) query.set('period_id', periodId)
    fetch(`/api/bookkeeping/voucher-sequences/suggested-date?${query}`, { signal: request.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((body: { data: SuggestedVoucherDate | null } | null) => {
        if (!body || settled.current || request.signal.aborted) return
        setEntryDate(body.data?.date ?? previousDate ?? todayIsoStockholm())
        setSameAs(body.data ? body.data.voucher : previousVoucher)
      })
      .catch(() => {
        // The date stays as it is.
      })
    return () => request.abort()
  }, [asks, series, periodId, previousDate, previousVoucher])

  const chooseDate = useCallback((date: string) => {
    settled.current = true
    setEntryDate(date)
    setSameAs(null)
  }, [])

  /** The person is typing in the date field: an answer now would replace half a date. */
  const holdDate = useCallback(() => {
    settled.current = true
  }, [])

  return { entryDate, chooseDate, holdDate, sameAs }
}
