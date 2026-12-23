'use client'

import { useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFailure,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { ToastAction } from '@/components/ui/toast'
import { useToast } from '@/components/ui/use-toast'
import { CheckCircleIcon } from '@/components/icons'
import { todayIsoStockholm } from '@/lib/dates/iso'
import { getErrorMessage, type ErrorLocale } from '@/lib/errors/get-error-message'
import { loadErrorTexts } from '@/lib/errors/structured-errors'

interface AgiMarkFiledButtonProps {
  /** The month's AGI deadline (useAgiFiledOutside): the tick is the record. */
  deadlineId: string
  /** The redovisningsperiod as the panel names it, YYYY-MM. */
  periodLabel: string
  /**
   * The month is marked already, before this run's pay went out (a
   * correction, a second run): the mark is made again, as a new one. A tick
   * the deadline already has writes nothing (the complete route), so the old
   * mark is taken off first. No Ångra is offered then: it would leave the
   * month with no mark at all.
   */
  remark?: boolean
  /** After the mark is set or undone. */
  onDone: () => void
}

/**
 * Markera som inlämnad, where no Skatteverket connection files the AGI here:
 * the person files it on Skatteverket's website and records the day it was
 * filed. Ticks the month's AGI deadline off with that day (POST
 * /api/deadlines/:id/complete, done_on), as Frister's Markera som inlämnad
 * does; nothing is sent to Skatteverket, and the run's figures stay as they
 * are. The toast's Ångra puts the deadline back.
 */
export function AgiMarkFiledButton({ deadlineId, periodLabel, remark = false, onDone }: AgiMarkFiledButtonProps) {
  const t = useTranslations('salary_agi')
  const tCommon = useTranslations('common')
  const locale = useLocale() as ErrorLocale
  const { toast } = useToast()
  const today = todayIsoStockholm()
  const [open, setOpen] = useState(false)
  const [filedOn, setFiledOn] = useState(today)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function post(body: { is_completed: boolean; done_on?: string }): Promise<string | null> {
    const res = await fetch(`/api/deadlines/${deadlineId}/complete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).catch(() => null) // a request that never answered: the next line says the marking failed
    if (!res) return t('mark_filed_failed')
    if (res.ok) return null
    // The registry's sentences load lazily in the browser: without them a
    // refusal by code would read as the generic one.
    const [json] = await Promise.all([res.json().catch(() => null), loadErrorTexts()])
    return getErrorMessage(json, { locale, statusCode: res.status, fallback: t('mark_filed_failed') })
  }

  async function mark() {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const unmarked = remark ? await post({ is_completed: false }) : null
      if (unmarked) {
        setError(unmarked)
        return
      }
      const refused = await post({ is_completed: true, done_on: filedOn })
      if (refused) {
        setError(refused)
        // The old mark is off already: the panel reads the month as open.
        if (remark) onDone()
        return
      }
      setOpen(false)
      onDone()
      toast({
        title: t('mark_filed_done', { period: periodLabel }),
        // No Ångra after a new mark: taking it off would also take away the mark it
        // replaced, so the month's first filing would read as not filed (Frister can
        // still untick it).
        action: remark ? undefined : (
          <ToastAction
            altText={tCommon('undo')}
            onClick={() => {
              void post({ is_completed: false }).then((undoRefused) => {
                if (undoRefused) toast({ title: undoRefused, variant: 'destructive' })
                onDone()
              })
            }}
          >
            {tCommon('undo')}
          </ToastAction>
        ),
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Button
        variant="outline"
        onClick={() => {
          setFiledOn(today)
          setError(null)
          setOpen(true)
        }}
      >
        <CheckCircleIcon className="h-4 w-4" />
        {t('mark_filed_button')}
      </Button>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (busy) return
          setOpen(next)
          if (!next) setError(null)
        }}
      >
        <DialogContent size="confirm">
          <DialogHeader>
            <DialogTitle>{t('mark_filed_title', { period: periodLabel })}</DialogTitle>
            <DialogDescription>{t('mark_filed_body')}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="agi-filed-on">{t('mark_filed_date')}</Label>
              <Input
                id="agi-filed-on"
                type="date"
                value={filedOn}
                max={today}
                onChange={(e) => setFiledOn(e.target.value)}
                className="tabular-nums"
              />
            </div>
          </div>
          <DialogFooter>
            {error && <DialogFailure>{error}</DialogFailure>}
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={busy}>
              {tCommon('cancel')}
            </Button>
            <Button onClick={() => void mark()} disabled={filedOn.length !== 10 || filedOn > today} loading={busy}>
              {t('mark_filed_button')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
