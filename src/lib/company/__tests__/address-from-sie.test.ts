import { describe, expect, it, vi } from 'vitest'
import { parseSIEFile } from '@/lib/import/sie-parser'
import {
  addressFillFromSie,
  fillCompanyAddressFromSie,
  splitSwedishPostalLine,
  type CompanyAddressFields,
} from '../address-from-sie'

const NONE: CompanyAddressFields = { address_line1: null, address_line2: null, postal_code: null, city: null, phone: null }
const PARTS = { contact: 'Kjell Persson', street: 'Verkstadsgatan 4', postal: '411 05 Göteborg', phone: '031-12 34 56' }
const SAME = { fileOrgNumber: '559100-0038', companyOrgNumber: '5591000038', mismatch: false }

describe('splitSwedishPostalLine', () => {
  it('reads the postnummer and the ort in the ways files write them', () => {
    expect(splitSwedishPostalLine('411 05 Göteborg')).toEqual({ postalCode: '411 05', city: 'Göteborg' })
    expect(splitSwedishPostalLine('41105 GÖTEBORG')).toEqual({ postalCode: '411 05', city: 'GÖTEBORG' })
    expect(splitSwedishPostalLine('SE-411 05 Göteborg')).toEqual({ postalCode: '411 05', city: 'Göteborg' })
    expect(splitSwedishPostalLine('S-722 15  Västerås ')).toEqual({ postalCode: '722 15', city: 'Västerås' })
  })

  it('leaves a town alone or a foreign line unread', () => {
    expect(splitSwedishPostalLine('Göteborg')).toBeNull()
    expect(splitSwedishPostalLine('0150 Oslo')).toBeNull()
    expect(splitSwedishPostalLine('411 05')).toBeNull()
    expect(splitSwedishPostalLine('')).toBeNull()
  })
})

describe('addressFillFromSie', () => {
  it('gives a company with no address the street, postnummer, ort and phone', () => {
    expect(addressFillFromSie(NONE, PARTS)).toEqual({
      address_line1: 'Verkstadsgatan 4',
      postal_code: '411 05',
      city: 'Göteborg',
      phone: '031-12 34 56',
    })
  })

  it('never touches a company that has a postal address', () => {
    expect(addressFillFromSie({ ...NONE, address_line1: 'Kvarngatan 4', city: 'Göteborg' }, PARTS)).toBeNull()
    expect(addressFillFromSie({ ...NONE, postal_code: '41104', city: 'Göteborg' }, PARTS)).toBeNull()
  })

  it('fills only the empty fields of a half address, and keeps a phone the company has', () => {
    expect(addressFillFromSie({ ...NONE, city: 'Mölndal', phone: '070-111 22 33' }, PARTS)).toEqual({
      address_line1: 'Verkstadsgatan 4',
      postal_code: '411 05',
    })
  })

  it('writes nothing that would leave the address half', () => {
    expect(addressFillFromSie(NONE, { ...PARTS, postal: 'Göteborg' })).toBeNull()
    expect(addressFillFromSie(NONE, { ...PARTS, postal: '' })).toBeNull()
    expect(addressFillFromSie(NONE, null)).toBeNull()
  })

  it('takes the postal line alone when the file names no street (a company\'s own postnummer)', () => {
    expect(addressFillFromSie(NONE, { contact: '', street: '', postal: '411 05 Göteborg', phone: '' })).toEqual({
      postal_code: '411 05',
      city: 'Göteborg',
    })
  })
})

function fakeSupabase(row: CompanyAddressFields | null) {
  const update = vi.fn(() => ({ eq: vi.fn(async () => ({ error: null })) }))
  const from = vi.fn(() => ({
    select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: row, error: null }) }) }),
    update,
  }))
  return { client: { from } as never, update }
}

describe('fillCompanyAddressFromSie', () => {
  it('writes the fill when the file names the company\'s own org number', async () => {
    const { client, update } = fakeSupabase(NONE)
    const wrote = await fillCompanyAddressFromSie(client, 'c1', PARTS, SAME)
    expect(wrote).toMatchObject({ address_line1: 'Verkstadsgatan 4', postal_code: '411 05', city: 'Göteborg' })
    expect(update).toHaveBeenCalledWith(wrote)
  })

  it('writes nothing for a file without #ORGNR or for another organisation', async () => {
    for (const orgCheck of [
      { fileOrgNumber: null, companyOrgNumber: '5591000038', mismatch: false },
      { fileOrgNumber: '556677-8899', companyOrgNumber: '5591000038', mismatch: true },
      { fileOrgNumber: '559100-0038', companyOrgNumber: null, mismatch: false },
    ]) {
      const { client, update } = fakeSupabase(NONE)
      expect(await fillCompanyAddressFromSie(client, 'c1', PARTS, orgCheck)).toBeNull()
      expect(update).not.toHaveBeenCalled()
    }
  })

  it('writes nothing when the company has its address', async () => {
    const { client, update } = fakeSupabase({ ...NONE, address_line1: 'Kvarngatan 4', postal_code: '41104', city: 'Göteborg' })
    expect(await fillCompanyAddressFromSie(client, 'c1', PARTS, SAME)).toBeNull()
    expect(update).not.toHaveBeenCalled()
  })
})

describe('the parser keeps #ADRESS field by field', () => {
  it('reads kontakt, utdelningsadr, postadr and tel', () => {
    const file = [
      '#FLAGGA 0',
      '#SIETYP 4',
      '#FNAMN "Flyttbolaget Test AB"',
      '#ORGNR 559100-0038',
      '#ADRESS "Kjell Persson" "Verkstadsgatan 4" "411 05 Göteborg" "031-12 34 56"',
      '#RAR 0 20260101 20261231',
      '#KONTO 1930 "Företagskonto"',
    ].join('\n')
    const parsed = parseSIEFile(file)
    expect(parsed.header.addressParts).toEqual(PARTS)
    expect(parsed.header.address).toBe('Kjell Persson, Verkstadsgatan 4, 411 05 Göteborg, 031-12 34 56')
  })

  it('leaves the parts empty when the file has no #ADRESS', () => {
    const parsed = parseSIEFile(['#FLAGGA 0', '#SIETYP 4', '#RAR 0 20260101 20261231'].join('\n'))
    expect(parsed.header.addressParts ?? null).toBeNull()
  })
})
