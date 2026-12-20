'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { Badge } from '@/components/ui/badge'
import { LIST_BLEED_CLASS, ShowMoreFooter, TAP_AREA_CLASS, TD_CLASS, TH_CLASS } from '@/components/ui/dry-table'
import type { ClientDeadline } from '@/lib/clients/aggregate'
import { keepShortTail } from '@/lib/clients/keep-short-tail'
import { cn, formatDate } from '@/lib/utils'
import { useEnterClient } from './use-enter-client'

/** How many rows show at first, and how many more each press adds. */
const STEP = 10

/**
 * The byrå's Hem: each client's nearest deadline, the most pressing first. A
 * row opens the client on its own deadlines. Fixed columns, so a long name or
 * title wraps in whole words in its own column (never a CSS "…", our rule),
 * the day goes under the title where there is no room beside it, and the
 * page never scrolls sideways.
 */
export function ByraDeadlines({ rows }: { rows: Array<{ companyId: string; name: string; deadline: ClientDeadline }> }) {
  const t = useTranslations('clients')
  const { pendingId, enter } = useEnterClient()
  const [shown, setShown] = useState(STEP)
  const visible = rows.slice(0, shown)
  return (
    <div>
      <div className={LIST_BLEED_CLASS}>
        <table className="w-full table-fixed border-collapse text-[13px]">
          <thead>
            <tr>
              <th className={cn(TH_CLASS, 'w-[38%] md:w-[30%]')}>{t('col_company')}</th>
              <th className={TH_CLASS}>{t('col_next_deadline')}</th>
            </tr>
          </thead>
          <tbody className="stagger-enter">
            {visible.map(({ companyId, name, deadline }) => (
              <tr
                key={companyId}
                onClick={() => void enter(companyId, '/deadlines')}
                className={cn('cursor-pointer transition-colors duration-150 hover:bg-secondary/35', pendingId && pendingId !== companyId && 'opacity-50')}
              >
                <td className={TD_CLASS}>
                  <button
                    type="button"
                    disabled={pendingId !== null}
                    onClick={(event) => {
                      event.stopPropagation()
                      void enter(companyId, '/deadlines')
                    }}
                    // One line of name is 20 px: on touch it takes the row's 40 px (TAP_AREA_CLASS).
                    className={cn('block w-full rounded-md text-left font-medium text-foreground text-pretty focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70', TAP_AREA_CLASS)}
                  >
                    {keepShortTail(name)}
                  </button>
                </td>
                <td className={TD_CLASS}>
                  <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                    {deadline.urgency === 'overdue' && <Badge variant="destructive">{t('deadline_overdue')}</Badge>}
                    {deadline.urgency === 'action_needed' && <Badge variant="warning">{t('deadline_action_needed')}</Badge>}
                    <span className={cn('text-pretty', deadline.urgency === 'upcoming' && 'text-muted-foreground')}>{keepShortTail(deadline.title)}</span>
                    <span className="whitespace-nowrap tabular-nums text-muted-foreground">{formatDate(deadline.dueDate)}</span>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ShowMoreFooter shown={visible.length} total={rows.length} onMore={() => setShown((n) => n + STEP)} />
    </div>
  )
}
