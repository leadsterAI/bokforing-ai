'use client'

import { useState } from 'react'
import useSWR from 'swr'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { LoadError } from '@/components/ui/empty-state'
import { AttnLine } from '@/components/ui/attn-line'
import { RowFailure } from '@/components/ui/row-failure'
import { TD_CLASS, LIST_BLEED_CLASS } from '@/components/ui/dry-table'
import { useToast } from '@/components/ui/use-toast'
import { useViewerLock } from '@/components/ui/viewer-lock'
import { cn, formatCurrency } from '@/lib/utils'
import { getErrorMessage } from '@/lib/errors/get-error-message'
import type { AutoBookingRule } from '@/app/api/grants/route'

async function fetchAutoRules(url: string): Promise<AutoBookingRule[]> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`${url} ${res.status}`)
  return ((await res.json()) as { data?: AutoBookingRule[] }).data ?? []
}

async function post(url: string): Promise<{ ok: boolean; status: number; json: Record<string, unknown> }> {
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>
  return { ok: res.ok, status: res.status, json }
}

/**
 * Bokförs av sig själv (bokföring.ai, Rasmus 25 Dec: "shown in plain words
 * and easy to turn off"): the rules a person said yes to after approving the
 * same booking twice (lib/grants). Each says who, what it books and up to
 * how much; Stäng av is always shown and takes one press: it stages the
 * revocation and approves it at once, as Att göra's Återkalla does, since it
 * only takes authority away. Kept answers (SWR) on a reload.
 */
export default function AutoBookingRules() {
  const t = useTranslations('auto_rules')
  const { toast } = useToast()
  const { canWrite, lockedTitle } = useViewerLock()
  const { data, error, isLoading, mutate } = useSWR<AutoBookingRule[]>('/api/grants', fetchAutoRules)
  const [busy, setBusy] = useState<string | null>(null)
  const [failure, setFailure] = useState<{ grantId: string; text: string } | null>(null)

  async function turnOff(rule: AutoBookingRule) {
    setFailure(null)
    setBusy(rule.grant_id)
    try {
      const staged = await post(`/api/grants/${encodeURIComponent(rule.grant_id)}/revoke`)
      const operationId = (staged.json.data as { operation_id?: string } | undefined)?.operation_id
      if (!staged.ok || !operationId) {
        setFailure({ grantId: rule.grant_id, text: `${t('off_failed')}: ${getErrorMessage(staged.json, { statusCode: staged.status })}` })
        return
      }
      const committed = await post(`/api/pending-operations/${encodeURIComponent(operationId)}/commit`)
      if (committed.status === 403) {
        // Only an owner or admin turns a rule off; the revocation waits for one in Att godkänna.
        toast({ title: t('off_waits') })
        return
      }
      if (!committed.ok) {
        setFailure({ grantId: rule.grant_id, text: `${t('off_failed')}: ${getErrorMessage(committed.json, { statusCode: committed.status })}` })
        return
      }
      toast({ title: t('off_done', { counterparty: rule.counterparty }) })
      await mutate((rules) => rules?.filter((r) => r.grant_id !== rule.grant_id), { revalidate: true })
    } finally {
      setBusy(null)
    }
  }

  const rules = data ?? []
  return (
    <section className="stagger-enter space-y-3" aria-labelledby="auto-rules-title">
      <div className="space-y-1">
        <h2 id="auto-rules-title" className="text-[15px] font-medium text-strong">
          {t('title')}
        </h2>
        {rules.length > 0 && <p className="text-[13px] text-muted-foreground">{t('lead')}</p>}
      </div>

      {/* A failed refresh keeps the rows under one line. */}
      {error && data && <AttnLine action={{ label: t('retry'), onClick: () => void mutate() }}>{t('refresh_failed')}</AttnLine>}

      {error && !data ? (
        <LoadError title={t('load_failed')} onRetry={() => void mutate()} />
      ) : isLoading ? (
        // Shaped as the answer most companies get, the two lines of none yet, so nothing jumps when it comes.
        <div aria-busy className="animate-late space-y-2 pt-0.5">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-4 w-full max-w-xl" />
        </div>
      ) : rules.length === 0 ? (
        <div className="space-y-0.5 text-[13px] text-muted-foreground">
          <p>{t('empty')}</p>
          <p>{t('empty_how')}</p>
        </div>
      ) : (
        <div className={LIST_BLEED_CLASS}>
          <table className="w-full border-collapse text-[13px]">
            <tbody>
              {rules.map((rule) => (
                    <tr key={rule.grant_id} className="align-top">
                      <td className={cn(TD_CLASS, 'w-full')}>
                        <span className="font-medium">{rule.counterparty}</span>
                        {/* Whole, in plain words: it wraps, never cut. */}
                        <span className="text-muted-foreground">
                          {' '}
                          {t(rule.kind === 'supplier_invoice' ? 'row_supplier' : 'row_bank', {
                            booking: rule.booking,
                            limit: formatCurrency(rule.limit_sek, 'SEK', { maximumFractionDigits: 0 }),
                          })}
                        </span>
                        <RowFailure className="mt-1">{failure?.grantId === rule.grant_id ? failure.text : null}</RowFailure>
                      </td>
                      <td className={cn(TD_CLASS, 'py-2 text-right')}>
                        <Button
                          variant="outline"
                          disabled={!canWrite || busy !== null}
                          title={lockedTitle}
                          loading={busy === rule.grant_id}
                          onClick={() => void turnOff(rule)}
                          aria-label={t('off_label', { counterparty: rule.counterparty })}
                        >
                          {t('off')}
                        </Button>
                      </td>
                    </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
