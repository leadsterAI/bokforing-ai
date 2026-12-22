import { useTranslations } from 'next-intl'
import { cn } from '@/lib/utils'
import { TAP_AREA_CLASS } from '@/components/ui/dry-table-classes'

/**
 * Discreet source-code footer line (WL-06 slice A6).
 *
 * AGPL-3.0 section 13 compliance: the running service must offer its source
 * to everyone who interacts with it over the network, so this renders on BOTH
 * default and branded hosts; never gate it on a brand. It links the source of
 * the service as it runs: Bokföring.ai's public repository, published from
 * this tree after every deploy. Dual-use component: works as a server
 * component (privacy/dpa) and inside client pages (login); next-intl supports
 * useTranslations in both.
 */

const SOURCE_REPO_URL = 'https://github.com/leadsterAI/bokforing-ai'

export function SourceCodeFooter({ className }: { className?: string }) {
  const t = useTranslations('common')
  return (
    // Ink at 70 %, not the muted grey: the line stands on the warm frame on
    // the sign-in, sign-up and way-in pages, where the grey read 4.4:1
    // (WCAG AA asks 4.5:1 for small text); this reads about 4.9:1 there.
    <p className={cn('text-center text-xs text-foreground/70', className)}>
      <a
        href={SOURCE_REPO_URL}
        target="_blank"
        rel="noopener noreferrer"
        // A 16 px line: on a touch screen the shared tap area makes it 40 px (nothing within 12 px of it).
        className={cn('underline underline-offset-[3px] hover:text-foreground transition-colors', TAP_AREA_CLASS)}
      >
        {t('source_code')}
      </a>
    </p>
  )
}
