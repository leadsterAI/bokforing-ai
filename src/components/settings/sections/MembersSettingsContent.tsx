'use client'

import { useTranslations } from 'next-intl'
import { useServerMarkup } from '@/lib/hooks/use-server-markup'
import { CompanyMembersSection } from '@/components/settings/CompanyMembersSection'
import { SettingsSectionHeader } from '@/components/settings/SettingsRows'
import { TakeInRequestCard } from '@/components/settings/TakeInRequestCard'

/**
 * Företag → Medlemmar: who has access to the active company and with which
 * role. Lived at the bottom of Företag until 2026-09-24, where people did not
 * find it; it is its own section now (/settings/company#members redirects here).
 * A byrå's ask to take the company in shows above the members, for the owner.
 */
export function MembersSettingsContent({ initial = null }: { initial?: unknown }) {
  const serverMarkup = useServerMarkup()
  const tNav = useTranslations('settings_nav')
  const tIntro = useTranslations('settings_intro')

  return (
    <div>
      <SettingsSectionHeader title={tNav('members')} intro={tIntro('members')} />
      <TakeInRequestCard />
      {/* bokföring.ai: no input before the page has woken (the list is drawn by the server). */}
      <div inert={serverMarkup || undefined}>
        <CompanyMembersSection initial={initial} />
      </div>
    </div>
  )
}
