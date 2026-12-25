'use client'

import { useEffect, useState, type ReactNode } from 'react'
import useSWR from 'swr'
import { useTranslations } from 'next-intl'
import { ChevronDownIcon } from '@/components/icons'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { fetchRules, type RulesPayload } from './RulesList'

/** The fold's last state on this device: whoever opened the list finds it open after a reload. */
const FOLD_KEY = 'bf.learned_rules_open'

function readFold(): boolean {
  try {
    return window.localStorage.getItem(FOLD_KEY) === '1'
  } catch {
    // Storage blocked: the list starts folded, one press away.
    return false
  }
}

function keepFold(open: boolean): void {
  try {
    window.localStorage.setItem(FOLD_KEY, open ? '1' : '0')
  } catch {
    // Storage blocked: only the next reload starts folded again.
  }
}

/**
 * bokföring.ai: the rules the books learned from earlier bookings, in a
 * bookkeeper's terms (Ett klick, Efter en granskning, Granskas alltid), under
 * one heading that says in plain words what they are, folded behind one
 * press (the lead's review, 25 Dec: "two lists of rules on one page
 * confuse"). Opened, the list is as before.
 */
export default function LearnedRulesFold({ children }: { children: ReactNode }) {
  const t = useTranslations('rules')
  const { data } = useSWR<RulesPayload>('/api/rules', fetchRules)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    setOpen(readFold())
  }, [])
  const count = data?.rules.length ?? null
  const toggle = () =>
    setOpen((was) => {
      keepFold(!was)
      return !was
    })
  return (
    <section className="space-y-3" aria-labelledby="learned-rules-title">
      <div className="space-y-1">
        <h2 id="learned-rules-title" className="text-[15px] font-medium text-strong">
          {t('learned_title')}
        </h2>
        <p className="text-[13px] text-muted-foreground">{t('learned_lead')}</p>
      </div>
      <Button variant="outline" aria-expanded={open} aria-controls="learned-rules-list" onClick={toggle}>
        {open ? t('learned_hide') : count === null ? t('learned_show') : t('learned_show_count', { count })}
        <ChevronDownIcon className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} aria-hidden="true" />
      </Button>
      <div id="learned-rules-list" hidden={!open}>
        {children}
      </div>
    </section>
  )
}
