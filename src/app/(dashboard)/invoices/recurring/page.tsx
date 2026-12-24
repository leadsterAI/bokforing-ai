'use client'

import { Fragment, useState, useEffect, useMemo } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { RowFailure, useRowFailure } from '@/components/ui/row-failure'
import { Badge } from '@/components/ui/badge'
import { PageHeader } from '@/components/ui/page-header'
import { ToolbarSearch, TOOLBAR_SEARCH_END_CLASS } from '@/components/ui/toolbar-search'
import { TableSkeleton } from '@/components/ui/table-skeleton'
import { TH_CLASS, TD_CLASS, HOVER_REVEAL_CLASS } from '@/components/ui/dry-table'
import { EmptyState, LoadError } from '@/components/ui/empty-state'
import { AttnLine } from '@/components/ui/attn-line'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/info-tooltip'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import {
  DestructiveConfirmDialog,
  useDestructiveConfirm,
} from '@/components/ui/destructive-confirm-dialog'
import { ToastAction } from '@/components/ui/toast'
import { useToast } from '@/components/ui/use-toast'
import { useCanWrite } from '@/lib/hooks/use-can-write'
import { answerOf } from '@/lib/browser/answer'
import { getErrorMessage } from '@/lib/errors/get-error-message'
import { formatDate } from '@/lib/utils'
import { todayIsoStockholm } from '@/lib/dates/iso'
import {
  ArrowPathRoundedSquareIcon,
  EllipsisHorizontalIcon,
  ExclamationTriangleIcon,
  LockClosedIcon,
  PlusIcon,
} from '@/components/icons'
import NewRecurringScheduleDialog from '@/components/invoices/NewRecurringScheduleDialog'
import type { RecurringInvoiceSchedule, Customer } from '@/types'

type ScheduleRow = RecurringInvoiceSchedule & {
  customer?: Pick<Customer, 'id' | 'name' | 'email'>
}

