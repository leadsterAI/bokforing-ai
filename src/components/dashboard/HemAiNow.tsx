'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { todayIsoStockholm } from '@/lib/dates/iso'
import type { AiNow } from '@/lib/next-thing/ai-now'
import { cn, formatKronor, intlDateLocale } from '@/lib/utils'

/** How often the line asks again: often while the AI works, calmly otherwise. */
const POLL_WORKING_MS = 8_000
const POLL_IDLE_MS = 30_000

/** What changed in the books, so Hem's one thing and its bar are read again. What the AI is doing only redraws this line. */
const workKey = (now: AiNow) => `${now.prepared}|${now.approved}|${now.rejected}|${now.byRule ?? 0}|${now.waiting}|${now.newestAt ?? ''}`

/**
 * Hem's live line: what the person's own AI is doing in the books now, or
 * did last (lib/next-thing/ai-now.ts), one sentence under the one thing to
 * do. It asks GET /api/hem/ai-now while the tab is visible, and when the AI
 * has added work (or the person approved some elsewhere) it reads Hem again,
 * so the one thing and the bar follow the AI. Nothing for a person with no AI.
 */
export function HemAiNow({ initial, namedAbove = [] }: { initial: AiNow; /** The names Hem's step above already says (its yes on what waits). */ namedAbove?: readonly string[] }) {
  const [now, setNow] = useState(initial)
  const router = useRouter()
  const t = useTranslations('hem_now')
  const locale = useLocale()
  const seen = useRef(workKey(initial))
  const working = useRef(initial.working)

  useEffect(() => {
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | null = null
    const ask = async () => {
      if (stopped) return
      if (document.visibilityState === 'visible') {
        const res = await fetch('/api/hem/ai-now', { cache: 'no-store' }).catch(() => null) // safe: the line keeps what it showed and the next ask tries again
        const body = res?.ok ? ((await res.json().catch(() => null)) as { data?: AiNow | null } | null) : null // safe: dropped the same way
        const next = body?.data
        if (next && !stopped) {
          setNow(next)
          working.current = next.working
          const key = workKey(next)
          if (key !== seen.current) {
            seen.current = key
            router.refresh()
          }
        }
      }
      if (!stopped) timer = setTimeout(ask, working.current ? POLL_WORKING_MS : POLL_IDLE_MS)
    }
    timer = setTimeout(ask, working.current ? POLL_WORKING_MS : POLL_IDLE_MS)
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      if (timer) clearTimeout(timer)
      void ask()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      stopped = true
      if (timer) clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [router])

  if (!now.connected) return null

  const today = todayIsoStockholm(new Date())
  const time = (iso: string) =>
    new Intl.DateTimeFormat(intlDateLocale(locale), { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Stockholm' }).format(new Date(iso))
  const date = (iso: string) =>
    new Intl.DateTimeFormat(intlDateLocale(locale), { day: 'numeric', month: 'long', timeZone: 'Europe/Stockholm' }).format(new Date(iso))
  const when = (iso: string) => {
    const day = todayIsoStockholm(new Date(iso))
    const yesterday = todayIsoStockholm(new Date(Date.now() - 86_400_000))
    return day === today ? t('ai_when_today', { time: time(iso) }) : day === yesterday ? t('ai_when_yesterday', { time: time(iso) }) : t('ai_when_date', { date: date(iso) })
  }

  // Who the newest of them concern, as the approve page names them: "Clas Ohlson, Hetzner och 4 till".
  const latest = now.latest ?? []
  const names = (() => {
    // When Hem's step above names what waits for a yes ("Godkänn det som är förberett åt dig. Det är …"),
    // this line says how many it prepared: a second list of names, the newest beside the oldest, is one too many.
    if (latest.length === 0 || namedAbove.length > 0) return null
    // Work of an earlier day with nothing of it still waiting (approved, turned down or booked by a rule) is
    // history: Det som är gjort names it, the line only counts it.
    if (now.day !== today && now.prepared > 0 && now.waiting === 0) return null
    const only = latest[0]
    if (now.prepared === 1 && latest.length === 1 && only.paid !== null) return `${only.who}, ${formatKronor(only.paid)}`
    // The proposals no shown name stands for: two from Clas Ohlson are one name, never "och 1 till".
    const rest = now.prepared - latest.reduce((sum, one) => sum + (one.rows ?? 1), 0)
    const items = [...latest.map((one) => one.who), ...(rest > 0 ? [t('ai_names_more', { count: rest })] : [])]
    return new Intl.ListFormat(intlDateLocale(locale), { style: 'long', type: 'conjunction' }).format(items)
  })()

  const lines: string[] = []
  if (now.working) {
    lines.push(t('ai_working'))
    // What it is doing, unless the line of what it prepared today says it already.
    const preparedToday = now.prepared > 0 && now.day === today
    if (now.doing && !(now.doing === 'preparing' && preparedToday)) lines.push(t(`ai_doing_${now.doing}`))
    if (preparedToday) {
      lines.push(names ? t('ai_working_prepared_named', { count: now.prepared, names }) : t('ai_working_prepared', { count: now.prepared }))
    }
  } else if (now.prepared > 0 && now.newestAt) {
    lines.push(names ? t('ai_prepared_named', { count: now.prepared, when: when(now.newestAt), names }) : t('ai_prepared', { count: now.prepared, when: when(now.newestAt) }))
    if (now.approved > 0) lines.push(now.approved === now.prepared ? t('ai_all_approved') : t('ai_approved', { count: now.approved }))
    // Booked by itself under a rule: said apart, since nobody approved it.
    if ((now.byRule ?? 0) > 0) lines.push(t('ai_by_rule', { count: now.byRule }))
    // It has been here since, on a later day, without preparing anything.
    if (now.lastCallAt && now.day && todayIsoStockholm(new Date(now.lastCallAt)) > now.day) lines.push(t('ai_visited_since', { when: when(now.lastCallAt) }))
  } else if (now.lastCallAt) {
    lines.push(t('ai_visited', { when: when(now.lastCallAt) }))
  } else {
    lines.push(t('ai_not_yet'), t('ai_not_yet_say'))
  }

  return (
    <div className="mt-8 flex max-w-[38rem] items-start gap-2.5" aria-live="polite">
      <span
        aria-hidden
        className={cn(
          'mt-[7px] size-2 shrink-0 rounded-full',
          now.working ? 'bg-success animate-pulse motion-reduce:animate-none' : 'bg-foreground/20',
        )}
      />
      <p className="text-sm leading-relaxed text-foreground/85 text-pretty">
        {lines.map((line, index) => (
          <span key={index} className="block">
            {line}
          </span>
        ))}
      </p>
    </div>
  )
}
