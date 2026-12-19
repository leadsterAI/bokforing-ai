import type { LaunchAvailability, MigrationProvider } from './types'

/**
 * What the Tillägg list (/extensions) says under an extension that runs
 * through an outside service this installation does not have (types.ts):
 * the card still opens the extension, whose own page explains the manual
 * way, but the list no longer promises bank sync or e-mail sending as if
 * they worked here. Only extensions whose whole service is closed get the
 * plain note; the move from other programs names the programs that are
 * closed, since Bokio and Briox run on the customer's own token.
 */
export type ExtensionLaunchNote =
  | { kind: 'closed' }
  | { kind: 'migration'; providers: string[] }

const CLOSED_WHEN: Record<string, (a: LaunchAvailability) => boolean> = {
  'enable-banking': (a) => !a.bank,
  email: (a) => !a.mail,
  tic: (a) => !a.companyLookup,
  'cloud-backup': (a) => !a.cloudBackup,
  skatteverket: (a) => !a.skatteverket,
  'invoice-inbox': (a) => !a.inboxMail,
  'document-extraction': (a) => !a.documentReading,
  stripe: (a) => !a.stripe,
  'whatsapp-inbox': (a) => !a.whatsapp,
  zettle: (a) => !a.zettle,
}

/** The programs as the move's own card names them. */
const PROVIDER_NAMES: Record<MigrationProvider, string> = {
  fortnox: 'Fortnox',
  visma: 'Visma',
  bjornlunden: 'Björn Lundén',
  bokio: 'Bokio',
  briox: 'Briox',
}

export function extensionLaunchNote(slug: string, availability: LaunchAvailability): ExtensionLaunchNote | null {
  if (slug === 'arcim-migration') {
    const closed = (Object.keys(PROVIDER_NAMES) as MigrationProvider[]).filter((p) => !availability.migration[p])
    if (closed.length === 0) return null
    if (closed.length === Object.keys(PROVIDER_NAMES).length) return { kind: 'closed' }
    return { kind: 'migration', providers: closed.map((p) => PROVIDER_NAMES[p]) }
  }
  const isClosed = CLOSED_WHEN[slug]
  return isClosed && isClosed(availability) ? { kind: 'closed' } : null
}
