// The documents as their PDFs print them, as the app's pdf-template and payslip-template: the
// invoice drawn from Inställningar › Fakturor (layout, typsnitt, färger, logotyp, texts,
// betalningsuppgifter, OCR) and Företagsuppgifter, and the pages that show one on an address of its
// own (/app/invoices/:id/pdf, /app/salary/:id/lonespec/:emp). Settings' Förhandsvisa faktura draws a
// sample with the same sheet. A file of its own: fetched when a document is opened.
import { Fragment, useEffect, useLayoutEffect, type ReactNode } from 'react'
import { useParams } from 'wouter'
import { COMPANY, STAFF, type Customer, type InvLine, type Invoice, type Quote, type SalaryRun } from '../model'
import { invNo, pfNo, quoteLines, quoteNo, quoteSums, useStore, type Books } from '../store'
import { cx, kr, MONTHS, num } from '../format'
import { FONTS, invoiceAccount, ocrOf } from './invkit'
import { addressLines, custNoOf, deliveryLines } from './custform'

/** What one sheet prints. */
export type SheetDoc = {
  kind: 'Faktura' | 'Proformafaktura' | 'Offert' | 'Kreditfaktura'
  /** As printed: the prefix and number, or the PF-, OF- or KR- number; '' for a draft without one yet. */
  no: string
  date: string
  due: string
  ourRef?: string
  yourRef?: string
  /** The buyer as the app's Till block prints them: name, address lines, org.nr, VAT, kundnummer and
   *  Märkning. A private person's number is never printed (ML 17 kap. 24 § asks name and address). */
  to: { name: string; lines: string[]; org?: string; vat?: string; custNo?: string; marking?: string; delivery?: string[] }
  lines: (InvLine & { art?: string })[]
  net: number
  vat: number
  total: number
  note?: string
  payLink?: string
  /** A draft: UTKAST across the page, as the app's PDF of a document not sent yet. */
  draft?: boolean
  /** A kreditfaktura's reference to the invoice it credits (ML 17 kap. 22-23 §). */
  creditRef?: string
  /** What the stamp and the payment area say: paid (BETALD and its date), credited, or cancelled (MAKULERAD). */
  status?: 'paid' | 'credited' | 'cancelled'
  /** A paid invoice: the day and what was paid, in the payment area's slot. */
  paid?: { date?: string; amount: number }
  /** The customer's Fakturaspråk: an English document prints every word in English, as the app's. */
  lang?: 'sv' | 'en'
}

/** The Till block of a customer's documents. */
export function buyerOf(c: Customer | undefined, name: string): SheetDoc['to'] {
  if (!c) return { name, lines: [] }
  const business = c.type !== 'individual'
  return {
    name: c.name,
    lines: addressLines(c),
    org: business ? c.org || undefined : undefined,
    vat: business ? c.vat || undefined : undefined,
    custNo: custNoOf(c) || undefined,
  }
}

/** A real invoice as its sheet prints it; a proforma under its PF- number. */
export function invoiceDoc(b: Books, inv: Invoice, pf?: string, shownNo?: string): SheetDoc {
  const c = b.customers.find((x) => x.id === inv.cust)
  const draft = !pf && inv.state === 'draft' && !shownNo
  const doc: SheetDoc = {
    kind: pf ? 'Proformafaktura' : 'Faktura',
    no: draft ? '' : (pf ?? shownNo ?? invNo(inv)),
    date: inv.date,
    due: inv.due,
    ourRef: inv.ourRef ?? (inv.by === 'Claude' || inv.by === 'ChatGPT' ? `${inv.by} för ${b.user.name}` : inv.by),
    yourRef: inv.yourRef ?? (c?.ref || undefined),
    to: { ...buyerOf(c, b.custName(inv.cust)), marking: inv.marking || undefined, delivery: deliveryLines(inv.delivery, c?.country) },
    lang: c?.lang ?? 'sv',
    lines: inv.lines.map((l) => ({ ...l, art: b.articles.find((a) => a.name === l.text)?.no })),
    net: inv.net,
    vat: inv.vat,
    total: inv.total,
    note: inv.note,
    payLink: inv.payLink,
    ...(draft ? { draft: true } : {}),
  }
  if (inv.credit) {
    doc.kind = 'Kreditfaktura'
    doc.creditRef = invNo(b.invoices.find((x) => x.id === inv.credit!.of) ?? { no: null })
    // Undone (Ångra kreditering): makulerad. Not sent yet: a draft.
    if (inv.credit.undone) doc.status = 'cancelled'
    else if (!inv.sentAt) doc.draft = true
  } else if (!pf && inv.state === 'credited') doc.status = 'credited'
  else if (!pf && inv.state === 'paid') {
    doc.status = 'paid'
    doc.paid = { date: inv.paid, amount: inv.total }
  }
  return doc
}

/** An offert as its sheet prints it, as the app's quote PDF: OF- number, Offertdatum, Giltig till
 *  (in the due date's place), Summa and its own payment area. Unsent, it is a draft (UTKAST). */
