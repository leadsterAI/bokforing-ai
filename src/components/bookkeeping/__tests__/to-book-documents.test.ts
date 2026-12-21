import { describe, expect, it } from 'vitest'
import { makeItem, reading } from '@/lib/inkorg/__tests__/fixtures'
import { buildToBookRows } from '@/lib/bookkeeping/to-book'
import { toBookDocuments } from '../to-book-documents'

describe('toBookDocuments', () => {
  it('carries the file name of a document nothing names, beside an empty name (never as the name)', () => {
    const [doc] = toBookDocuments([makeItem({ id: 'up', file_name: 'kvitto-byggmax.jpg' })])
    expect(doc).toMatchObject({ id: 'up', name: '', fileName: 'kvitto-byggmax.jpg' })
  })

  it('carries none where a reading names the document', () => {
    const [doc] = toBookDocuments([makeItem({ id: 'read', file_name: 'IMG_1.jpg', extracted_data: reading({ supplier: { name: 'Clas Ohlson AB' } }) })])
    expect(doc).toMatchObject({ name: 'Clas Ohlson AB', fileName: null })
  })

  it('reaches Att bokföra’s document row, where the list shows it for an empty name', () => {
    const rows = buildToBookRows([], toBookDocuments([makeItem({ id: 'up', file_name: 'kvitto-byggmax.jpg' })]), [], {})
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ kind: 'document', name: '', fileName: 'kvitto-byggmax.jpg' })
  })
})
