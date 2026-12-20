'use client'

import { formatVoucher } from '@/lib/bookkeeping/voucher-series-resolver'
import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { EllipsisHorizontalIcon } from '@/components/icons'
import { VoucherPeekLink } from '@/components/bookkeeping/VoucherPeekLink'
import { Button } from '@/components/ui/button'
import { useViewerLock } from '@/components/ui/viewer-lock'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { EmptyState } from '@/components/ui/empty-state'
import { QUIET_LINK_CLASS, TH_CLASS, TD_CLASS, WRAP_WHOLE_CLASS } from '@/components/ui/dry-table'
import { formatDate, cn, formatRowAmount } from '@/lib/utils'
import type { TransactionWithInvoice } from './transaction-types'

/**
 * "Granska migrerad historik": the review surface for journal-entry match
 * suggestions the reconciliation sweep persisted (the 0.75-0.89 band). Each
 * row shows the bank transaction beside its suggested verifikat, which opens
 * in a side panel so it can be read before it is confirmed; confirming
 * goes through the server-side revalidating bulk endpoint, so a stale pair
 * degrades to a reported skip, never a wrong link. Per-row fallbacks: open the
 * match dialog to pick another verifikat, or reject the suggestion (the row
 * returns to the ordinary "Att bokföra" flow as backstop).
 */
interface SuggestionReviewListProps {
  items: TransactionWithInvoice[]
  /** Bulk/single confirm: resolves when the API call and list refresh are done. */
  onConfirm: (transactionIds: string[]) => Promise<void>
  onReject: (transactionIds: string[]) => Promise<void>
  onOpenMatchVoucher: (tx: TransactionWithInvoice) => void
  onRerunMatching: () => Promise<void>
  rerunning: boolean
}

