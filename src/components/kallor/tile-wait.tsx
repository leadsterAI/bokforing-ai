'use client'

import { useTranslations } from 'next-intl'
import { useDoorName } from '@/components/inkorg/door-icon'
import { firstSentence } from '@/lib/settings/first-sentence'
import { useLaunchAvailability } from '@/lib/launch/use-launch-availability'
import type { KallorTile } from '@/lib/kallor/sources'
import { AI_CLIENTS } from '@/lib/onboarding/ai-clients'
import { SourceTileSkeleton, type SourceTileWaitWords } from './SourceTile'

/**
 * bokföring.ai: a tile of a group whose reads are still out, in the shape of
 * the tile it will most likely be. Its name and line are the words the tile
 * writes for a company that has connected nothing yet (source-tiles.tsx and
 * MailboxTiles.tsx), drawn as bars, so the wait wraps as the tile will:
 * "Betalningar via banken" takes two lines in a phone's half-width tile, and
 * the row of tiles is already its final height. Where the words come from a
 * read (a bank's own name, a mailbox's address), the tile waits with bars.
 */
export function KallorTileWait({ tile }: { tile: KallorTile }) {
  const words = useTileWaitWords(tile)
  const inboxMailClosed = useLaunchAvailability()?.inboxMail === false
  // The intake address is a wide tile where it can be made here (IntakeTile).
  return <SourceTileSkeleton words={words} wide={tile.kind === 'intake' && !inboxMailClosed} />
}

function useTileWaitWords(tile: KallorTile): SourceTileWaitWords | null {
  const t = useTranslations('kallor')
  const tMail = useTranslations('mail')
  const tConn = useTranslations('settings_connections')
  const tLaunch = useTranslations('launch')
  const doorName = useDoorName()
  const launch = useLaunchAvailability()
  // A source this installation cannot run says so on its tile (lib/launch).
  const closedLine = tLaunch('row')
  switch (tile.kind) {
    case 'bank_connect':
      return {
        name: tile.more ? t('bank_more_name') : t('bank_name'),
        line: launch?.bank === false ? closedLine : tile.more ? t('bank_more_line') : t('bank_line'),
      }
    case 'bank_payments':
      return { name: tConn('bank_payments'), line: launch?.bank === false ? closedLine : firstSentence(tConn('bank_payments_help')).first }
    case 'stripe':
    case 'zettle':
      return { name: tConn(tile.kind), line: launch?.[tile.kind] === false ? closedLine : t(tile.kind === 'stripe' ? 'stripe_line' : 'zettle_line') }
    case 'shopify':
    case 'woocommerce':
    case 'nyehandel':
      return { name: tConn(tile.kind), line: t('shop_line') }
    case 'pos':
    case 'spend':
      return { name: tConn(tile.kind), line: launch?.[tile.kind] === false ? closedLine : t(tile.kind === 'pos' ? 'pos_line' : 'spend_line') }
    case 'pos_provider':
      return { name: tile.provider, line: t('pos_line') }
    case 'payment_feed':
      return { name: tile.provider, line: t('payment_feed_line') }
    case 'peppol':
      return { name: doorName('peppol'), line: launch?.peppol === false ? closedLine : t('peppol_line') }
    case 'skatteverket':
      return { name: tConn('skatteverket'), line: launch?.skatteverket === false ? closedLine : t('skatteverket_line') }
    case 'intake':
      return { name: doorName('intake_email'), line: launch?.inboxMail === false ? closedLine : null }
    case 'whatsapp':
      return { name: doorName('whatsapp'), line: launch?.whatsapp === false ? closedLine : t('whatsapp_line') }
    case 'kivra':
    case 'billo':
      return { name: doorName(tile.kind), line: t(tile.kind === 'kivra' ? 'kivra_line' : 'billo_line') }
    case 'gmail_connect':
      return { name: doorName('mailbox'), line: t('gmail_line') }
    case 'gmail_request':
      return { name: doorName('mailbox'), line: tMail('request_access') }
    case 'gmail_unread':
      return { name: doorName('mailbox'), line: t('gmail_unread') }
    case 'mailbox_add':
      return { name: t('mailbox_add_name'), line: t('mailbox_add_line') }
    case 'ai': {
      const known = AI_CLIENTS.find((client) => client.id === tile.client)
      if (!known) return null
      return { name: known.name, line: tile.client === 'claude' ? t('ai_claude_line') : t('ai_client_line', { client: known.name }) }
    }
    case 'ai_other':
      return { name: t('ai_other_name'), line: t('ai_other_line') }
    case 'bank':
    case 'mailbox':
      return null
  }
}
