import { createLogger } from '@/lib/logger'
import { launchAvailability } from '@/lib/launch/availability'
import type { LaunchAvailability } from '@/lib/launch/types'
import { BANK_FILE_IMPORT_PATH } from '@/lib/bank-feed/switch-link'

const log = createLogger('agent.support')

export const NOT_HERE_HEADING = 'Finns inte här än'

/** The launch notes (messages launch.*) the lines are written from. */
export type LaunchNotes = Record<string, string>

/**
 * What this installation does not run yet, as lines for the support
 * assistant's user turn: the launch notes the pages themselves show where a
 * missing service would be (messages launch.*), word for word, so the answer
 * says what the page says. Without them the assistant answered from what the
 * product does where every service is set up, and on production told a user
 * to mail a receipt in where no company has an inbox address (22 Dec 2026).
 * Null when everything named here runs.
 */
export function notHereLines(a: LaunchAvailability, notes: LaunchNotes): string | null {
  const lines: string[] = []
  if (!a.inboxMail) lines.push(`- ${notes.inbox_mail} Kvitton och fakturor kan alltså inte mejlas eller vidarebefordras in.`)
  if (!a.documentReading) lines.push(`- ${notes.inbox_card}`)
  if (!a.bank) {
    lines.push(`- ${notes.bank} Länk: [${notes.bank_action}](${BANK_FILE_IMPORT_PATH}).`)
    lines.push(`- ${notes.bank_payments}`)
  }
  if (!a.skatteverket) lines.push(`- ${notes.skatteverket}`, `- ${notes.agi}`)
  if (!a.mail) lines.push(`- ${notes.mail_invoice}`)
  if (lines.length === 0) return null
  return [`${NOT_HERE_HEADING} (säg det rakt ut när frågan gäller något av det, och lova det aldrig):`, ...lines].join('\n')
}

/** notHereLines for this installation. Null when its availability cannot be read: the answer then goes on without it. */
export async function loadNotHereLines(): Promise<string | null> {
  try {
    const [availability, mod] = await Promise.all([launchAvailability(), import('@/messages/sv.json')])
    const messages = ((mod as { default?: unknown }).default ?? mod) as { launch?: LaunchNotes }
    return messages.launch ? notHereLines(availability, messages.launch) : null
  } catch (err) {
    log.warn('launch availability unavailable', { error: err instanceof Error ? err.message : String(err) })
    return null
  }
}
