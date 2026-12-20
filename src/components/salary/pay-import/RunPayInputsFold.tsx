'use client'

import { useEffect, useMemo, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { RunFoldSection } from '@/components/salary/run/RunFoldSection'
import { Button } from '@/components/ui/button'
import { DestructiveConfirmDialog, useDestructiveConfirm } from '@/components/ui/destructive-confirm-dialog'
import { useToast } from '@/components/ui/use-toast'
import { getErrorMessage, type ErrorLocale } from '@/lib/errors/get-error-message'
import { useEmployees } from '@/lib/reference-data/hooks'
import { EMPLOYEE_REPORTS_SOURCE_KEY, payInputSourceName } from '@/lib/salary/pay-input-source-name'
import { formatDate } from '@/lib/utils'
import { PayInputsTable } from './PayInputsTable'
import type { PayInputListRow } from './types'

/**
 * The salary run's Löneunderlag fold: the pay-input register's rows dated in
 * the run's avvikelseperiod, which the calculation makes payslip lines of.
 * Shown only when there are any. On a draft run a sender's rows in the
 * period can be removed (the register refuses once a run past draft read
 * them). `reloadKey` changes after a file is read in.
 */
export function RunPayInputsFold({
  runId,
  from,
  to,
  removable,
  reloadKey,
  onChanged,
}: {
  /** The run: its own rows are read (lib/salary/pay-inputs-run-view.ts), rows carried to it included. */
  runId: string
  from: string
  to: string
  /** A draft run, and a member who may write. */
  removable: boolean
  reloadKey: number
  onChanged: () => void
}) {
  const t = useTranslations('pay_import')
  const locale = useLocale() as ErrorLocale
  const { toast } = useToast()
  const { employees } = useEmployees({ includeInactive: true })
  const { dialogProps, confirm } = useDestructiveConfirm()
  const [rows, setRows] = useState<PayInputListRow[]>([])
  const [ownReload, setOwnReload] = useState(0)

  useEffect(() => {
    let live = true
    void fetch(`/api/salary/pay-inputs?from=${from}&to=${to}&run_id=${runId}`)
      .then((res) => (res.ok ? res.json() : { data: [] }))
      .then((body: { data?: PayInputListRow[] }) => {
        if (live) setRows(body.data ?? [])
      })
    return () => {
      live = false
    }
  }, [runId, from, to, reloadKey, ownReload])

  const employeeName = useMemo(() => {
    const names = new Map(employees.map((e) => [e.id, `${e.first_name} ${e.last_name}`.trim()]))
    return (id: string) => names.get(id) ?? ''
  }, [employees])

  if (rows.length === 0) return null
  const sources = [...new Set(rows.map((row) => row.source))]
  // The sender's name in a sentence: an employee's report carries a key, not a name.
  const inSentence = (source: string) =>
    payInputSourceName(source, { employees: t('source_employee_reports'), employeesInline: t('source_employee_reports_inline') }, true)

  // A row dated before the run's period was approved after its own month's
  // pay and carried here: say which month it belongs to (the date beside it
  // gives the year, so a narrow list keeps the note short).
  const monthOf = (date: string) =>
    new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'sv-SE', { month: 'long', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`))
  const carriedNote = (row: PayInputListRow) => (row.date < from || row.date > to ? t('carried_from', { month: monthOf(row.date) }) : null)

  async function remove(source: string) {
    await confirm(
      {
        title: source === EMPLOYEE_REPORTS_SOURCE_KEY ? t('remove_employee_reports_title') : t('remove_title', { source: inSentence(source) }),
        description: t('remove_body', { source: inSentence(source), from: formatDate(from), to: formatDate(to) }),
        confirmLabel: t('remove_confirm'),
      },
      async () => {
        const res = await fetch(`/api/salary/pay-inputs?source=${encodeURIComponent(source)}&from=${from}&to=${to}`, { method: 'DELETE' })
        if (!res.ok) {
          const body: unknown = await res.json().catch(() => null)
          toast({ title: getErrorMessage(body, { statusCode: res.status, locale }), variant: 'destructive' })
          throw new Error('refused')
        }
        setOwnReload((n) => n + 1)
        onChanged()
      },
    )
  }

  return (
    <RunFoldSection kicker={t('fold_title', { count: rows.length })}>
      <PayInputsTable rows={rows} employeeName={employeeName} showSource={sources.length > 1} rowNote={carriedNote} />
      {removable && (
        <div className="flex flex-wrap gap-2 pt-3">
          {sources.map((source) => (
            // A long sender name wraps rather than widening a phone's page.
            <Button key={source} variant="row" className="h-auto min-h-7 max-w-full whitespace-normal py-1 text-left" onClick={() => void remove(source)}>
              {source === EMPLOYEE_REPORTS_SOURCE_KEY ? t('remove_employee_reports') : t('remove_source', { source: inSentence(source) })}
            </Button>
          ))}
        </div>
      )}
      <DestructiveConfirmDialog {...dialogProps} />
    </RunFoldSection>
  )
}
