'use client'

import { useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { saveSettingsInDialog } from '@/components/settings/use-save-settings'
import type { ErrorLocale } from '@/lib/errors/get-error-message'
import { hasPostalAddress } from '@/lib/invoices/invoice-parties'
import type { CompanySettings } from '@/types'

type SellerFields = Pick<CompanySettings, 'company_name' | 'address_line1' | 'postal_code' | 'city'>

interface SellerAddressDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The company's stored details: the fields start from them. */
  settings: Partial<SellerFields> | null
  /** A send waits behind the dialog: its button says the send goes on. */
  continues: boolean
  /** Called with what was saved, after PUT /api/settings answered. */
  onSaved: (updates: Partial<CompanySettings>) => void
}

/** "41301" and "413 01" are both written "413 01", as an address prints it. */
function tidyPostalCode(value: string): string {
  const trimmed = value.trim()
  const match = trimmed.match(/^(\d{3}) ?(\d{2})$/)
  return match ? `${match[1]} ${match[2]}` : trimmed
}

/**
 * The company's own name and address, typed over the invoice where they are
 * missing (ML 17 kap. 24 § asks for them on a full faktura). The way in lets
 * a new company leave its address for later, so the first invoice is where it
 * is asked: here, without leaving the invoice for Inställningar, where an
 * in-app move would have dropped the unsaved invoice. Saved to the company
 * details (PUT /api/settings), so every later invoice has it.
 */
export function SellerAddressDialog({ open, onOpenChange, settings, continues, onSaved }: SellerAddressDialogProps) {
  const t = useTranslations('invoice_parties')
  const tCompany = useTranslations('settings_company')
  const tCommon = useTranslations('common')
  const locale = useLocale() as ErrorLocale
  const [name, setName] = useState('')
  const [street, setStreet] = useState('')
  const [postalCode, setPostalCode] = useState('')
  const [city, setCity] = useState('')
  const [saving, setSaving] = useState(false)
  // A refused save says why here, by the button, not in a toast behind the dialog.
  const [failure, setFailure] = useState<string | null>(null)
  // The name is asked only when the company has none; the way in always sets it.
  const [askName, setAskName] = useState(false)

  const [openedFor, setOpenedFor] = useState(false)
  if (open !== openedFor) {
    setOpenedFor(open)
    if (open) {
      setName(settings?.company_name ?? '')
      setAskName(!settings?.company_name?.trim())
      setStreet(settings?.address_line1 ?? '')
      setPostalCode(settings?.postal_code ?? '')
      setCity(settings?.city ?? '')
      setFailure(null)
    }
  }

  const complete =
    (!askName || name.trim().length > 0) &&
    hasPostalAddress({ address_line1: street, postal_code: postalCode, city })

  async function save() {
    if (!complete || saving) return
    const updates: Partial<CompanySettings> = {
      ...(askName && { company_name: name.trim() }),
      address_line1: street.trim(),
      postal_code: tidyPostalCode(postalCode),
      city: city.trim(),
    }
    setSaving(true)
    setFailure(null)
    const refused = await saveSettingsInDialog(updates, locale)
    setSaving(false)
    if (refused) {
      setFailure(refused)
      return
    }
    onSaved(updates)
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !saving && onOpenChange(next)}>
      <DialogContent size="confirm">
        <DialogHeader>
          <DialogTitle>{t('seller_dialog_title')}</DialogTitle>
          {/* One sentence: where a phone breaks it, its two lines even out. */}
          <DialogDescription className="[text-wrap:balance]">{t('seller_dialog_description')}</DialogDescription>
        </DialogHeader>
        {/* A <div>, not a <form>: React carries a portalled form's submit and
            keys up to the editor's own form, so Enter is the save here and
            goes no further. */}
        <div
          className="space-y-4"
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
            event.preventDefault()
            event.stopPropagation()
            void save()
          }}
        >
          {askName && (
            <div className="space-y-1.5">
              <Label htmlFor="seller-company-name">{tCompany('company_name_label')}</Label>
              <Input id="seller-company-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="organization" />
            </div>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="seller-address-line1">{tCompany('address_label')}</Label>
            <Input
              id="seller-address-line1"
              value={street}
              onChange={(e) => setStreet(e.target.value)}
              autoComplete="address-line1"
            />
          </div>
          <div className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)] gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="seller-postal-code">{tCompany('postal_code_label')}</Label>
              <Input
                id="seller-postal-code"
                value={postalCode}
                onChange={(e) => setPostalCode(e.target.value)}
                // Written as it will print ("413 01") once the person leaves it.
                onBlur={() => setPostalCode((value) => tidyPostalCode(value))}
                inputMode="numeric"
                autoComplete="postal-code"
                className="tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="seller-city">{tCompany('city_label')}</Label>
              <Input id="seller-city" value={city} onChange={(e) => setCity(e.target.value)} autoComplete="address-level2" />
            </div>
          </div>
          {failure && (
            <p role="alert" className="text-sm text-destructive">
              {t('seller_dialog_failed')} {failure}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            {tCommon('cancel')}
          </Button>
          <Button onClick={() => void save()} loading={saving} disabled={!complete}>
            {continues ? t('seller_dialog_save_continue') : tCommon('save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
