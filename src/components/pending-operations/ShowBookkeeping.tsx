'use client'

import type { ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import { ChevronRightIcon } from '@/components/icons'
import { cn } from '@/lib/utils'

/**
 * The bookkeeping of a proposal, closed until asked for: the accounts, debit
 * and credit, the moms rows and any account added to the chart. For the one
 * who wants to see them; what is booked does not change.
 */
export function ShowBookkeeping({
  children,
  open,
  onOpenChange,
  label,
  keepMounted = false,
}: {
  children: ReactNode
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The button's words; "Visa bokföringen" by default. */
  label?: string
  /** The rows stay in the page while closed, hidden: a review whose markup must hold what is booked. */
  keepMounted?: boolean
}) {
  const t = useTranslations('pending')
  return (
    <div className="min-w-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => onOpenChange(!open)}
        className="flex min-h-8 w-fit items-center gap-1 rounded-md text-[13px] text-muted-foreground underline-offset-[3px] transition-colors duration-150 hover:text-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70 pointer-coarse:min-h-10"
      >
        {open ? t('plain_hide_bookkeeping') : (label ?? t('plain_show_bookkeeping'))}
        <ChevronRightIcon className={cn('h-3.5 w-3.5 transition-transform duration-150', open && 'rotate-90')} aria-hidden />
      </button>
      {(open || keepMounted) && (
        <div className="mt-2" hidden={!open}>
          {children}
        </div>
      )}
    </div>
  )
}
