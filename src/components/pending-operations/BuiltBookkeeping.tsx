'use client'

// The verifikat a proposal's approval builds at the click (a supplier invoice
// from the inbox), for the review's Visa bokföringen: its preview states no
// rows, so they are asked of the server when the person opens the
// bookkeeping (GET /api/pending-operations/[id]/verifikat, the approval's own
// code, writing nothing), and asked again at each opening, since what the
// approval books can change between two (the VAT registration, the supplier,
// the fiscal year).

import { useEffect, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { AttnLine } from '@/components/ui/attn-line'
import { LateReveal, Skeleton } from '@/components/ui/skeleton'
import type { PostingLineLike } from '@/lib/bookkeeping/voucher-line-view'
import type { ApprovalVerifikatAnswer } from '@/lib/pending-operations/built-at-approval'
import type { PendingOperation } from '@/types'
import { askBuiltVerifikat } from './built-verifikat'
import { StagedLinesTable } from './OperationPreview'
import { ReviewTitleContext } from './preview-parts'
import { useProposalTitle } from './proposal-title'

type Rows = { state: 'asking' } | { state: 'answered'; answer: ApprovalVerifikatAnswer } | { state: 'failed' }

/** Mounted when the bookkeeping is opened: each opening asks once. */
export function BuiltBookkeeping({ op }: { op: Pick<PendingOperation, 'id' | 'title' | 'title_i18n' | 'operation_type'> }) {
  const t = useTranslations('pending')
  const locale = useLocale()
  const titleOf = useProposalTitle()
  const [rows, setRows] = useState<{ id: string; rows: Rows } | null>(null)
  useEffect(() => {
    let current = true
    askBuiltVerifikat(op.id).then(
      (answer) => {
        if (current) setRows({ id: op.id, rows: { state: 'answered', answer } })
      },
      () => {
        if (current) setRows({ id: op.id, rows: { state: 'failed' } })
      },
    )
    return () => {
      current = false
    }
  }, [op.id])
  const shown: Rows = rows?.id === op.id ? rows.rows : { state: 'asking' }
  if (shown.state === 'asking') {
    return (
      <LateReveal className="space-y-1.5">
        <Skeleton className="h-4 w-full rounded-sm" />
        <Skeleton className="h-4 w-full rounded-sm" />
        <Skeleton className="h-4 w-full rounded-sm" />
      </LateReveal>
    )
  }
  if (shown.state === 'failed') return <p className="text-[13px] text-muted-foreground">{t('preview_link_lines_failed')}</p>
  const { answer } = shown
  if (answer.posts === 'refused') return <AttnLine>{locale === 'en' ? answer.message_en : answer.message_sv}</AttnLine>
  if (answer.posts === 'at_approval') return <p className="text-[13px] text-muted-foreground">{t('approve_preview_rate_at_approval')}</p>
  if (answer.posts === 'nothing') return <p className="text-[13px] text-muted-foreground">{t('approve_preview_books_nothing')}</p>
  return (
    // A line text the title already says is not repeated on every row.
    <ReviewTitleContext.Provider value={titleOf(op)}>
      <div className="space-y-2" data-ph-mask="">
        {answer.verifikat.map((entry, index) => (
          <StagedLinesTable key={index} lines={entry.lines as PostingLineLike[]} showTotals />
        ))}
      </div>
    </ReviewTitleContext.Provider>
  )
}
