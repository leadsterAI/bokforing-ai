import { getTranslations } from 'next-intl/server'
import { Card, CardContent } from '@/components/ui/card'
import { ClockIcon } from '@/components/icons'
import { resolveIcon } from '@/lib/extensions/icon-resolver'
import { extensionNameKey, extensionDescriptionKey } from '@/lib/extensions/i18n'
import type { ExtensionDefinition } from '@/lib/extensions/types'
import type { ExtensionLaunchNote } from '@/lib/launch/extension-notes'
import CategoryBadge from './CategoryBadge'
import Link from 'next/link'

export default async function ExtensionCard({
  extension,
  launchNote,
  listLocale,
}: {
  extension: ExtensionDefinition
  /** A service this installation cannot run (lib/launch/extension-notes.ts): said under the description. */
  launchNote?: ExtensionLaunchNote | null
  /** The locale the closed programs are listed in ("Fortnox, Visma och Björn Lundén"). */
  listLocale?: string
}) {
  const t = await getTranslations('extensions')
  const tLaunch = await getTranslations('launch')

  const nameKey = extensionNameKey(extension.slug)
  const descriptionKey = extensionDescriptionKey(extension.slug)
  const name = nameKey ? t(nameKey) : extension.name
  const description = descriptionKey ? t(descriptionKey) : extension.description

  const Icon = resolveIcon(extension.icon)
  const note = !launchNote
    ? null
    : launchNote.kind === 'migration'
      ? tLaunch('row_migration', {
          providers: new Intl.ListFormat(listLocale ?? 'sv', { type: 'conjunction' }).format(launchNote.providers),
        })
      : tLaunch('row')

  return (
    <Card className="group relative">
      <CardContent>
        <div className="flex items-start gap-3 min-w-0">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-secondary flex-shrink-0">
            <Icon className="h-5 w-5 text-foreground" />
          </div>
          <div className="min-w-0">
            {/* The whole card opens the extension: the link's ::after covers it
                (a div card, so the relative box holds in Safari too). */}
            <Link
              href={`/extensions/${extension.sector}/${extension.slug}`}
              className="text-sm font-medium hover:underline after:absolute after:inset-0 after:content-['']"
            >
              {name}
            </Link>
            {/* A sentence: wraps whole, never cut with "…" (our no-cut rule). */}
            <p className="text-xs text-muted-foreground mt-0.5 text-pretty">
              {description}
            </p>
            {note && (
              // A div: the icon renders a block of its own, which a <p> may not hold.
              <div className="mt-1 flex items-start gap-1.5 text-xs font-medium text-muted-foreground">
                <ClockIcon aria-hidden="true" className="mt-px h-3.5 w-3.5 shrink-0" />
                {note}
              </div>
            )}
            <div className="mt-2">
              <CategoryBadge category={extension.category} />
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
