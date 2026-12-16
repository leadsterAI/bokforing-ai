'use client'

import { useEffect, useRef } from 'react'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'

/**
 * Underlag as a flow (UI v2 PR 7): Saknas → Inkommet → Tolkat → Matchat →
 * Bokfört, one flat bar with the number of documents at each step. It is
 * the page's only status picker: each cell is one of the workspace's
 * filters (missing / all / todo / linked / booked). Saknas is the step
 * before arrival, a purchase with no document yet. Inkommet and Tolkat
 * happen without the user. Archiving is what booking does (BFL 7 kap.),
 * not a step of its own, so there is no Arkiverat cell.
 */
export const INBOX_PIPE_STAGES = ['missing', 'incoming', 'parsed', 'matched', 'booked'] as const
export type InboxPipeStage = (typeof INBOX_PIPE_STAGES)[number]

const AUTO: ReadonlySet<InboxPipeStage> = new Set(['incoming', 'parsed'])

export function InboxPipeline({
  counts,
  active,
  onSelect,
}: {
  counts: Record<InboxPipeStage, number>
  active: InboxPipeStage | null
  onSelect: (stage: InboxPipeStage) => void
}) {
  const t = useTranslations('inbox_workspace')
  // Whichever cell is chosen is in view, also where the strip scrolls.
  const activeRef = useRef<HTMLButtonElement | null>(null)
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [active])
  return (
    // Every cell keeps its words. Beside both menus (985 px) and on a phone
    // the equal cells left a label 17 px ("S..", "To..."): the cells now
    // grow from their words, the strip scrolls sideways when they do not
    // fit, and "auto" (a secondary marker) shows only where the strip itself
    // is 40rem wide (@container).
    <div
      className="@container flex min-w-0 flex-1 overflow-x-auto [scrollbar-width:none]"
      role="tablist"
      aria-label={t('pipe_aria')}
    >
      {INBOX_PIPE_STAGES.map((s) => {
        const on = active === s
        return (
          <button
            key={s}
            ref={on ? activeRef : undefined}
            type="button"
            role="tab"
            aria-selected={on}
            title={t(`pipe_${s}_help`)}
            onClick={() => onSelect(s)}
            className={cn(
              'flex h-10 shrink-0 grow items-center justify-center gap-2 whitespace-nowrap border-r-hairline px-3 text-xs transition-colors duration-150 last:border-r-0',
              on ? 'bg-secondary text-foreground shadow-[inset_0_-2px_0_hsl(var(--foreground))]' : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground',
            )}
          >
            <span>{t(`pipe_${s}`)}</span>
            {AUTO.has(s) && <span className="hidden text-xs text-muted-foreground @[40rem]:inline">{t('pipe_auto')}</span>}
            <span
              className={cn('font-medium tabular-nums', s === 'missing' && counts[s] > 0 ? 'text-warning' : 'text-foreground')}
              data-ph-mask
            >
              {counts[s] || '–'}
            </span>
          </button>
        )
      })}
    </div>
  )
}
