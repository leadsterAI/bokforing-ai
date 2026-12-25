'use client'

import { useEffect, useRef } from 'react'
import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import { useDocumentReading } from '@/lib/launch/use-document-reading'
import { WaitText } from '@/components/ui/wait-line'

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
/** Where no document is read (no AI provider), nothing arrives or is read by itself: an upload is a
 *  person's or an agent's, and Tolkat holds what a person filled in. */
const NONE_AUTO: ReadonlySet<InboxPipeStage> = new Set()
const UNREAD_HELP: Partial<Record<InboxPipeStage, string>> = { incoming: 'pipe_incoming_help_unread', parsed: 'pipe_parsed_help_unread' }

export function InboxPipeline({
  counts,
  active,
  onSelect,
}: {
  /** bokföring.ai: null while a count is on its way and none is kept (a bar the size of a count). */
  counts: Record<InboxPipeStage, number | null>
  active: InboxPipeStage | null
  onSelect: (stage: InboxPipeStage) => void
}) {
  const t = useTranslations('inbox_workspace')
  const unread = useDocumentReading() === false
  const auto = unread ? NONE_AUTO : AUTO
  // Whichever cell is chosen is in view, also where the strip scrolls.
  const activeRef = useRef<HTMLButtonElement | null>(null)
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [active])
  return (
    // Below xl (where the page stacks its panes, beside the sidebar) the five steps fit only with
    // each name above its count, so the bar takes its own line; from xl the two sit side by side.
    // Every cell keeps its whole name (no "…", which Safari answers with a box of its own): a cell
    // is never narrower than its words, and where five cannot fit (a 320 px phone) the strip
    // scrolls sideways with the chosen cell kept in view.
    <div
      className="flex min-w-0 basis-full overflow-x-auto [scrollbar-width:none] xl:flex-1 xl:basis-auto"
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
            title={t((unread && UNREAD_HELP[s]) || `pipe_${s}_help`)}
            onClick={() => onSelect(s)}
            className={cn(
              'flex min-h-10 min-w-fit flex-1 flex-col items-center justify-center gap-0.5 border-r-hairline px-1 py-1 text-xs transition-colors duration-150 last:border-r-0 xl:h-10 xl:flex-row xl:gap-2 xl:px-2 xl:py-0',
              on ? 'bg-secondary text-foreground shadow-[inset_0_-2px_0_hsl(var(--foreground))]' : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground',
            )}
          >
            <span className="whitespace-nowrap">{t(`pipe_${s}`)}</span>
            {auto.has(s) && <span className="sr-only text-xs text-muted-foreground xl:not-sr-only xl:inline">{t('pipe_auto')}</span>}
            <span
              className={cn('font-medium tabular-nums', s === 'missing' && (counts[s] ?? 0) > 0 ? 'text-warning' : 'text-foreground')}
              data-ph-mask
            >
              {/* Zero reads 0, as in every other tab strip's count: a lone "-" stood for nothing. */}
              {counts[s] ?? <WaitText>0</WaitText>}
            </span>
          </button>
        )
      })}
    </div>
  )
}
