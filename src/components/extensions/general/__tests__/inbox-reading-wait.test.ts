import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { expectedReadKind } from '../InboxReadingWait'
import { selectInboxFields } from '@/lib/documents/inbox-field-visibility'

/*
 * bokföring.ai: while the AI reads an upload the Inkorg rail stands in the
 * shape the reading fills (production, 25 Dec: a spinner line over six bars,
 * then the Typ, Kategori and Betalsätt lines, the labels and the actions all
 * arrived at once and pushed the pane about).
 */
const src = fs.readFileSync(path.resolve(__dirname, '../InvoiceInboxWorkspace.tsx'), 'utf8')
const rail = src.slice(src.indexOf('function FieldsRail({'), src.indexOf('export function EditableFieldsList({'))

describe('the rail while a document is read', () => {
  it('waits for a photo as a receipt and for a PDF as an invoice', () => {
    expect(expectedReadKind('IMG_0412.jpg', 'image/jpeg')).toBe('receipt')
    expect(expectedReadKind('image.jpg', null)).toBe('receipt')
    expect(expectedReadKind('kvitto.HEIC', null)).toBe('receipt')
    expect(expectedReadKind('faktura.pdf', 'application/pdf')).toBeNull()
    expect(expectedReadKind('faktura.pdf', null)).toBeNull()
    expect(expectedReadKind(null, null)).toBeNull()
  })

  it('shows a receipt\'s labels with the invoice fields folded, as the read receipt does', () => {
    const fields = [
      { key: 'supplier.name', label: 'Leverantör' },
      { key: 'totals.total', label: 'Totalt' },
      { key: 'invoice.invoiceDate', label: 'Fakturadatum' },
      { key: 'invoice.dueDate', label: 'Förfallodatum' },
    ]
    const { shown, hiddenCount } = selectInboxFields({ documentKind: 'receipt', fields, hasValue: () => false, showAll: false })
    expect(shown.map((f) => f.label)).toEqual(['Leverantör', 'Totalt', 'Inköpsdatum'])
    expect(hiddenCount).toBe(1)
  })

  it('has no spinner line and keeps every block in its place', () => {
    expect(rail).not.toContain('Tolkar dokument med AI')
    // One Typ block: a kind the sender named shows in the real one.
    expect(rail).toContain('{awaitsReading && !resolvedKind && <ReadingKindWait receipt={expectedKind === \'receipt\'} />}')
    expect(rail).toContain(": expectedReadKind(item.fileName, docMime)")
    // A stored row in 'processing' is read whatever the browser knows; only an upload on its way is an unread save.
    expect(rail).toContain("const awaitsReading = isExtracting || (!!item.isPlaceholder && documentReading !== false)")
    expect(rail).toContain("const savingUnread = !!item.isPlaceholder && documentReading === false")
    expect(rail).toContain('{awaitsReading && <CategoryWait />}')
    expect(rail).toContain("{awaitsReading && <span className=\"normal-case tracking-normal\">{t('reading_status')}</span>}")
    // The fields stand with their labels, inert, shimmering past 300 ms.
    expect(rail).toContain('<div inert aria-busy="true" data-prefill-waiting={readingLate || undefined}>')
    expect(rail).toContain('data={waitingData}')
    // Momsfördelning has its place inside the list, as the read one.
    expect(src).toContain('{readingWait && vatRows.length === 0 && <VatSplitWait />}')
    // The actions are there from the start and take no press until the reading lands.
    // inert too: a disabled fieldset neither stops a link nor Radix's pointerdown (the payer menu opened).
    expect(rail).toContain('<fieldset disabled={inFlight || undefined} inert={inFlight || undefined} className="min-w-0 border-t-hairline px-4 py-3 space-y-2 max-xl:order-first max-xl:border-t-0">')
    expect(rail).toContain('<PayerChoiceSelect value={payer} onChange={setPayer} accountingMethod={accountingMethod} disabled={inFlight} />')
    // Every action dims while it waits, the text buttons too.
    expect(rail.match(/hover:underline pt-1 disabled:pointer-events-none disabled:opacity-40/g)?.length).toBe(4)
    expect(rail).not.toContain('{!inFlight && (\n      <div className="border-t-hairline px-4 py-3 space-y-2">')
  })

  it('gives an upload\'s provenance line its place before the arrivals answer', () => {
    expect(rail).toContain("pending={item.source === 'upload' ? <ProvenanceWait /> : undefined}")
    const provenance = fs.readFileSync(path.resolve(__dirname, '../InboxArrivalProvenance.tsx'), 'utf8')
    expect(provenance).toContain("if (state.status === 'loading' && pending !== undefined && variant === 'full') return <>{pending}</>")
  })

  it('lets an upload nothing will read wait in the shape it is stored in', () => {
    expect(rail).toContain('const showsKindChoice = choosesKind || (savingUnread && !isResolved)')
    expect(rail).toContain('disabled={choosingKind || inFlight}')
    expect(rail).toContain('{(item.extraction_skipped || savingUnread) && !isResolved && !isLinkedToTransaction && !hasAnyExtractedField(data) && (')
    expect(rail).toContain('<div inert={savingUnread || undefined}>')
  })

  it('says it in both languages', () => {
    const sv = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../../../messages/sv.json'), 'utf8'))
    const en = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../../../messages/en.json'), 'utf8'))
    expect(sv.inbox_workspace.reading_status).toBe('Läses')
    expect(en.inbox_workspace.reading_status).toBe('Reading')
  })
})