export default function RecurringInvoicesPage() {
  const [schedules, setSchedules] = useState<ScheduleRow[]>([])
  const [isLoading, setIsLoading] = useState(true)
  // The last read failed. With no rows on screen the list says so in place
  // of them; rows already on screen stay, with one line above them.
  const [loadFailed, setLoadFailed] = useState(false)
  const [runningId, setRunningId] = useState<string | null>(null)
  const [togglingId, setTogglingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [searchTerm, setSearchTerm] = useState('')
  const { canWrite } = useCanWrite()
  const { toast } = useToast()
  const { dialogProps, confirm: confirmAction } = useDestructiveConfirm()
  // Pausing or resuming without a confirm says a failure under its row (RowFailure).
  const { failureFor, fail: failRow, clear: clearRowFailure } = useRowFailure()
  const router = useRouter()
  const searchParams = useSearchParams()
  const t = useTranslations('invoice_recurring')
  const tNav = useTranslations('nav')
  const tCommon = useTranslations('common')
  const locale = useLocale() === 'en' ? 'en' : 'sv'

  // The "Nytt schema" modal is driven by the URL (?new=1) so every entry
  // point (the header button and the empty state) opens the same dialog, and
  // the browser back button closes it. Same pattern as /invoices.
  const showNewSchedule = canWrite && searchParams.has('new')
  const closeNewSchedule = () => router.replace('/invoices/recurring', { scroll: false })
  const openNewSchedule = () => router.push('/invoices/recurring?new=1', { scroll: false })

  // Editing reuses the same modal, driven by ?edit=<id>. The schedule is taken
  // from the already-loaded list (it carries items + send_hour), so clicking a
  // row opens a prefilled form with no extra fetch.
  const editId = searchParams.get('edit')
  const editSchedule = editId ? schedules.find((s) => s.id === editId) : undefined
  const closeEdit = () => router.replace('/invoices/recurring', { scroll: false })
  const openEdit = (id: string) => router.push(`/invoices/recurring?edit=${id}`, { scroll: false })

  async function fetchSchedules() {
    setIsLoading(true)
    try {
      const res = await fetch('/api/invoices/recurring')
      if (!res.ok) throw new Error('failed')
      const json = await res.json()
      setSchedules(json.data ?? [])
      setLoadFailed(false)
    } catch {
      setLoadFailed(true)
    }
    setIsLoading(false)
  }

  useEffect(() => {
    fetchSchedules()
  }, [])

  // The search narrows the rows already loaded, by the schedule's name and
  // its customer's: the two columns a person scans for. The full list stays
  // in `schedules`, so ?edit=<id> still finds a schedule the search hides.
  const filteredSchedules = useMemo(() => {
    const term = searchTerm.trim().toLocaleLowerCase('sv-SE')
    if (!term) return schedules
    return schedules.filter(
      (s) =>
        s.name.toLocaleLowerCase('sv-SE').includes(term) ||
        (s.customer?.name ?? '').toLocaleLowerCase('sv-SE').includes(term),
    )
  }, [schedules, searchTerm])

  async function togglePause(s: ScheduleRow) {
    // In-flight guard: a second click while the PATCH runs would fire a
    // duplicate request.
    if (togglingId) return
    const next = s.status === 'active' ? 'paused' : 'active'
    // Reactivating an auto-send schedule resumes automatic emails to the
    // customer, so make the user consciously confirm they mean to turn it on.
    clearRowFailure()
    if (next === 'active' && s.auto_send) {
      // The action runs inside the confirm: a refusal stays there, said in its footer.
      await confirmAction(
        {
          title: t('resume_autosend_confirm_title'),
          description: t('resume_autosend_confirm', { name: s.name }),
          confirmLabel: t('resume'),
          variant: 'warning',
        },
        () => setStatus(s, next),
      )
      return
    }
    const failure = await setStatus(s, next)
    if (failure) failRow(s.id, failure)
  }

  /** PATCHes the schedule's status; answers why it failed, or nothing when done. */
  async function setStatus(s: ScheduleRow, next: 'active' | 'paused'): Promise<string | undefined> {
    setTogglingId(s.id)
    try {
      const res = await fetch(`/api/invoices/recurring/${s.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: next }),
      })
      if (res.ok) {
        toast({
          title: next === 'paused' ? t('schedule_paused_title') : t('schedule_resumed_title'),
        })
        fetchSchedules()
      } else {
        // The server's sentence says why (a schedule that cannot resume, a
        // missing customer e-mail), not only that it failed.
        const json = await res.json().catch(() => null)
        return `${t('schedule_update_failed_title')}: ${getErrorMessage(json, { locale, statusCode: res.status })}`
      }
    } catch (err) {
      // Not swallowed: the confirm or the row says it.
      return `${t('schedule_update_failed_title')}: ${getErrorMessage(err, { locale })}`
    } finally {
      setTogglingId(null)
    }
  }

  async function runNow(s: ScheduleRow) {
    // In-flight guard: a second click while the request runs would create a
    // duplicate invoice for the customer.
    if (runningId) return
    // The action runs inside the confirm: a refusal stays there, said in its footer.
    await confirmAction(
      {
        title: t('run_now_confirm_title'),
        description: [
          t(s.auto_send ? 'run_now_confirm_sends' : 'run_now_confirm_draft', { name: s.name }),
          // The run route's own rule: a run date that is today or passed is the one this replaces.
          t(s.next_run_date <= todayIsoStockholm() ? 'run_now_confirm_replaces' : 'run_now_confirm_keeps', {
            date: formatDate(s.next_run_date),
          }),
        ].join(' '),
        confirmLabel: t('run_now'),
        variant: 'warning',
      },
      () => runSchedule(s),
    )
  }

  /**
   * Runs the schedule once; answers why it failed, or nothing when done. The
   * confirm that asked stays open on a failure and presses with the row as it
   * was: naming its last run, a press after a lost answer makes no second invoice.
   */
  async function runSchedule(s: ScheduleRow): Promise<string | undefined> {
    setRunningId(s.id)
    const { ok, status, result, lost } = await answerOf<{ data: { invoiceId?: string; autoSent?: boolean; warning?: string | null } }>(
      fetch(`/api/invoices/recurring/${s.id}/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ expected_last_run_at: s.last_run_at }),
      }),
    )
    setRunningId(null)
    // Also after a failure: the schedule's own warning says what to do next (accounted#213).
    fetchSchedules()
    if (lost) return t('run_now_no_answer')
    // The server's sentence: a run already made or in progress (another tab,
    // the hourly cron) created nothing, and says so; a run that may have left
    // an invoice asks the person to check first.
    if (!ok) return `${t('run_now_failed_title')}: ${getErrorMessage(result, { locale, statusCode: status })}`
    const warning = result.data?.warning ?? undefined
    const invoiceId = result.data?.invoiceId
    toast({
      title: t(result.data?.autoSent ? 'run_now_sent_title' : 'run_now_draft_title'),
      description: warning,
      variant: warning ? 'destructive' : undefined,
      action: invoiceId ? (
        <ToastAction altText={t('run_now_show_invoice')} asChild>
          <Link href={`/invoices/${invoiceId}`}>{t('run_now_show_invoice')}</Link>
        </ToastAction>
      ) : undefined,
    })
  }

  async function deleteSchedule(s: ScheduleRow) {
    // In-flight guard: a second click on another row's delete while one runs.
    if (deletingId) return
    // The action runs inside the confirm: a refusal stays there, said in its footer.
    await confirmAction(
      {
        title: t('delete_confirm_title'),
        description: t('delete_confirm', { name: s.name }),
        confirmLabel: t('delete'),
        variant: 'destructive',
      },
      async () => {
        setDeletingId(s.id)
        try {
          const res = await fetch(`/api/invoices/recurring/${s.id}`, { method: 'DELETE' })
          if (!res.ok) {
            const json = await res.json().catch(() => null)
            return `${t('schedule_delete_failed_title')}: ${getErrorMessage(json, { locale, statusCode: res.status })}`
          }
          toast({ title: t('schedule_deleted_title') })
          fetchSchedules()
        } catch (err) {
          // Not swallowed: the confirm stays open and says it in its footer.
          return `${t('schedule_delete_failed_title')}: ${getErrorMessage(err, { locale })}`
        } finally {
          setDeletingId(null)
        }
      },
    )
  }

  return (
    <div className="space-y-8">
      <PageHeader
        parent={{ label: tNav('v3_invoices'), href: '/invoices' }}
        title={t('title')}
        action={
          canWrite ? (
            <Button size="toolbar" onClick={openNewSchedule}>
              <PlusIcon className="h-4 w-4" />
              {t('new_schedule')}
            </Button>
          ) : (
            <Button size="toolbar" disabled title={t('viewer_disabled_tooltip')}>
              <LockClosedIcon className="h-4 w-4" />
              {t('new_schedule')}
            </Button>
          )
        }
      />

      {/* Toolbar: search at the right end (V7 list toolbars) */}
      <div className="flex flex-wrap items-center gap-2">
        <ToolbarSearch
          containerClassName={TOOLBAR_SEARCH_END_CLASS}
          placeholder={t('search_placeholder')}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      {loadFailed && schedules.length > 0 && !isLoading && (
        <AttnLine action={{ label: tCommon('retry'), onClick: () => void fetchSchedules() }}>
          {tCommon('refresh_failed')}
        </AttnLine>
      )}

      {isLoading ? (
        <TableSkeleton
          rows={4}
          columns={[
            { bar: 'w-40', cell: 'w-full' },
            { bar: 'w-32' },
            { bar: 'w-12' },
            { bar: 'w-20' },
            { bar: 'w-16' },
            { bar: 'w-10', right: true },
          ]}
        />
      ) : loadFailed && schedules.length === 0 ? (
        <LoadError title={t('load_failed_title')} onRetry={() => void fetchSchedules()} />
      ) : schedules.length === 0 ? (
        <EmptyState
          icon={ArrowPathRoundedSquareIcon}
          title={t('empty_title')}
          description={t('empty_description')}
          actionLabel={canWrite ? t('new_schedule') : undefined}
          onAction={canWrite ? openNewSchedule : undefined}
        />
      ) : filteredSchedules.length === 0 ? (
        <div className="flex flex-wrap items-center gap-x-3 py-3 text-[13px] text-muted-foreground">
          {/* data-ph-mask: the search term is what the user typed. */}
          <span data-ph-mask="">{t('no_search_results_description', { term: searchTerm })}</span>
          <Button variant="link" onClick={() => setSearchTerm('')}>
            {tCommon('clear_search')}
          </Button>
        </div>
      ) : (
        // Columns by the list's own width, not the window's: beside both menus
        // a 985 px window leaves it ~587 px, a phone ~360.
        <div className="@container -mx-2 overflow-x-auto">
          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr>
                <th className={TH_CLASS}>{t('th_name')}</th>
                <th className={TH_CLASS}>{t('th_customer')}</th>
                <th className={`${TH_CLASS} hidden @[28rem]:table-cell`}>{t('th_day')}</th>
                <th className={TH_CLASS}>{t('th_next_run')}</th>
                {/* Under 23rem (a 360 px phone) a paused schedule says so under its name instead. */}
                <th className={`${TH_CLASS} hidden @[23rem]:table-cell`}>{t('th_status')}</th>
                <th className={`${TH_CLASS} hidden text-right @[34rem]:table-cell`}>{t('th_generated')}</th>
                <th className={`${TH_CLASS} w-10`}>
                  <span className="sr-only">{t('th_actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody className="stagger-enter">
              {filteredSchedules.map((s) => (
                <Fragment key={s.id}>
                <tr
                  className={cn(
                    'group transition-colors duration-150 hover:bg-secondary/35',
                    canWrite && 'cursor-pointer',
                  )}
                  onClick={canWrite ? () => openEdit(s.id) : undefined}
                >
                  <td className={`${TD_CLASS} font-medium`}>
                    <div className="flex items-center gap-2">
                      {/* Focusable edit affordance: the row onClick is mouse-only,
                          so keyboard users open the editor through the name. */}
                      {canWrite ? (
                        <button
                          type="button"
                          className="text-left hover:underline underline-offset-[3px]"
                          onClick={(e) => {
                            e.stopPropagation()
                            openEdit(s.id)
                          }}
                        >
                          {s.name}
                        </button>
                      ) : (
                        s.name
                      )}
                      {/* The warning is what the person acts on (a schedule its
                          last run left for a person waits for them), so it is
                          read on hover and on keyboard focus, not only by a
                          screen reader. A tap reaches the row and opens the
                          editor, which shows it in full. */}
                      {s.last_run_warning && (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span
                              tabIndex={0}
                              aria-label={s.last_run_warning}
                              className="inline-flex shrink-0 cursor-help rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                            >
                              <ExclamationTriangleIcon className="h-4 w-4 text-attn" />
                            </span>
                          </TooltipTrigger>
                          <TooltipContent side="top" align="start" className="max-w-sm" data-ph-mask="">
                            {s.last_run_warning}
                          </TooltipContent>
                        </Tooltip>
                      )}
                    </div>
                    {s.status !== 'active' && (
                      <Badge variant="outline" className="mt-1 font-normal @[23rem]:hidden">{t('status_paused')}</Badge>
                    )}
                    {s.one_off_items && s.one_off_items.length > 0 && (
                      <div className="mt-0.5 text-xs font-normal text-muted-foreground" data-ph-mask="">
                        {t('one_off_lines', { lines: s.one_off_items.map((line) => line.description).filter(Boolean).join(', ') })}
                      </div>
                    )}
                  </td>
                  <td className={`${TD_CLASS} text-muted-foreground`}>
                    {s.customer?.name ?? '-'}
                  </td>
                  {/* "1 · kl 08:00" stays one piece (a line ending in "·" read as cut). */}
                  <td className={`${TD_CLASS} hidden whitespace-nowrap tabular-nums @[28rem]:table-cell`}>
                    {s.day_of_month}
                    <span className="text-muted-foreground">
                      {' · '}
                      <span>
                        {t('send_time', {
                          time: `${String(s.send_hour ?? 8).padStart(2, '0')}:00`,
                        })}
                      </span>
                      {/* Monthly is the norm; only a deviating cadence is
                          worth a label (chips-mark-exceptions convention). */}
                      {(s.interval_months ?? 1) > 1 && (
                        <>
                          {' · '}
                          {s.interval_months === 3
                            ? t('interval_quarterly')
                            : s.interval_months === 6
                              ? t('interval_semiannual')
                              : s.interval_months === 12
                                ? t('interval_yearly')
                                : s.interval_months === 24
                                  ? t('interval_biennial')
                                  : t('interval_every_n', { n: s.interval_months })}
                        </>
                      )}
                    </span>
                  </td>
                  <td className={`${TD_CLASS} whitespace-nowrap tabular-nums`}>{formatDate(s.next_run_date)}</td>
                  <td className={`${TD_CLASS} hidden @[23rem]:table-cell`}>
                    {s.status === 'active' ? (
                      <span className="text-xs text-muted-foreground">{t('status_active')}</span>
                    ) : (
                      <Badge variant="outline" className="font-normal">{t('status_paused')}</Badge>
                    )}
                  </td>
                  <td className={`${TD_CLASS} hidden tabular-nums text-right @[34rem]:table-cell`}>
                    {s.generated_count}
                  </td>
                  {/* The row's actions in one quiet menu, as Kundorder's rows: the
                      three words side by side took 224 px and pushed the list
                      past its box beside both menus and on a phone. */}
                  <td className={`${TD_CLASS} w-10 py-[9px] text-right`} onClick={(e) => e.stopPropagation()}>
                    {canWrite && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className={cn('shrink-0', HOVER_REVEAL_CLASS, 'data-[state=open]:opacity-100')}
                            aria-label={`${tCommon('more_options')}: ${s.name}`}
                          >
                            <EllipsisHorizontalIcon className="h-4 w-4 text-muted-foreground" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem disabled={runningId !== null} onSelect={() => runNow(s)}>
                            {t('run_now')}
                          </DropdownMenuItem>
                          <DropdownMenuItem disabled={togglingId !== null} onSelect={() => togglePause(s)}>
                            {s.status === 'active' ? t('pause') : t('resume')}
                          </DropdownMenuItem>
                          <DropdownMenuItem disabled={deletingId !== null} onSelect={() => deleteSchedule(s)}>
                            {t('delete')}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </td>
                </tr>
                {failureFor(s.id) && (
                  <tr>
                    <td colSpan={7} className="px-2 pb-2">
                      <RowFailure>{failureFor(s.id)}</RowFailure>
                    </td>
                  </tr>
                )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <NewRecurringScheduleDialog
        open={showNewSchedule}
        onOpenChange={(open) => {
          if (!open) closeNewSchedule()
        }}
        onSaved={() => {
          closeNewSchedule()
          fetchSchedules()
        }}
      />

      <NewRecurringScheduleDialog
        open={!!editSchedule}
        schedule={editSchedule}
        onOpenChange={(open) => {
          if (!open) closeEdit()
        }}
        onSaved={() => {
          closeEdit()
          fetchSchedules()
        }}
      />

      <DestructiveConfirmDialog {...dialogProps} />
    </div>
  )
}
