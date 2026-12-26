import { describe, expect, it, vi } from 'vitest'
import { PDFDocument, StandardFonts } from 'pdf-lib'

// The empty skeleton only: the AI extraction module is not loaded for an unread upload's own text.
vi.mock('@/lib/documents/inbox-extraction/extract-invoice-fields', () => ({
  emptyResult: () => ({
    documentKind: null,
    merchantCategory: null,
    legibility: null,
    purchaseTime: null,
    payment: null,
    supplier: { name: null, orgNumber: null, vatNumber: null, address: null, bankgiro: null, plusgiro: null, iban: null, bic: null },
    invoice: { invoiceNumber: null, invoiceDate: null, dueDate: null, paymentReference: null, currency: 'SEK', servicePeriodStart: null, servicePeriodEnd: null, creditedInvoiceNumber: null },
    lineItems: [],
    totals: { subtotal: null, vatAmount: null, total: null, roundingAmount: null },
    vatBreakdown: [],
    prominentAmounts: [],
    confidence: 0,
  }),
}))

const { readByOwnText } = await import('../own-text-reading')

async function makePdf(lines: string[]): Promise<ArrayBuffer> {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  const page = doc.addPage([595, 842])
  lines.forEach((line, i) => page.drawText(line, { x: 72, y: 780 - i * 24, size: 12, font }))
  const bytes = await doc.save()
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
}

describe('readByOwnText: an unread upload reads who, when and how much from its own text', () => {
  it('fills the seller, the day and the total of a text PDF', async () => {
    const pdf = await makePdf(['Faktura', 'Tryckeriet i Skara AB', 'Org.nr 559012-3456', 'Fakturadatum 2026-12-18', 'Visitkort 500 st 1 200,00', 'Moms 25 % 300,00', 'Att betala 1 500,00 kr'])
    const read = await readByOwnText({ buffer: pdf, type: 'application/pdf' }, 1)
    expect(read.supplier.name).toBe('Tryckeriet i Skara AB')
    expect(read.supplier.orgNumber).toBe('559012-3456')
    expect(read.invoice.invoiceDate).toBe('2026-12-18')
    expect(read.totals.total).toBe(1500)
    expect(read.invoice.currency).toBe('SEK')
    expect(read.documentKind).toBe('supplier_invoice')
  })

  it('leaves a photo, a long PDF and a broken file empty', async () => {
    expect((await readByOwnText({ buffer: new ArrayBuffer(8), type: 'image/jpeg' }, null)).totals.total).toBeNull()
    const pdf = await makePdf(['Att betala 1 500,00 kr'])
    expect((await readByOwnText({ buffer: pdf, type: 'application/pdf' }, 40)).totals.total).toBeNull()
    expect((await readByOwnText({ buffer: new TextEncoder().encode('not a pdf').buffer as ArrayBuffer, type: 'application/pdf' }, null)).totals.total).toBeNull()
  })
})
