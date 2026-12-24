'use client'

import { useTranslations } from 'next-intl'
import { BookingTemplatesPanel } from '@/components/settings/BookingTemplatesPanel'
import { CounterpartyTemplatesPanel } from '@/components/settings/CounterpartyTemplatesPanel'
import { SettingsSectionHeader } from '@/components/settings/SettingsRows'
import type { CategorizationTemplate } from '@/types'

/** `counterpartyTemplates`: the list as the page read it, drawn at once; null when it was not read. */
export function TemplatesSettingsContent({ counterpartyTemplates = null }: { counterpartyTemplates?: CategorizationTemplate[] | null }) {
  const tNav = useTranslations('settings_nav')
  const tIntro = useTranslations('settings_intro')
  return (
    <div>
      <SettingsSectionHeader title={tNav('templates')} intro={tIntro('templates')} />
      <BookingTemplatesPanel />
      <CounterpartyTemplatesPanel initialTemplates={counterpartyTemplates} />
    </div>
  )
}
