'use client'

import { useEffect, useMemo, useState } from 'react'
import { useCompanyOptional } from '@/contexts/CompanyContext'
import { chunk } from '@/lib/utils'
import type { SupplierInvoicePaymentFacts } from '@/lib/supplier-invoices/payment-facts'
import { proofClaimHolds } from '@/lib/supplier-invoices/payment-state'
import { todayIsoStockholm } from '@/lib/dates/iso'

/** Ids per request (the route's own ceiling). */
const IDS_PER_REQUEST = 100

type Facts = Readonly<Record<string, SupplierInvoicePaymentFacts>>

/**
 * Which of the wanted invoices to read: those not read yet, read at another
 * version, or whose "ingen betalning hittad" was said from bank feeds that are
 * no longer fresh (proofClaimHolds). The cache is keyed on the invoice and on
 * the coverage its proof stood on.
 */
export function paymentFactsToRead(
  wanted: ReadonlyArray<{ id: string; version?: string | null }>,
  held: ReadonlyMap<string, string>,
  facts: Facts,
  today: string,
): Array<{ id: string; version: string }> {
  return wanted
    .map((w) => ({ id: w.id, version: w.version ?? '' }))
    .filter(({ id, version }) => {
      const proof = facts[id]?.proof
      return held.get(id) !== version || (proof?.searched_without_hit === true && !proofClaimHolds(proof, today))
    })
}

/**
 * What the payment state of the supplier invoices on screen is read off, by
 * the id asked with (GET /api/supplier-invoices/payment-facts): the whole
 * state for a surface that only knows an id, the proof for a list that
 * already holds the rows. `by: 'verifikat'` asks with the verifikat that
 * booked the invoices (Alla inköp).
 *
 * `version` is anything that changes when the invoice did (its updated_at):
 * the facts are then read again, and the ones read before stay on screen
 * meanwhile. Only what is missing is asked for, a request at a time, so a
 * list that grows never reads its first rows again. An invoice without facts
 * shows the state its own row gives; a failed read leaves it there.
 */
export function useSupplierInvoicePaymentFacts(
  wanted: ReadonlyArray<{ id: string; version?: string | null }>,
  options: { by?: 'invoice' | 'verifikat' } = {},
): Facts {
  return useSupplierInvoicePaymentFactsRead(wanted, options).facts
}

/**
 * bokföring.ai: the facts, and which of the wanted are still being read
 * (`reading`), so a list can hold the place the state will take and nothing
 * moves when it comes (our rule: the finished layout on the first paint). An
 * id whose read failed is no longer reading: every wait on it ends.
 */
export function useSupplierInvoicePaymentFactsRead(
  wanted: ReadonlyArray<{ id: string; version?: string | null }>,
  { by = 'invoice' }: { by?: 'invoice' | 'verifikat' } = {},
): { facts: Facts; reading: ReadonlySet<string> } {
  const companyId = useCompanyOptional()?.company?.id ?? null
  // The facts, and the version each was read at.
  const [read, setRead] = useState<{ facts: Facts; held: ReadonlyMap<string, string> }>(() => ({ facts: {}, held: new Map() }))
  const facts = read.facts
  const today = todayIsoStockholm()
  // Changes when an invoice's version does, or when the coverage of a claim it holds runs out.
  const toRead = paymentFactsToRead(wanted, read.held, facts, today)
  const key = toRead.map((w) => `${w.id}@${w.version}`).join(',')
  // The reads that failed (id@version): they show the state their own row gives.
  const [failed, setFailed] = useState<ReadonlySet<string>>(() => new Set())
  // Without a company nothing is asked for, so nothing is on its way.
  const reading = useMemo(
    () => new Set(companyId && key ? key.split(',').filter((part) => !failed.has(part)).map((part) => part.split('@')[0]) : []),
    [companyId, key, failed],
  )

  useEffect(() => {
    if (!companyId || !key) return
    const missing = key.split(',').map((part) => part.split('@') as [string, string])
    let stopped = false
    void (async () => {
      const parts = chunk(missing, IDS_PER_REQUEST)
      // This part and the ones after it, which are then never asked for.
      const giveUp = (from: number) => {
        if (stopped) return
        const ended = parts.slice(from).flat().map(([id, version]) => `${id}@${version}`)
        setFailed((prev) => new Set([...prev, ...ended]))
      }
      for (const [index, part] of parts.entries()) {
        try {
          const param = by === 'verifikat' ? 'verifikat_ids' : 'ids'
          const res = await fetch(`/api/supplier-invoices/payment-facts?${param}=${part.map(([id]) => id).join(',')}`)
          if (stopped) return
          if (!res.ok) return giveUp(index)
          const { data } = (await res.json()) as { data: Facts }
          if (stopped) return
          setRead((prev) => {
            const held = new Map(prev.held)
            for (const [id, version] of part) held.set(id, version)
            return { facts: { ...prev.facts, ...data }, held }
          })
        } catch {
          // Unread: each row keeps the state its own facts give, with less beside it.
          return giveUp(index)
        }
      }
    })()
    return () => {
      stopped = true
    }
  }, [companyId, key, by])

  return { facts, reading }
}
