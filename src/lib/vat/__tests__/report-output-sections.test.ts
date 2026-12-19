import { describe, expect, it } from 'vitest'
import type { VatDeclarationRutor } from '@/types'
import { vatOutputSections } from '../report-output-sections'

const ZERO_BASES = { base25: 0, base12: 0, base6: 0 }

function rutor(values: Partial<VatDeclarationRutor>): VatDeclarationRutor {
  const all: Record<string, number> = {}
  for (const n of ['05', '06', '07', '08', '10', '11', '12', '20', '21', '22', '23', '24', '30', '31', '32',
    '35', '36', '37', '38', '39', '40', '41', '42', '48', '49', '50', '60', '61', '62']) {
    all[`ruta${n}`] = 0
  }
  return { ...(all as unknown as VatDeclarationRutor), ...values }
}

describe('vatOutputSections', () => {
  it('keeps the sum under the sales table when only sales carry moms', () => {
    const s = vatOutputSections(rutor({ ruta05: 40000, ruta10: 10000 }), { ...ZERO_BASES, base25: 40000 })
    expect(s).toMatchObject({ salesShown: true, reverseChargeShown: false, importShown: false, sumPlace: 'sales', outputVatSum: 10000 })
  })

  it('puts the sum under the reverse-charge table once rutor 30-32 add to it (an EU service bought)', () => {
    const s = vatOutputSections(rutor({ ruta05: 40000, ruta10: 10000, ruta21: 2000, ruta30: 500 }), { ...ZERO_BASES, base25: 40000 })
    expect(s.salesShown).toBe(true)
    expect(s.sumPlace).toBe('reverse_charge')
    expect(s.outputVatSum).toBe(10500)
  })

  it('leaves out the empty sales heading for a building firm under omvänd betalningsskyldighet (walk 85)', () => {
    const s = vatOutputSections(rutor({ ruta24: 12000, ruta30: 3000, ruta41: 30000, ruta48: 3000 }), ZERO_BASES)
    expect(s).toMatchObject({ salesShown: false, reverseChargeShown: true, sumPlace: 'reverse_charge', outputVatSum: 3000 })
  })

  it('ends the output side with import when it has moms', () => {
    const s = vatOutputSections(rutor({ ruta21: 1000, ruta30: 250, ruta50: 8000, ruta60: 2000 }), ZERO_BASES)
    expect(s).toMatchObject({ salesShown: false, reverseChargeShown: true, importShown: true, sumPlace: 'import', outputVatSum: 2250 })
  })

  it('keeps the sales heading and its sum of 0 for a period with nothing', () => {
    expect(vatOutputSections(rutor({}), ZERO_BASES)).toMatchObject({ salesShown: true, sumPlace: 'sales', outputVatSum: 0 })
  })

  it('counts a sales row that shows only its Underlag (revenue on 3001 without moms booked)', () => {
    const s = vatOutputSections(rutor({ ruta21: 1000, ruta30: 250 }), { ...ZERO_BASES, base25: 4000 })
    expect(s.salesShown).toBe(true)
  })

  it('reads a negative box as shown (a period of credit notes)', () => {
    const s = vatOutputSections(rutor({ ruta24: -12000, ruta30: -3000 }), ZERO_BASES)
    expect(s).toMatchObject({ salesShown: false, reverseChargeShown: true, sumPlace: 'reverse_charge', outputVatSum: -3000 })
  })
})
