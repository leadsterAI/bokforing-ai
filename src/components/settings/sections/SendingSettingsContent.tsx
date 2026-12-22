'use client'

import { useTranslations } from 'next-intl'
import { InvoiceEmailTextsSettings } from '@/components/settings/InvoiceEmailTextsSettings'
import { InvoiceEmailRecipientsSettings } from '@/components/settings/InvoiceEmailRecipientsSettings'
import { InvoiceSenderDomainSettings } from '@/components/settings/InvoiceSenderDomainSettings'
import { SendOrderSection } from '@/components/invoices/send-order/SendOrderSection'
import { SettingsLoadError } from '@/components/settings/SettingsLoadError'
import { SettingsLoadingSkeleton } from '@/components/settings/SettingsLoadingSkeleton'
import { SettingsSectionHeader } from '@/components/settings/SettingsRows'
import { LaunchNote } from '@/components/launch/LaunchNote'
import { useLaunchAvailability } from '@/lib/launch/use-launch-availability'
import { useSettings } from '@/components/settings/useSettings'

/**
 * Försäljning → Utskick: the ways invoices go out and their order, who invoice mail comes from, where replies and copies
 * go and what the invoice mails say. Split out of Fakturering on 2026-09-24,
 * which had grown to ten blocks. When reminders go out is set under
 * Påminnelser och inkasso (CollectionsSettingsContent), with the rest of the
 * reminder and collection settings.
 */
export function SendingSettingsContent() {
  const tNav = useTranslations('settings_nav')
  const tIntro = useTranslations('settings_intro')
  const tLaunch = useTranslations('launch')
  const mailClosed = useLaunchAvailability()?.mail === false
  const { settings, isLoading, updateSettings, refetch } = useSettings()

  if (isLoading) return <SettingsLoadingSkeleton />
  if (!settings) return <SettingsLoadError onRetry={refetch} />

  return (
    <div>
      <SettingsSectionHeader title={tNav('sending')} intro={tIntro('sending')} />

      {/* No mail provider here (lib/launch): the reply-to, copies and texts below wait for e-mail
          sending, so the page says so first, with the way that works meanwhile. */}
      {mailClosed && <LaunchNote className="mt-6">{tLaunch('mail_invoice')}</LaunchNote>}

      {/* The ways and their order: saves on drop, with Ångra on the toast */}
      <SendOrderSection settings={settings} />

      <InvoiceSenderDomainSettings companyName={settings.company_name ?? null} />

      {/* Fixed invoice email recipients: explicit save (owner/admin only) */}
      <InvoiceEmailRecipientsSettings settings={settings} onUpdate={updateSettings} />

      {/* Invoice email texts: autosaves on blur */}
      <InvoiceEmailTextsSettings settings={settings} onUpdate={updateSettings} />
    </div>
  )
}
