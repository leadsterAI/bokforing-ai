import { describe, expect, it } from 'vitest'
import { priorYearsStillOpenMessages } from '@/lib/core/bookkeeping/fiscal-year-service'

describe('priorYearsStillOpenMessages', () => {
  it('names one open year in the singular, as before', () => {
    const { message_sv, message_en } = priorYearsStillOpenMessages(['Räkenskapsår 2025'])
    expect(message_sv).toBe(
      'Räkenskapsåret är skapat och du kan bokföra i det direkt. Räkenskapsår 2025 är fortfarande öppet, ' +
        'vilket är normalt medan bokslutet pågår: du får bokföra i båda åren samtidigt. ' +
        'Ingående balanser bokförs automatiskt när bokslutet för föregående år körs.',
    )
    expect(message_en).toContain('Räkenskapsår 2025 is still open, which is normal while its year-end')
    expect(message_en).toContain('both years can be booked at once')
  })

  // A company that moved two years in creates its next year with both open:
  // "Räkenskapsår 2025, Räkenskapsår 2026 är fortfarande öppet" read wrong.
  it('lists two open years with "och" and speaks of them in the plural', () => {
    const { message_sv, message_en } = priorYearsStillOpenMessages(['Räkenskapsår 2025', 'Räkenskapsår 2026'])
    expect(message_sv).toContain('Räkenskapsår 2025 och Räkenskapsår 2026 är fortfarande öppna, ')
    expect(message_sv).toContain('du får bokföra i alla åren samtidigt.')
    expect(message_sv).not.toContain('båda')
    expect(message_en).toContain('Räkenskapsår 2025 and Räkenskapsår 2026 are still open, which is normal while their year-end')
    expect(message_en).toContain('all the years can be booked at once')
  })
})