export function SuggestionReviewList({
  items,
  onConfirm,
  onReject,
  onOpenMatchVoucher,
  onRerunMatching,
  rerunning,
}: SuggestionReviewListProps) {
  const t = useTranslations('tx_review')
  const { canWrite, lockedTitle } = useViewerLock()
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set())
  const [bulkBusy, setBulkBusy] = useState(false)

  const runRows = async (ids: string[], action: (ids: string[]) => Promise<void>) => {
    setBusyIds((prev) => new Set([...prev, ...ids]))
    try {
      await action(ids)
    } finally {
      setBusyIds((prev) => {
        const next = new Set(prev)
        for (const id of ids) next.delete(id)
        return next
      })
    }
  }

  const confirmAll = async () => {
    setBulkBusy(true)
    try {
      await runRows(items.map((i) => i.id), onConfirm)
    } finally {
      setBulkBusy(false)
    }
  }

  // The suggested verifikat on a phone's card: number (opens it beside the list), date and how sure the match is.
  const suggestionOf = (tx: TransactionWithInvoice) => {
    const voucher = tx.potential_voucher
    if (!voucher) return <span className="text-muted-foreground">{t('suggestion_gone')}</span>
    return (
      <span className="tabular-nums">
        <VoucherPeekLink entryId={voucher.journal_entry_id} className={QUIET_LINK_CLASS}>
          {formatVoucher(voucher)}
        </VoucherPeekLink>
        <span className="text-muted-foreground">
          {' · '}
          {formatDate(voucher.entry_date)}
          {typeof tx.potential_match_confidence === 'number' && (
            <> {' · '}{Math.round(tx.potential_match_confidence * 100)} %</>
          )}
        </span>
      </span>
    )
  }

  // Bekräfta and the row's menu, the same in the table and on a phone's card.
  const actionsOf = (tx: TransactionWithInvoice, align: 'justify-end' | 'justify-start') => {
    const busy = busyIds.has(tx.id)
    const voucher = tx.potential_voucher
    return (
      <div className={cn('flex items-center gap-1', align)}>
        <Button
          variant="outline"
          disabled={!canWrite || bulkBusy || !voucher}
          title={lockedTitle}
          loading={busy}
          onClick={() => void runRows([tx.id], onConfirm)}
        >
          {busy ? null : t('confirm')}
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              size="icon"
              variant="ghost"
              disabled={!canWrite || busy || bulkBusy}
              aria-label={t('row_menu')}
            >
              <EllipsisHorizontalIcon className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align={align === 'justify-end' ? 'end' : 'start'}>
            <DropdownMenuItem onClick={() => onOpenMatchVoucher(tx)}>
              {t('open_match_dialog')}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => void runRows([tx.id], onReject)}>
              {t('reject')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    )
  }

  return (
    // A container: how many columns fit depends on the list's own width (beside
    // both menus a 985 px window leaves it about 571 px, a 768 px tablet about
    // 354 px), not the screen's. All seven from 45rem; below it the match score
    // gives way (the verifikat it names says the rest); below 35rem each pair is a card.
    <div className="space-y-4 @container">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Nothing left: the empty state below says so, not "0 banktransaktioner matchar". */}
        {items.length > 0 && (
          <p className="text-xs text-muted-foreground">
            {t('intro', { count: items.length })}
          </p>
        )}
        <div className="ml-auto flex items-center gap-2">
          <Button
            variant="outline"
            disabled={!canWrite || bulkBusy}
            title={lockedTitle}
            loading={rerunning}
            onClick={() => void onRerunMatching()}
          >
            {t('rerun')}
          </Button>
          {items.length > 0 && (
            <Button disabled={!canWrite} title={lockedTitle} loading={bulkBusy} onClick={() => void confirmAll()}>
              {t('confirm_all', { count: items.length })}
            </Button>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <EmptyState title={t('empty_title')} description={t('empty_description')} />
      ) : (
        <>
          <div className="-mx-2 overflow-x-auto @max-[35rem]:hidden">
            <table className="w-full border-collapse text-[13px]">
              <thead>
                <tr>
                  <th className={TH_CLASS}>{t('th_date')}</th>
                  <th className={TH_CLASS}>{t('th_description')}</th>
                  <th className={cn(TH_CLASS, 'text-right')}>{t('th_amount')}</th>
                  <th className={cn(TH_CLASS, '@max-[45rem]:whitespace-normal')}>{t('th_suggestion')}</th>
                  <th className={TH_CLASS}>{t('th_voucher_date')}</th>
                  <th className={cn(TH_CLASS, 'hidden text-right @[45rem]:table-cell')}>{t('th_confidence')}</th>
                  <th className={TH_CLASS} aria-label={t('th_actions')} />
                </tr>
              </thead>
              <tbody className="stagger-enter">
                {items.map((tx) => {
                  const voucher = tx.potential_voucher
                  return (
                  <tr key={tx.id} className="group transition-colors duration-150 hover:bg-secondary/35">
                    <td className={cn(TD_CLASS, 'whitespace-nowrap date-figures text-muted-foreground')}>
                      {formatDate(tx.date)}
                    </td>
                    <td className={cn(TD_CLASS, 'max-w-[280px]')}>
                      {/* Whole and wrapped, as on Bankrader: never cut ("JOHAN LIND…" at 985). */}
                      <span lang="sv" className={cn('min-w-0', WRAP_WHOLE_CLASS)}>{tx.description}</span>
                    </td>
                    <td className={cn(TD_CLASS, 'whitespace-nowrap text-right tabular-nums')}>
                      {formatRowAmount(tx.amount, tx.currency)}
                    </td>
                    {voucher ? (
                      <>
                        <td className={cn(TD_CLASS, 'whitespace-nowrap')}>
                          <VoucherPeekLink entryId={voucher.journal_entry_id} className={QUIET_LINK_CLASS}>
                            {formatVoucher(voucher)}
                          </VoucherPeekLink>
                        </td>
                        <td className={cn(TD_CLASS, 'whitespace-nowrap date-figures text-muted-foreground')}>
                          {formatDate(voucher.entry_date)}
                        </td>
                        <td className={cn(TD_CLASS, 'hidden whitespace-nowrap text-right tabular-nums text-muted-foreground @[45rem]:table-cell')}>
                          {typeof tx.potential_match_confidence === 'number' &&
                            `${Math.round(tx.potential_match_confidence * 100)} %`}
                        </td>
                      </>
                    ) : (
                      <>
                        <td colSpan={3} className={cn(TD_CLASS, 'hidden whitespace-nowrap text-muted-foreground @[45rem]:table-cell')}>
                          {t('suggestion_gone')}
                        </td>
                        {/* Without the score's column the message spans two. */}
                        <td colSpan={2} className={cn(TD_CLASS, 'whitespace-nowrap text-muted-foreground @[45rem]:hidden')}>
                          {t('suggestion_gone')}
                        </td>
                      </>
                    )}
                    <td className={cn(TD_CLASS, 'whitespace-nowrap text-right')}>{actionsOf(tx, 'justify-end')}</td>
                  </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {/* Without room for the columns (a phone, a tablet beside both menus) each pair is a card, its Bekräfta in view. */}
          <ul className="stagger-enter border-t-hairline @min-[35rem]:hidden">
            {items.map((tx) => (
              <li key={tx.id} className="border-b-hairline py-3">
                <div className="flex items-start justify-between gap-3 text-[13px]">
                  <span className="min-w-0 break-words">{tx.description}</span>
                  <span className="whitespace-nowrap tabular-nums">{formatRowAmount(tx.amount, tx.currency)}</span>
                </div>
                <p className="date-figures mt-0.5 text-[12px] text-muted-foreground">{formatDate(tx.date)}</p>
                <p className="mt-2 text-[13px]">
                  <span className="text-muted-foreground">{t('th_suggestion')}: </span>
                  <span className="date-figures">{suggestionOf(tx)}</span>
                </p>
                <div className="mt-2.5">{actionsOf(tx, 'justify-start')}</div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
