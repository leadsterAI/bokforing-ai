import { getLocale, getTranslations } from 'next-intl/server'
import { getAllExtensions } from '@/lib/extensions/sectors'
import { launchAvailability } from '@/lib/launch/availability'
import { extensionLaunchNote } from '@/lib/launch/extension-notes'
import { PageHeader } from '@/components/ui/page-header'
import ExtensionCard from '@/components/extensions/ExtensionCard'
import { WAYS_IN_HREF } from '@/lib/navigation/settings-sections'

export default async function ExtensionsPage() {
  const t = await getTranslations('extensions')
  const tSettings = await getTranslations('settings_nav')
  const extensions = getAllExtensions()
  // The services this installation runs (lib/launch): a card whose service
  // is not here says so instead of promising it.
  const [availability, locale] = await Promise.all([launchAvailability(), getLocale()])

  return (
    <div className="space-y-8">
      {/* Tillägg sits beside the connections, under Källor (V7 coverage). */}
      <PageHeader title={t('page_title')} parent={{ label: tSettings('ways_in'), href: WAYS_IN_HREF }} />

      <section>
        <h2 className="text-xs text-muted-foreground mb-4 font-medium">
          {t('sector_general_name')}
        </h2>
        {/* Two abreast from 34rem of the section's own width, not the window's: beside both menus a
            768 window gave each card ~165 px and "banktransaktionssynk" ran past the edge. */}
        <div className="@container">
        <div className="grid grid-cols-1 @[34rem]:grid-cols-2 gap-4 stagger-enter">
          {extensions.map(ext => (
            <ExtensionCard
              key={ext.slug}
              extension={ext}
              launchNote={extensionLaunchNote(ext.slug, availability)}
              listLocale={locale}
            />
          ))}
        </div>
        </div>
      </section>
    </div>
  )
}
