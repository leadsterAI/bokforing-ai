import { describe, expect, it } from 'vitest'
import { extensionLaunchNote } from '../extension-notes'
import type { LaunchAvailability } from '../types'

const closed: LaunchAvailability = {
  bank: false,
  skatteverket: false,
  peppol: false,
  companyLookup: false,
  partyLookup: false,
  companyRegister: false,
  migration: { fortnox: false, visma: false, bjornlunden: false, bokio: true, briox: true },
  mail: false,
  inboxMail: false,
  documentReading: false,
  whatsapp: false,
  gmail: false,
  stripe: false,
  zettle: false,
  pos: false,
  spend: false,
  cloudBackup: false,
}

describe('extensionLaunchNote', () => {
  it('marks an extension whose whole service is closed', () => {
    for (const slug of ['enable-banking', 'email', 'tic', 'cloud-backup', 'skatteverket', 'invoice-inbox', 'document-extraction', 'stripe', 'whatsapp-inbox', 'zettle']) {
      expect(extensionLaunchNote(slug, closed)).toEqual({ kind: 'closed' })
    }
  })

  it('says nothing for one that runs here', () => {
    expect(extensionLaunchNote('calendar', closed)).toBeNull()
    expect(extensionLaunchNote('mcp-server', closed)).toBeNull()
    expect(extensionLaunchNote('enable-banking', { ...closed, bank: true })).toBeNull()
  })

  it('names only the programs the move cannot reach', () => {
    expect(extensionLaunchNote('arcim-migration', closed)).toEqual({
      kind: 'migration',
      providers: ['Fortnox', 'Visma', 'Björn Lundén'],
    })
    const all = { ...closed, migration: { fortnox: true, visma: true, bjornlunden: true, bokio: true, briox: true } }
    expect(extensionLaunchNote('arcim-migration', all)).toBeNull()
  })
})
