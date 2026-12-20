import { describe, expect, it } from 'vitest'
import { publicToolNames } from '../public-tool-names'

describe('publicToolNames', () => {
  it('names a canonical tool and its accounted_ alias by the app connection\'s prefix', () => {
    expect(publicToolNames('Reverse it with gnubok_reverse_journal_entry, then gnubok_list_fiscal_periods.')).toBe(
      'Reverse it with bokforing_reverse_journal_entry, then bokforing_list_fiscal_periods.',
    )
    expect(publicToolNames('accounted_list_questions')).toBe('bokforing_list_questions')
    expect(publicToolNames('`gnubok_import_sie`')).toBe('`bokforing_import_sie`')
  })

  it('leaves key prefixes, environment names and ordinary words alone', () => {
    for (const text of [
      'gnubok_sk_live_abc and gnubok_rt_x and accounted_pk_y',
      'Set GNUBOK_CONNECTOR_KEY in the environment.',
      'every row is accounted for; unaccounted_rows stays',
      'bokforing_sk_test_123',
    ]) {
      expect(publicToolNames(text)).toBe(text)
    }
  })
})
