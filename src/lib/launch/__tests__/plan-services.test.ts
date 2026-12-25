import { describe, expect, it } from 'vitest'
import { planServicesHere } from '../plan-services'
import type { LaunchAvailability } from '../types'

const NOTHING: LaunchAvailability = {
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

describe('planServicesHere', () => {
  it('names nothing where none of the paid services runs', () => {
    expect(planServicesHere(NOTHING)).toEqual([])
  })

  it('names what runs here, in the order the billing page says it, mail last', () => {
    expect(planServicesHere({ ...NOTHING, documentReading: true, webshops: true, mail: true })).toEqual(['reading', 'assistant', 'webshops', 'mail'])
    expect(planServicesHere({ ...NOTHING, bank: true, skatteverket: true, stripe: true, zettle: true })).toEqual(['bank', 'skv', 'stripe', 'zettle'])
  })

  it('names signing and collections only where the page offers them', () => {
    expect(planServicesHere({ ...NOTHING, mail: true }, { collections: true, signing: true })).toEqual(['collections', 'signing', 'mail'])
    expect(planServicesHere({ ...NOTHING, mail: true }, { collections: false })).toEqual(['mail'])
  })

  it('leaves out what an installation does not run, whatever the original sells', () => {
    const here = planServicesHere({ ...NOTHING, documentReading: true, mail: true })
    expect(here).not.toContain('bank')
    expect(here).not.toContain('skv')
  })
})
