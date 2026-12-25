import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { localUploadPreview } from '../InvoiceInboxWorkspace'

/*
 * bokföring.ai: a photo uploaded in the inbox is drawn from the person's own
 * file while it goes up and once it has landed (production at 390, 25 Dec: a
 * spinner, then an empty pane while the stored document's address was read).
 */
describe('an uploaded photo is drawn from the person\'s file', () => {
  it('makes a local preview for a photo every browser draws', () => {
    const preview = localUploadPreview(new File([new Uint8Array([0xff, 0xd8, 0xff])], 'kvitto.jpg', { type: 'image/jpeg' }))
    expect(preview?.mime).toBe('image/jpeg')
    expect(preview?.url.startsWith('blob:')).toBe(true)
  })

  // A PDF too: its pane stood with a spinner while it went up.
  it('makes one for a PDF, with the file itself for the page that draws it', () => {
    const file = new File(['%PDF-1.7'], 'faktura.pdf', { type: 'application/pdf' })
    const preview = localUploadPreview(file)
    expect(preview?.mime).toBe('application/pdf')
    expect(preview?.file).toBe(file)
  })

  it('leaves a HEIC to the stored document', () => {
    expect(localUploadPreview(new File(['x'], 'IMG_0001.HEIC', { type: 'image/heic' }))).toBeNull()
  })

  it('draws a PDF from the file where the browser shows none, never from its blob: address', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../InvoiceInboxWorkspace.tsx'), 'utf8')
    const pane = src.slice(src.indexOf('function LocalUploadPane({'), src.indexOf('export function DocumentPreview({'))
    expect(pane).toContain("if (preview.mime === 'application/pdf' && drawsInPage) {")
    expect(pane).toContain('file={preview.file}')
    expect(pane).toContain('<DocumentPreview docUrl={preview.url} docMime={preview.mime} documentId={documentId} loadState="ready" />')
  })

  it('keeps the preview from the placeholder to the stored row, and frees the files when the page goes', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../InvoiceInboxWorkspace.tsx'), 'utf8')
    const upload = src.slice(src.indexOf('const uploadFile = useCallback('), src.indexOf('const uploadForPurchase = useCallback('))
    expect(upload).toContain('setLocalPreviews((prev) => ({ ...prev, [tempId]: local }))')
    // Handed to the stored row only while the placeholder's photo is still kept.
    expect(upload).toContain('if (storedId && local) setLocalPreviews((prev) => (prev[tempId] ? { ...prev, [storedId]: local } : prev))')
    // Only the upload that opens in the pane gets one: a queue's other files are not shown.
    expect(upload).toContain('const local = options.autoSelect ? localUploadPreview(file) : null')
    // Drawn before the placeholder shows, and ready at once: no spinner, no hidden skeleton.
    expect(upload.indexOf('const local = localUploadPreview(file)')).toBeLessThan(upload.indexOf('setItems((prev) => [placeholder, ...prev])'))
    expect(src).toMatch(/selected && localPreviews\[selected\.id\] \? \(\s*<LocalUploadPane preview=\{localPreviews\[selected\.id\]\}/)
    expect(src).toContain('for (const url of urls) URL.revokeObjectURL(url)')
    // Freed once the pane shows another row; kept under both of its ids while it hands over.
    expect(src).toContain('const stale = entries.filter(([key, preview]) => key !== selectedId && preview.url !== shownUrl)')
    expect(src).toContain('for (const [, preview] of stale) URL.revokeObjectURL(preview.url)')
  })

  it('gives the placeholder row the chip the stored row reads with, and says saved where nothing reads it', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../InvoiceInboxWorkspace.tsx'), 'utf8')
    const row = src.slice(src.indexOf('function InboxRow({'), src.indexOf('export interface LocalUploadPreview'))
    expect(row).toContain("const documentReading = useDocumentReading()")
    expect(row).toContain("{documentReading === false ? t('saving_chip') : t('processing_chip')}")
    expect(row).not.toContain('<span className="italic">Tolkar dokument med AI…</span>')
  })
})
