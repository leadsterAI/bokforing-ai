'use client'

import { useEffect, useMemo, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { PayImportDialog } from '@/components/salary/pay-import/PayImportDialog'
import { PayInputsTable } from '@/components/salary/pay-import/PayInputsTable'
import type { PayInputListRow } from '@/components/salary/pay-import/types'
import { ArrowUpTrayIcon, ChevronLeftIcon, ChevronRightIcon, QueueListIcon } from '@/components/icons'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/ui/page-header'
import { DestructiveConfirmDialog, useDestructiveConfirm } from '@/components/ui/destructive-confirm-dialog'
import { EmptyState, LoadError } from '@/components/ui/empty-state'
import { SegmentedControl } from '@/components/ui/segmented-control'
import { TableSkeleton } from '@/components/ui/table-skeleton'
import { todayIsoStockholm } from '@/lib/dates/iso'
import { getErrorMessage, type ErrorLocale } from '@/lib/errors/get-error-message'
import { useCanWrite } from '@/lib/hooks/use-can-write'
import { useEmployees } from '@/lib/reference-data/hooks'
import { monthWindow } from '@/lib/salary/deviation-period'
import { EMPLOYEE_REPORTS_SOURCE_KEY, payInputSourceName } from '@/lib/salary/pay-input-source-name'
import { intlDateLocale } from '@/lib/utils'
import { usePayInputsMonthSeed } from './month-seed'

const ALL = '__all'

/**
 * Löneunderlag: the pay-input register month by month, every sender's rows
 * (a time system's file, the API, an agent's approved proposal), which the
 * salary run whose avvikelseperiod holds a row's date makes payslip lines of.
 * "Läs in fil" reads a PAXml or CSV file in (the same dialog as on a draft
 * run). One sender's rows for the month can be removed while no run past
 * draft has read them.
 */
export default function PayInputsPage() {
  const t = useTranslations('pay_import')
  const locale = useLocale() as ErrorLocale
  const { canWrite } = useCanWrite()
  const { employees } = useEmployees({ includeInactive: true })
  const { dialogProps, confirm } = useDestructiveConfirm()
  const router = useRouter()
  const today = todayIsoStockholm()
  const [month, setMonth] = useState({ year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)) })
  const span = monthWindow(month.year, month.month)
  // bokföring.ai: the first month as the layout read it on the server, so the
  // first picture is the month's list (./month-seed.tsx); read again behind it.
  const seeded = usePayInputsMonthSeed(span.start, span.end)
  const [rows, setRows] = useState<PayInputListRow[] | null>(seeded)
  const [failed, setFailed] = useState(false)
  const [source, setSource] = useState<string>(ALL)
  const [importOpen, setImportOpen] = useState(false)
  const [reload, setReload] = useState(0)
  const label = new Intl.DateTimeFormat(intlDateLocale(locale), { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(month.year, month.month - 1, 1)),
  )

  useEffect(() => {
    let live = true
    // The month the layout read stands while it is read again, and stands at
    // once when the person steps back to it; a read behind it that fails
    // leaves it standing. After a removal (reload) the month is read anew.
    const keep = seeded !== null && reload === 0
    setRows(keep ? seeded : null)
    setFailed(false)
    void fetch(`/api/salary/pay-inputs?from=${span.start}&to=${span.end}`)
      .then(async (res) => {
        if (!res.ok) throw new Error(String(res.status))
        return (await res.json()) as { data: PayInputListRow[] }
      })
      .then((body) => {
        if (live) setRows(body.data)
      })
      .catch(() => {
        if (live && !keep) setFailed(true)
      })
    return () => {
      live = false
    }
  }, [span.start, span.end, reload, seeded])

  const employeeName = useMemo(() => {
    const names = new Map(employees.map((e) => [e.id, `${e.first_name} ${e.last_name}`.trim()]))
    return (id: string) => names.get(id) ?? ''
  }, [employees])

  const sources = [...new Set((rows ?? []).map((row) => row.source))].sort()
  // An employee's report carries the register's key, not a name: say whose rows they are.
  const sourceNames = { employees: t('source_employee_reports'), employeesInline: t('source_employee_reports_inline') }
  const shown = (rows ?? []).filter((row) => source === ALL || row.source === source)
  const step = (by: number) => {
    const index = month.year * 12 + (month.month - 1) + by
    setMonth({ year: Math.floor(index / 12), month: (index % 12) + 1 })
    setSource(ALL)
  }

  async function remove(target: string) {
    await confirm(
      {
        title:
          target === EMPLOYEE_REPORTS_SOURCE_KEY
            ? t('remove_employee_reports_title')
            : t('remove_title', { source: payInputSourceName(target, sourceNames, true) }),
        description: t('remove_body_month', { source: payInputSourceName(target, sourceNames, true), month: label }),
        confirmLabel: t('remove_confirm'),
      },
      async () => {
        const res = await fetch(
          `/api/salary/pay-inputs?source=${encodeURIComponent(target)}&from=${span.start}&to=${span.end}`,
          { method: 'DELETE' },
        )
        if (!res.ok) {
          const body: unknown = await res.json().catch(() => null)
          return getErrorMessage(body, { statusCode: res.status, locale })
        }
        setSource(ALL)
        setReload((n) => n + 1)
        // bokföring.ai: the layout's server read is read anew, so a return
        // within the router's 30 s never starts from the removed rows.
        router.refresh()
      },
    )
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title={t('page_title')}
        action={
          canWrite ? (
            <Button size="toolbar" onClick={() => setImportOpen(true)}>
              <ArrowUpTrayIcon className="h-4 w-4" aria-hidden="true" />
              {t('page_import')}
            </Button>
          ) : undefined
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        {sources.length > 1 && (
          <SegmentedControl
            value={source}
            onChange={setSource}
            aria-label={t('col_source')}
            options={[
              { value: ALL, label: t('all_sources'), count: rows?.length },
              ...sources.map((s) => ({ value: s, label: payInputSourceName(s, sourceNames), count: (rows ?? []).filter((row) => row.source === s).length })),
            ]}
          />
        )}
        <div className="ml-auto flex items-center gap-1">
          <Button size="icon-toolbar" variant="ghost" aria-label={t('previous_month')} onClick={() => step(-1)}>
            <ChevronLeftIcon className="h-4 w-4" />
          </Button>
          <span className="min-w-32 text-center text-[13px] font-medium text-strong first-letter:uppercase">{label}</span>
          <Button size="icon-toolbar" variant="ghost" aria-label={t('next_month')} onClick={() => step(1)}>
            <ChevronRightIcon className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {failed ? (
        <LoadError title={t('load_failed')} onRetry={() => setReload((n) => n + 1)} />
      ) : rows === null ? (
        <TableSkeleton rows={4} columns={[{ bar: 'w-20' }, { bar: 'w-40', cell: 'w-full' }, { bar: 'w-24', right: true }]} />
      ) : shown.length === 0 ? (
        <EmptyState
          icon={QueueListIcon}
          title={t('empty_title', { month: label })}
          actionLabel={canWrite ? t('page_import') : undefined}
          onAction={canWrite ? () => setImportOpen(true) : undefined}
        />
      ) : (
        <div className="space-y-3">
          <PayInputsTable rows={shown} employeeName={employeeName} showSource={source === ALL && sources.length > 1} variant="list" />
          {canWrite && (
            <div className="flex flex-wrap gap-2">
              {(source === ALL ? sources : [source]).map((s) => (
                // A long sender name wraps rather than widening a phone's page.
                <Button key={s} variant="row" wrap className="max-w-full text-left" onClick={() => void remove(s)}>
                  {s === EMPLOYEE_REPORTS_SOURCE_KEY
                    ? t('remove_employee_reports_month', { month: label })
                    : t('remove_source_month', { source: payInputSourceName(s, sourceNames, true), month: label })}
                </Button>
              ))}
            </div>
          )}
        </div>
      )}

      {canWrite && (
        <PayImportDialog
          open={importOpen}
          onOpenChange={setImportOpen}
          onDone={() => {
            setReload((n) => n + 1)
            // bokföring.ai: as after a removal.
            router.refresh()
          }}
        />
      )}
      <DestructiveConfirmDialog {...dialogProps} />
    </div>
  )
}
