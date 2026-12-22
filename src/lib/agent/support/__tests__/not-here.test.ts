import { describe, it, expect } from 'vitest'
import sv from '@/messages/sv.json'
import type { LaunchAvailability } from '@/lib/launch/types'
import { notHereLines, NOT_HERE_HEADING, type LaunchNotes } from '../not-here'

const notes = (sv as { launch: LaunchNotes }).launch

const everything: LaunchAvailability = {
  bank: true,
  skatteverket: true,
  peppol: true,
  companyLookup: true,
  partyLookup: true,
  companyRegister: true,
  migration: { fortnox: true, visma: true, bjornlunden: true, bokio: true, briox: true },
  mail: true,
  inboxMail: true,
  documentReading: true,
  whatsapp: true,
  gmail: true,
  stripe: true,
  zettle: true,
  pos: true,
  spend: true,
} as LaunchAvailability

describe('notHereLines', () => {
  it('says nothing where every service named runs', () => {
    expect(notHereLines(everything, notes)).toBeNull()
  })

  it('says, with the note the inbox shows, that receipts cannot be mailed in where no inbox address exists', () => {
    const lines = notHereLines({ ...everything, inboxMail: false }, notes)!
    expect(lines.startsWith(`${NOT_HERE_HEADING} (`)).toBe(true)
    expect(lines).toContain(notes.inbox_mail)
    expect(lines).toContain('kan alltså inte mejlas eller vidarebefordras in')
    expect(lines.split('\n')).toHaveLength(2)
  })

  it('names the bank file import, with its link, where the bank cannot be connected', () => {
    const lines = notHereLines({ ...everything, bank: false }, notes)!
    expect(lines).toContain(`${notes.bank} Länk: [${notes.bank_action}](/import?mode=bank).`)
    expect(lines).toContain(notes.bank_payments)
  })

  it('names what goes to Skatteverket by hand, and that invoices are sent by hand, where neither runs', () => {
    const lines = notHereLines({ ...everything, skatteverket: false, mail: false, documentReading: false }, notes)!
    expect(lines).toContain(notes.skatteverket)
    expect(lines).toContain(notes.agi)
    expect(lines).toContain(notes.mail_invoice)
    expect(lines).toContain(notes.inbox_card)
  })

  it('has every note it reads', () => {
    for (const key of ['inbox_mail', 'inbox_card', 'bank', 'bank_action', 'bank_payments', 'skatteverket', 'agi', 'mail_invoice']) {
      expect(notes[key], key).toBeTruthy()
    }
  })
})