export function quoteDoc(b: Books, q: Quote): SheetDoc {
  const c = b.customers.find((x) => x.id === q.cust)
  const sums = quoteSums(q)
  return {
    kind: 'Offert',
    no: quoteNo(q.no),
    date: q.date,
    due: q.valid,
    ourRef: q.ourRef ?? b.user.name,
    yourRef: q.yourRef ?? (c?.ref || undefined),
    to: buyerOf(c, b.custName(q.cust)),
    lang: c?.lang ?? 'sv',
    lines: quoteLines(q).map((l) => ({ ...l, art: b.articles.find((a) => a.name === l.text)?.no })),
    net: sums.net,
    vat: sums.vat,
    total: sums.total,
    note: q.note,
    ...(q.cancelled ? { status: 'cancelled' as const } : !q.sent ? { draft: true } : {}),
  }
}

const isHex = (v: unknown) => /^#[0-9a-fA-F]{6}$/.test(String(v ?? ''))
/** The sheet's words in Swedish and English, as the app's PDF_LABELS, PAYMENT_AREA_LABELS and
 *  INVOICE_PAYMENT_ROW_LABELS. */
const WORDS = {
  sv: {
    title: { Faktura: 'FAKTURA', Proformafaktura: 'PROFORMAFAKTURA', Offert: 'OFFERT', Kreditfaktura: 'KREDITFAKTURA' },
    no: 'Nr',
    preview: 'FÖRHANDSGRANSKNING',
    from: 'Från',
    to: 'Till',
    invoiceDate: 'Fakturadatum',
    dueDate: 'Förfallodatum',
    quoteDate: 'Offertdatum',
    validUntil: 'Giltig till',
    ourRef: 'Vår referens:',
    yourRef: 'Er referens:',
    marking: 'Märkning:',
    delivery: 'Leveransadress:',
    custNo: 'Kundnr',
    orgNo: 'Org.nr',
    vat: 'VAT',
    creditRef: (n: string) => `Denna kreditfaktura avser och krediterar faktura nr ${n}`,
    cols: ['Art.nr', 'Beskrivning', 'Antal', 'à-pris', 'Moms', 'Belopp'],
    subtotal: 'Delsumma',
    net: (r: number) => `Netto ${r}%`,
    vatRow: (r: number) => `Moms ${r}%`,
    toPay: 'Att betala',
    toCredit: 'Att kreditera',
    total: 'Summa',
    proforma: 'Detta är en proformafaktura och utgör ingen betalningsanmodan.',
    quote: 'Detta är en offert och utgör ingen faktura eller betalningsanmodan.',
    notRegistered: 'Företaget är inte momsregistrerat. Mervärdesskatt redovisas ej.',
    seat: 'Säte',
    vatRegNo: 'Momsreg.nr',
    fSkatt: 'Godkänd för F-skatt',
    page: 'Sida 1 av 1',
    paidStamp: 'BETALD',
    voidStamp: 'MAKULERAD',
    creditedStamp: 'KREDITERAD',
    draft: 'UTKAST',
    currency: 'kr',
    kickerPayment: 'Betalning',
    kickerCredit: 'Kredit',
    kickerQuote: 'Offert',
    remaining: 'Kvar att betala',
    creditsInvoice: 'Avser faktura',
    contact: 'Kontakt',
    email: 'E-post',
    phone: 'Telefon',
    paid: 'Betald',
    cancelled: 'Makulerad, ska inte betalas.',
    cancelledNo: (n: string) => `Faktura ${n} har makulerats. Numret behålls i serien för att hålla nummerföljden obruten enligt ML 17 kap 24§, men dokumentet är inte ett giltigt fakturaunderlag.`,
    cancelledDraft: 'Detta utkast har makulerats och är inte ett giltigt fakturaunderlag.',
    credited: 'Krediterad, ska inte betalas.',
    rows: { bankgiro: 'Bankgiro', plusgiro: 'Plusgiro', bank: 'Bankkonto', swish: 'Swish', iban: 'IBAN', bic: 'BIC/SWIFT', link: 'Betala online', ocr: 'OCR/Referens', message: 'Meddelande' },
  },
  en: {
    title: { Faktura: 'INVOICE', Proformafaktura: 'PROFORMA INVOICE', Offert: 'QUOTE', Kreditfaktura: 'CREDIT NOTE' },
    no: 'No.',
    preview: 'PREVIEW',
    from: 'From',
    to: 'To',
    invoiceDate: 'Invoice date',
    dueDate: 'Due date',
    quoteDate: 'Quote date',
    validUntil: 'Valid until',
    ourRef: 'Our reference:',
    yourRef: 'Your reference:',
    marking: 'Buyer reference:',
    delivery: 'Delivery address:',
    custNo: 'Customer no.',
    orgNo: 'Reg. no.',
    vat: 'VAT',
    creditRef: (n: string) => `This credit note credits invoice no. ${n}`,
    cols: ['Item no.', 'Description', 'Qty', 'Unit price', 'VAT', 'Amount'],
    subtotal: 'Subtotal',
    net: (r: number) => `Net ${r}%`,
    vatRow: (r: number) => `VAT ${r}%`,
    toPay: 'Total due',
    toCredit: 'To credit',
    total: 'Total',
    proforma: 'This is a proforma invoice and is not a request for payment.',
    quote: 'This is a quote and is not an invoice or a request for payment.',
    notRegistered: 'The seller is not VAT-registered. No VAT is charged on this invoice.',
    seat: 'Registered office',
    vatRegNo: 'VAT reg. no.',
    fSkatt: 'Approved for F-tax (Godkänd för F-skatt)',
    page: 'Page 1 of 1',
    paidStamp: 'PAID',
    voidStamp: 'VOID',
    creditedStamp: 'CREDITED',
    draft: 'DRAFT',
    currency: 'SEK',
    kickerPayment: 'Payment',
    kickerCredit: 'Credit',
    kickerQuote: 'Quote',
    remaining: 'Balance due',
    creditsInvoice: 'Credits invoice',
    contact: 'Contact',
    email: 'Email',
    phone: 'Phone',
    paid: 'Paid',
    cancelled: 'Void, do not pay.',
    cancelledNo: (n: string) => `Invoice ${n} has been voided. The number is retained in the sequence to keep the numbering unbroken (ML 17 kap 24§, Swedish VAT Act), but this document is not a valid invoice.`,
    cancelledDraft: 'This draft has been voided and is not a valid invoice.',
    credited: 'Credited, do not pay.',
    rows: { bankgiro: 'Bankgiro', plusgiro: 'Plusgiro', bank: 'Bank account', swish: 'Swish', iban: 'IBAN', bic: 'BIC/SWIFT', link: 'Pay online', ocr: 'Reference', message: 'Reference' },
  },
} as const
type Words = (typeof WORDS)[keyof typeof WORDS]

/** A row's unit as the app's unit-labels: English names on an English document, and the count's form
 *  (1 dag, 2 dagar; 1 day, 2 days). */
const EN_UNITS: Record<string, string> = { st: 'pcs', tim: 'h', dag: 'day', månad: 'month', mån: 'month', vecka: 'week', år: 'year', kvm: 'm2' }
const FORMS: [string, string][] = [['dag', 'dagar'], ['månad', 'månader'], ['vecka', 'veckor'], ['timme', 'timmar'], ['day', 'days'], ['month', 'months'], ['week', 'weeks'], ['year', 'years'], ['hour', 'hours'], ['piece', 'pieces']]
function unitOf(unit: string, lang: 'sv' | 'en', qty: number): string {
  const label = lang === 'en' ? (EN_UNITS[unit.trim().toLowerCase()] ?? unit) : unit
  const forms = FORMS.find((f) => f.includes(label.trim().toLowerCase()))
  return forms ? (Math.abs(qty) === 1 ? forms[0] : forms[1]) : label
}
/** One part of the footer's line stays whole: a wrap falls between the parts. */
const whole = (s: string) => s.replace(/ /g, ' ')
const swishShown = (v: string) => {
  const d = v.replace(/\D/g, '')
  if (d.length !== 10) return v
  if (d.startsWith('123')) return `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6, 8)} ${d.slice(8)}`
  if (d.startsWith('07')) return `${d.slice(0, 3)}-${d.slice(3, 6)} ${d.slice(6, 8)} ${d.slice(8)}`
  return v
}
const ibanShown = (v: string) => v.replace(/\s/g, '').toUpperCase().replace(/(.{4})/g, '$1 ').trim()
const linkShown = (url: string) => {
  const d = url.replace(/^https?:\/\//, '')
  return d.length > 40 ? `${d.slice(0, 37)}...` : d
}

type PayRow = { label: string; value: string; strong?: boolean; href?: string }
type PayArea = {
  kicker: string
  label: string
  amount: number
  detail?: { label: string; value: string }
  rows: PayRow[]
  status?: { head: string; text?: string }
  paid?: { date?: string; amount: number }
}

/** The payment area's words for one document, as the app's buildPdfPaymentArea; none on a proforma. */
function payArea(b: Books, doc: SheetDoc, W: Words): PayArea | null {
  if (doc.kind === 'Proformafaktura') return null
  const s = b.settings
  const on = (k: string, def: boolean) => (s[k] ?? def) === true
  const creditNote = doc.kind === 'Kreditfaktura'
  if (doc.status === 'cancelled' && doc.kind !== 'Offert')
    return {
      kicker: creditNote ? W.kickerCredit : W.kickerPayment,
      label: W.toPay,
      amount: 0,
      rows: [],
      status: { head: W.cancelled, text: doc.no ? W.cancelledNo(doc.no) : W.cancelledDraft },
    }
  if (creditNote) return { kicker: W.kickerCredit, label: W.toCredit, amount: doc.total, rows: [], detail: doc.creditRef ? { label: W.creditsInvoice, value: doc.creditRef } : undefined }
  if (doc.kind === 'Offert') {
    const rows: PayRow[] = []
    if (doc.ourRef) rows.push({ label: W.contact, value: doc.ourRef })
    if (b.co.email) rows.push({ label: W.email, value: b.co.email })
    if (b.co.phone) rows.push({ label: W.phone, value: b.co.phone })
    return { kicker: W.kickerQuote, label: W.total, amount: doc.total, detail: { label: W.validUntil, value: doc.due }, rows }
  }
  if (doc.status === 'credited') return { kicker: W.kickerPayment, label: W.toPay, amount: 0, rows: [], status: { head: W.credited } }
  // The account's ways to pay in the app's order, at most six, then the reference the customer copies.
  const acc = invoiceAccount(b)
  const R = W.rows
  const rows: PayRow[] = []
  const giro = (on('pdf-bg', true) && !!acc?.bankgiro) || (on('pdf-pg', true) && !!acc?.plusgiro)
  if (on('pdf-bg', true) && acc?.bankgiro) rows.push({ label: R.bankgiro, value: acc.bankgiro })
  if (on('pdf-pg', true) && acc?.plusgiro) rows.push({ label: R.plusgiro, value: acc.plusgiro })
  if (acc?.clearing && acc?.number) rows.push({ label: R.bank, value: `${acc.bank ? `${acc.bank}, ` : ''}${acc.clearing}-${acc.number.replace(/(?<=[\d-]) (?=\d)/g, '\u00a0')}` })
  if (on('pdf-swish', false) && acc?.swish) rows.push({ label: R.swish, value: swishShown(acc.swish) })
  if (acc?.iban) rows.push({ label: R.iban, value: ibanShown(acc.iban) })
  if (acc?.bic) rows.push({ label: R.bic, value: acc.bic })
  if (doc.payLink) rows.push({ label: R.link, value: linkShown(doc.payLink), href: doc.payLink })
  // OCR as the app's invoiceShowsOcrReference: on a Swedish invoice that prints a bankgiro or plusgiro;
  // otherwise the invoice number is the reference.
  const ocr = on('pdf-ocr', true) && doc.lang !== 'en' && giro
  const reference: PayRow = ocr
    ? { label: R.ocr, value: doc.no ? ocrOf(doc.no, on('pdf-ocr-len', false)) || '-' : '-', strong: true }
    : { label: R.message, value: doc.no || '-', strong: true }
  const due = { label: W.dueDate, value: doc.due }
  const all = [...rows.slice(0, 6), reference]
  if (doc.status === 'paid') return { kicker: W.kickerPayment, label: W.remaining, amount: 0, detail: due, rows: all, paid: doc.paid ?? { amount: doc.total } }
  return { kicker: W.kickerPayment, label: W.toPay, amount: doc.total, detail: due, rows: all }
}

/**
 * One document as the app's invoice PDF draws it (lib/invoices/pdf-template and pdf/styles): the
 * identity band (logo or name, the title and Nr, Fakturadatum, Från and Till), the rows, the totals
 * with their notice and fine print, the payment area at the foot of the page and the footer's
 * statutory line. Inställningar › Fakturor's layout, typsnitt, colours, logo and texts take effect.
 * Sizes are the PDF's points on an A4 page: --u is one point, at the sheet's text scale.
 */
export function InvoiceSheet({ b, doc }: { b: Books; doc: SheetDoc }) {
  const s = b.settings
  const on = (k: string, def: boolean) => (s[k] ?? def) === true
  const layout = ['standard', 'letter', 'centered'].includes(String(s['pdf-layout'])) ? String(s['pdf-layout']) : 'standard'
  const fontFamily = (FONTS.find(([f]) => f === String(s['pdf-font'] ?? 'Helvetica')) ?? FONTS[0])[1]
  const color = isHex(s['pdf-color']) ? String(s['pdf-color']) : '#1a1a1a'
  const accent = isHex(s['pdf-accent']) ? String(s['pdf-accent']) : '#666666'
  const logo = on('pdf-logo', true) && typeof s['logo-img'] === 'string' && s['logo-img'] ? String(s['logo-img']) : ''
  const quote = doc.kind === 'Offert'
  const proforma = doc.kind === 'Proformafaktura'
  const creditNote = doc.kind === 'Kreditfaktura'
  const lang = doc.lang === 'en' ? 'en' : 'sv'
  const W: Words = WORDS[lang]
  const co = b.co
  const registered = s['tax-vat'] !== false
  const vatNo = registered ? String(s['tax-vatno'] ?? (b.demo ? COMPANY.vatNo : '')).trim() : ''
  const fSkatt = s['tax-f'] !== false
  const artNo = on('pdf-artno', false) && doc.lines.some((l) => l.art)
  const tagline = String(s['pdf-tagline'] ?? '').trim()
  const footerText = String(s['pdf-footer'] ?? '').trim()
  // VAT per rate, as the PDF's rows: one Moms row, or Netto and Moms per rate when the rows carry several.
  const rates = [...new Set(doc.lines.map((l) => l.vat))].sort((x, y) => y - x)
  const baseAt = (r: number) => doc.lines.filter((l) => l.vat === r).reduce((t, l) => t + Math.round(l.qty * l.price), 0)
  const vatAt = (r: number) => doc.lines.filter((l) => l.vat === r).reduce((t, l) => t + Math.round((Math.round(l.qty * l.price) * l.vat) / 100), 0)
  const showVatCol = rates.length > 1
  const notices = [!registered && doc.vat === 0 ? W.notRegistered : '', proforma ? W.proforma : quote ? W.quote : ''].filter(Boolean)
  // Dröjsmålsränta, then Betalningsvillkor: payment terms, so never on an offert or a kreditfaktura. An
  // English invoice prints the English texts, each falling back to the Swedish one (the app's fine-print).
  const text = (k: string) => String(s[k] ?? '').trim()
  const finePrint = quote || creditNote ? [] : (lang === 'en' ? [text('pdf-late-en') || text('pdf-late'), text('pdf-terms-en') || text('pdf-terms')] : [text('pdf-late'), text('pdf-terms')]).filter(Boolean)
  const area = payArea(b, doc, W)
  const stamp =
    doc.status === 'cancelled'
      ? { text: W.voidStamp, tone: 'is-void' }
      : doc.draft || creditNote || doc.kind !== 'Faktura'
        ? null
        : doc.status === 'paid'
          ? { text: doc.paid?.date ? `${W.paidStamp} ${doc.paid.date}` : W.paidStamp, tone: 'is-paid' }
          : doc.status === 'credited'
            ? { text: W.creditedStamp, tone: 'is-void' }
            : null
  const stampMark = stamp ? <p className={cx('pa-iv-stamp', stamp.tone)}>{stamp.text}</p> : null
  const sellerLines = [co.street, [co.postal, co.city].filter(Boolean).join(' ')].filter(Boolean)
  const statutory = [
    co.name,
    ...sellerLines,
    co.org && `${W.orgNo} ${co.org}`,
    co.seat && `${W.seat} ${co.seat}`,
    vatNo && `${W.vatRegNo} ${vatNo}`,
    fSkatt && W.fSkatt,
  ]
    .filter((x): x is string => !!x)
    .map(whole)
    .join(' · ')
  // The rows' column widths, as the PDF's flex shares.
  const cols = [...(artNo ? [1.1] : []), 4.6, 1.3, 1.5, ...(showVatCol ? [0.9] : []), 1.6]
  const share = cols.reduce((t, x) => t + x, 0)

  const logoSlot = <div className="pa-iv-logo">{logo ? <img src={logo} alt={co.name} /> : <p className="pa-iv-slotname">{co.name}</p>}</div>
  const titleBlock = (
    <div className="pa-iv-titleblock">
      <p className="pa-iv-title" style={{ color }}>
        {W.title[doc.kind]}
      </p>
      <p className="pa-iv-no">{doc.no ? `${W.no} ${doc.no}` : W.preview}</p>
    </div>
  )
  const headerLine = tagline ? <p className="pa-iv-headtext">{tagline}</p> : null
  const item = (label: string, value: string) => (
    <div className="pa-iv-item">
      <p className="pa-iv-label">{label}</p>
      <p className="pa-iv-strong">{value}</p>
    </div>
  )
  const facts = (
    <div className="pa-iv-col">
      {quote ? (
        <>
          {item(W.quoteDate, doc.date)}
          {item(W.validUntil, doc.due)}
        </>
      ) : (
        <>
          {item(W.invoiceDate, doc.date)}
          {!creditNote && item(W.dueDate, doc.due)}
        </>
      )}
      {creditNote && doc.creditRef && <p className="pa-iv-small">{W.creditRef(doc.creditRef)}</p>}
    </div>
  )
  const seller = (
    <div className="pa-iv-col">
      <p className="pa-iv-label">{W.from}</p>
      <p className="pa-iv-strong">{co.name}</p>
      {sellerLines.map((l) => (
        <p key={l}>{l}</p>
      ))}
      {co.email && <p className="pa-iv-clamp">{co.email}</p>}
      {doc.ourRef && (
        <p className="pa-iv-ref">
          <span className="pa-iv-muted">{W.ourRef}</span> {doc.ourRef}
        </p>
      )}
    </div>
  )
  const buyer = (
    <>
      <p className="pa-iv-label">{W.to}</p>
      <p className="pa-iv-strong">{doc.to.name}</p>
      {doc.to.lines.map((l) => (
        <p key={l}>{l}</p>
      ))}
      {doc.to.org && <p>{W.orgNo} {doc.to.org}</p>}
      {doc.to.vat && <p>{W.vat} {doc.to.vat}</p>}
      {doc.to.custNo && <p className="pa-iv-clamp">{W.custNo} {doc.to.custNo}</p>}
      {doc.yourRef && (
        <p className="pa-iv-ref">
          <span className="pa-iv-muted">{W.yourRef}</span> {doc.yourRef}
        </p>
      )}
      {doc.to.marking && (
        <p className="pa-iv-clamp">
          <span className="pa-iv-muted">{W.marking}</span> {doc.to.marking}
        </p>
      )}
      {doc.to.delivery && doc.to.delivery.length > 0 && (
        <>
          <p className="pa-iv-ref pa-iv-muted">{W.delivery}</p>
          {doc.to.delivery.map((l) => (
            <p key={l}>{l}</p>
          ))}
        </>
      )}
    </>
  )

  return (
    <div className={cx('pa-doc-sheet pa-invsheet', `is-${layout}`)} style={{ fontFamily, ['--acc' as string]: accent }}>
      <div className="pa-iv-band">
        {layout === 'letter' ? (
          <>
            <div className="pa-iv-top">
              {logoSlot}
              <div className="pa-iv-custtop">{buyer}</div>
            </div>
            <div className="pa-iv-titlerow">
              {titleBlock}
              {stampMark}
            </div>
            {headerLine}
            <div className="pa-iv-meta">
              {facts}
              {seller}
            </div>
          </>
        ) : layout === 'centered' ? (
          <>
            {logoSlot}
            <div className="pa-iv-titlerow">{titleBlock}</div>
            {headerLine}
            <div className="pa-iv-meta">
              {facts}
              {seller}
              <div className="pa-iv-col">{buyer}</div>
            </div>
            {stampMark}
          </>
        ) : (
          <>
            <div className="pa-iv-top">
              {logoSlot}
              {titleBlock}
            </div>
            {headerLine}
            <div className="pa-iv-meta">
              {facts}
              {seller}
              <div className="pa-iv-col">{buyer}</div>
            </div>
            {stampMark}
          </>
        )}
      </div>
      <table className="pa-iv-table">
        <colgroup>
          {cols.map((c, i) => (
            <col key={i} style={{ width: `${(c / share) * 100}%` }} />
          ))}
        </colgroup>
        <thead>
          <tr>
            {artNo && <th className="is-text">{W.cols[0]}</th>}
            <th className="is-text">{W.cols[1]}</th>
            <th>{W.cols[2]}</th>
            <th>{W.cols[3]}</th>
            {showVatCol && <th>{W.cols[4]}</th>}
            <th>{W.cols[5]}</th>
          </tr>
        </thead>
        <tbody>
          {doc.lines.map((l, i) => (
            <tr key={i}>
              {artNo && <td className="is-text">{l.art ?? ''}</td>}
              <td className="is-text">{l.text}</td>
              <td>
                {lang === 'en' ? String(l.qty) : String(l.qty).replace('.', ',')} {unitOf(l.unit, lang, l.qty)}
              </td>
              <td>{num(l.price)}</td>
              {showVatCol && <td>{l.vat}%</td>}
              <td>{num(Math.round(l.qty * l.price))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {doc.note && <p className="pa-iv-note">{doc.note}</p>}
      <div className="pa-iv-totals">
        <div className="pa-iv-sum">
          <p className="pa-iv-trow">
            <span>{W.subtotal}</span>
            <span>{num(doc.net)}</span>
          </p>
          {showVatCol
            ? rates.map((r) => (
                <Fragment key={r}>
                  <p className="pa-iv-trow">
                    <span>{W.net(r)}</span>
                    <span>{num(baseAt(r))}</span>
                  </p>
                  {vatAt(r) !== 0 && (
                    <p className="pa-iv-trow">
                      <span>{W.vatRow(r)}</span>
                      <span>{num(vatAt(r))}</span>
                    </p>
                  )}
                </Fragment>
              ))
            : !(!registered && doc.vat === 0) && (
                <p className="pa-iv-trow">
                  <span>{W.vatRow(rates[0] ?? 25)}</span>
                  <span>{num(doc.vat)}</span>
                </p>
              )}
          <p className="pa-iv-grand">
            <span>{quote ? W.total : creditNote ? W.toCredit : W.toPay}</span>
            <span>
              {num(doc.total)} {W.currency}
            </span>
          </p>
        </div>
        {notices.length > 0 && (
          <div className="pa-iv-notice">
            {notices.map((n) => (
              <p key={n}>{n}</p>
            ))}
          </div>
        )}
        {finePrint.length > 0 && (
          <div className="pa-iv-fine">
            {finePrint.map((t) => (
              <p key={t}>{t}</p>
            ))}
          </div>
        )}
      </div>
      {area && (
        <>
          <div className="pa-iv-fill" />
          <div className="pa-iv-pay">
            <div className="pa-iv-payleft">
              <p className="pa-iv-kicker">{area.kicker}</p>
              <p className="pa-iv-label">{area.label}</p>
              <p className="pa-iv-amount">{num(area.amount)}</p>
              <p className="pa-iv-quiet">{W.currency}</p>
              {area.detail && (
                <div className="pa-iv-detail">
                  <p className="pa-iv-label">{area.detail.label}</p>
                  <p className="pa-iv-dvalue">{area.detail.value}</p>
                </div>
              )}
            </div>
            <div className="pa-iv-paymid">
              {area.status ? (
                <>
                  <p className="pa-iv-shead">{area.status.head}</p>
                  {area.status.text && <p className="pa-iv-stext">{area.status.text}</p>}
                </>
              ) : (
                area.rows.map((r) => (
                  <p key={r.label} className={cx('pa-iv-prow', r.strong && 'is-strong')}>
                    <span>{r.label}</span>
                    {r.href ? (
                      <a href={r.href} target="_blank" rel="noreferrer">
                        {r.value}
                      </a>
                    ) : (
                      <span>{r.value}</span>
                    )}
                  </p>
                ))
              )}
            </div>
            <div className="pa-iv-slot">
              {area.paid && (
                <div className="pa-iv-paid">
                  <p className="pa-iv-paidtitle">{W.paid}</p>
                  {area.paid.date && <p className="pa-iv-paiddate">{area.paid.date}</p>}
                  <p className="pa-iv-paidamt">
                    {num(area.paid.amount)} {W.currency}
                  </p>
                </div>
              )}
            </div>
          </div>
        </>
      )}
      <div className="pa-iv-foot">
        {footerText && <p className="pa-iv-footnote">{footerText}</p>}
        <div className="pa-iv-footrow">
          <p>{statutory}</p>
          <p className="pa-iv-page">{W.page}</p>
        </div>
      </div>
      {doc.draft && doc.status !== 'cancelled' && (
        <div className="pa-iv-water" role="img" aria-label={lang === 'en' ? 'Draft, not a valid invoice' : 'Utkast, inte en giltig faktura'}>
          <span>{W.draft}</span>
        </div>
      )}
    </div>
  )
}

/**
 * A document on an address of its own, as the app opens a PDF in a tab: the A4 sheet alone on a grey
 * ground, the tab named after it. Reloading the tab draws it again (the demo's books are in the
 * browser), and the print dialog saves it as PDF.
 */
export function DocView({ title, print, children }: { title: string; print?: boolean; children: ReactNode }) {
  useLayoutEffect(() => {
    const was = document.title
    document.title = title
    return () => {
      document.title = was
    }
  }, [title])
  useEffect(() => {
    // Ladda ner PDF asks for the print dialog once; a reload of the tab only shows the sheet.
    if (!print) return
    const u = new URL(window.location.href)
    if (u.searchParams.get('utskrift') !== '1') return
    u.searchParams.delete('utskrift')
    history.replaceState(history.state, '', u.pathname + u.search + u.hash)
    const t = window.setTimeout(() => window.print(), 300)
    return () => window.clearTimeout(t)
  }, [print])
  return (
    <main className="pa-docview" aria-label={title}>
      <div className="pa-doc-page">{children}</div>
    </main>
  )
}

/** /app/invoices/:id/pdf: the invoice's PDF view (a proforma's under its PF- number). */
export function InvoicePdfPage() {
  const { id } = useParams<{ id: string }>()
  const { books: b } = useStore()
  const inv = b.invoices.find((i) => i.id === id)
  const pf = inv ? undefined : b.proformas.find((x) => x.id === id)
  // An offert prints under its OF- number, as the app's quote PDF.
  const qt = inv || pf ? undefined : b.quotes.find((x) => x.id === id)
  if (qt) {
    const qdoc = quoteDoc(b, qt)
    return (
      <DocView title={`${qdoc.kind} ${qdoc.no}`} print>
        <InvoiceSheet b={b} doc={qdoc} />
      </DocView>
    )
  }
  if (!inv && !pf)
    return (
      <DocView title="Fakturan hittades inte">
        <div className="pa-doc-sheet pa-docgone">
          <p>Fakturan hittades inte. Den kan ha tagits bort, eller så hör den till ett annat företag.</p>
        </div>
      </DocView>
    )
  const asInvoice: Invoice = inv ?? { id: pf!.id, no: null, state: 'sent', cust: pf!.cust, date: pf!.date, due: pf!.due, lines: pf!.lines, net: pf!.net, vat: pf!.vat, total: pf!.total, by: pf!.by, note: pf!.note }
  const doc = invoiceDoc(b, asInvoice, pf ? pfNo(pf.pf) : undefined)
  return (
    <DocView title={`${doc.kind} ${doc.no || 'Utkast'}`} print>
      <InvoiceSheet b={b} doc={doc} />
    </DocView>
  )
}

// ---------------------------------------------------------------- Lönespecifikation

// Lönespecifikation: the payslip an employee gets, as the app's payslip-template, opened from a pay
// run's row as the app opens its PDF. What the employee's copy carries follows Inställningar › Löner ›
// Lönespecifikation till anställda (Visa arbetsgivarkostnad, Visa beräkningsunderlag); a run whose
// payslips have gone out keeps the sections it was sent with, as the app's issued sections.
type Row = SalaryRun['rows'][number]
const RATE = 0.3142

/** Which sections the employee's copy prints: sent runs keep theirs, the rest follow the settings. */
export function payslipSections(b: Books, runId: string): { cost: boolean; calc: boolean } {
  const kept = b.ov.runs[`payslip-sections:${runId}`]
  if (typeof kept === 'string') return { cost: kept.includes('cost'), calc: kept.includes('calc') }
  const run = b.runs.find((r) => r.id === runId)
  // Runs paid before the demo began were sent with the app's defaults: both sections.
  if (run?.state === 'paid') return { cost: true, calc: true }
  const cost = b.settings['sal-show-cost'] !== false
  return { cost, calc: cost && b.settings['sal-show-calc'] !== false }
}

const pct = (r: number) => `${String(Math.round(r * 10000) / 100).replace('.', ',')} %`

function PayslipSheet({ b, run, row }: { b: Books; run: SalaryRun; row: Row }) {
  const e = b.employees.find((x) => x.id === row.emp)
  const staff = STAFF[row.emp]
  const [y, m] = run.id.replace('run-', '').split('-').map(Number)
  const period = `${MONTHS[m - 1]} ${y}`
  const sections = payslipSections(b, run.id)
  const fees = Math.round(row.gross * RATE)
  const table = `Tabell ${e?.table ?? 33}, kolumn 1`
  // Ackumulerat: this year's runs up to this one.
  const ytd = b.runs
    .filter((r) => r.id.startsWith(`run-${y}-`) && r.id <= run.id)
    .flatMap((r) => r.rows.filter((x) => x.emp === row.emp))
    .reduce((t, x) => ({ gross: t.gross + x.gross, tax: t.tax + x.tax, net: t.net + x.net }), { gross: 0, tax: 0, net: 0 })
  const deviation = b.settings['sal-deviation'] === 'prev'
  const prevM = m === 1 ? 12 : m - 1
  const prevY = m === 1 ? y - 1 : y
  const pad = (n: number) => String(n).padStart(2, '0')
  const lastOf = new Date(Date.UTC(prevY, prevM, 0)).getUTCDate()
  const logo = b.settings['pdf-logo'] !== false && typeof b.settings['logo-img'] === 'string' && b.settings['logo-img'] ? String(b.settings['logo-img']) : ''
  const steps: [string, string, number][] = [
    ['Grundlön', 'månadslön × (sysselsättningsgrad / 100)', row.gross],
    ['Bruttolön', 'grundlön + tillägg + frånvaro − bruttoavdrag', row.gross],
    ['Skattegrundande inkomst', 'bruttolön + förmåner', row.gross],
    [`Skatteavdrag (tabell ${e?.table ?? 33}, kolumn 1)`, `skattetabell ${e?.table ?? 33}, kolumn 1, inkomst ${kr(row.gross)}`, row.tax],
    ['Nettolön', 'bruttolön − skatt − nettoavdrag', row.net],
    ['Arbetsgivaravgifter', `avgiftsunderlag × ${pct(RATE)}`, fees],
    ['Total arbetsgivarkostnad', 'bruttolön + avgifter', row.gross + fees],
  ]
  return (
    <div className="pa-doc-sheet pa-slip">
      <div className="pa-slip-head">
        <div>
          <p className="pa-slip-title">Lönespecifikation</p>
          <p className="pa-slip-sub">{period}</p>
        </div>
        <div className="pa-slip-co">
          {logo && <img src={logo} alt="" />}
          <p className="pa-slip-coname">{b.co.name}</p>
          {b.co.org && <p>Org.nr {b.co.org}</p>}
          {b.co.address && <p>{b.co.address}</p>}
        </div>
      </div>
      <div className="pa-slip-info">
        <dl>
          <dt>Anställd</dt>
          <dd>{e?.name}</dd>
          <dt>Personnummer</dt>
          <dd>{staff?.pnr ?? `${e?.born ?? ''}0101-****`}</dd>
        </dl>
        <dl>
          <dt>Period</dt>
          <dd>{period}</dd>
          {deviation && (
            <>
              <dt>Avvikelseperiod</dt>
              <dd>
                {prevY}-{pad(prevM)}-01 - {prevY}-{pad(prevM)}-{lastOf}
              </dd>
            </>
          )}
          <dt>Utbetalningsdag</dt>
          <dd>{run.payday}</dd>
        </dl>
        <dl>
          <dt>Skattetabell</dt>
          <dd>{table}</dd>
          {staff && (
            <>
              <dt>Bankkonto</dt>
              <dd>{staff.clearing}-**** {staff.acct.slice(-2)}</dd>
            </>
          )}
        </dl>
      </div>
      <section>
        <p className="pa-slip-h">Lönespecifikation</p>
        <table className="pa-slip-lines">
          <thead>
            <tr>
              <th>Beskrivning</th>
              <th>Antal</th>
              <th>á-pris</th>
              <th>Belopp</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Månadslön</td>
              <td>1</td>
              <td>{num(row.gross)}</td>
              <td>{num(row.gross)}</td>
            </tr>
          </tbody>
        </table>
      </section>
      <section className="pa-slip-sum">
        <p>
          <span>Bruttolön</span>
          <b>{num(row.gross)}</b>
        </p>
        <p>
          <span>Preliminär skatt ({table})</span>
          <b>-{num(row.tax)}</b>
        </p>
        <p className="is-total">
          <span>Nettolön (utbetalas)</span>
          <b>{num(row.net)}</b>
        </p>
      </section>
      {sections.cost && (
        <section className="pa-slip-sum">
          <p className="pa-slip-h">Arbetsgivarkostnad</p>
          <p>
            <span>Arbetsgivaravgifter ({pct(RATE)})</span>
            <b>{num(fees)}</b>
          </p>
          <p className="is-total">
            <span>Total arbetsgivarkostnad</span>
            <b>{num(row.gross + fees)}</b>
          </p>
        </section>
      )}
      <section className="pa-slip-ytd">
        <p className="pa-slip-h">Ackumulerat {y}</p>
        <p>
          <span>Brutto</span>
          <span>{num(ytd.gross)}</span>
        </p>
        <p>
          <span>Skatt</span>
          <span>{num(ytd.tax)}</span>
        </p>
        <p>
          <span>Netto</span>
          <span>{num(ytd.net)}</span>
        </p>
      </section>
      {sections.calc && (
        <section className="pa-slip-calc">
          <p className="pa-slip-calch">Beräkningsunderlag</p>
          {steps.map(([label, formula, out]) => (
            <p key={label}>
              <span>{label}</span>
              <span className="pa-slip-formula">{formula}</span>
              <span>{num(out)}</span>
            </p>
          ))}
        </section>
      )}
      <footer>
        {b.co.name}
        {b.co.org ? ` · Org.nr ${b.co.org}` : ''} · Lönespecifikation {period} · Genererad av bokföring.ai
      </footer>
    </div>
  )
}

/** /app/salary/:id/lonespec/:emp: one employee's payslip on its own address. */
export function PayslipPage() {
  const { id, emp } = useParams<{ id: string; emp: string }>()
  const { books: b } = useStore()
  const run = b.runs.find((r) => r.id === id)
  const row = run?.rows.find((x) => x.emp === emp)
  const name = b.employees.find((x) => x.id === emp)?.name ?? ''
  if (!run || !row)
    return (
      <DocView title="Lönespecifikationen hittades inte">
        <div className="pa-doc-sheet pa-docgone">
          <p>Lönespecifikationen hittades inte. Lönekörningen eller den anställda finns inte i det här företaget.</p>
        </div>
      </DocView>
    )
  return (
    <DocView title={`Lönespecifikation ${run.month}, ${name}`}>
      <PayslipSheet b={b} run={run} row={row} />
    </DocView>
  )
}
