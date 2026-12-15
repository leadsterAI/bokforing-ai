// Small helpers for invoice documents, kept in the demo's first file: the invoice accounts and the
// account a SEK invoice is paid to, the OCR number, the fonts a sheet may use, and opening a
// document's own tab. The sheets themselves are in views/docs.tsx, fetched when one is opened.
import { COMPANY, type Customer, type Invoice, type Line } from '../model'
import type { Books } from '../store'
import { kr, num } from '../format'

export type Account = { id: string; name: string; ledger: string; currency: string; bank: string; clearing: string; number: string; bankgiro: string; plusgiro: string; swish: string; iban: string; bic: string; hidden?: boolean }

export function parseSetting<T>(v: unknown, fallback: T): T {
  try {
    return typeof v === 'string' && v ? (JSON.parse(v) as T) : fallback
  } catch {
    return fallback
  }
}

/** The invoice accounts: the company's own 1930 account first (with the demo's bankgiro), then any added. */
export function invoiceAccounts(b: Books): Account[] {
  const base: Account = { id: '1930', name: 'Företagskonto', ledger: '1930', currency: 'SEK', bank: b.demo ? COMPANY.bank : '', clearing: '', number: b.demo ? COMPANY.account : '', bankgiro: b.demo ? COMPANY.bankgiro : '', plusgiro: '', swish: '', iban: '', bic: '' }
  return parseSetting<Account[] | null>(b.settings['inv-accounts'], null) ?? [base]
}

/** The account a SEK invoice is paid to: Inställningar › Fakturor's default, else the first. */
export function invoiceAccount(b: Books): Account | undefined {
  const accounts = invoiceAccounts(b)
  const id = parseSetting<Record<string, string>>(b.settings['inv-default'], { SEK: '1930' }).SEK ?? '1930'
  return accounts.find((a) => a.id === id) ?? accounts[0]
}

export const FONTS: [string, string][] = [
  ['Helvetica', 'Helvetica, Arial, sans-serif'],
  ['Times', '"Times New Roman", Times, serif'],
  ['Courier', '"Courier New", Courier, monospace'],
  ['Source Sans 3', '"Source Sans 3", "Source Sans Pro", Helvetica, Arial, sans-serif'],
  ['Source Serif 4', '"Source Serif 4", "Source Serif Pro", Georgia, serif'],
]

/**
 * The OCR number for an invoice number, as Bankgirot checks it: the number's digits, a length digit
 * when OCR med längdsiffra is on (the whole number's length, check digit included, mod 10), and a
 * Luhn check digit last.
 */
export function ocrOf(ref: string, withLength: boolean): string {
  let d = ref.replace(/\D/g, '')
  if (!d) return ''
  if (withLength) d += String((d.length + 2) % 10)
  let sum = 0
  for (let i = 0; i < d.length; i++) {
    let n = Number(d[d.length - 1 - i])
    if (i % 2 === 0) n = n * 2 > 9 ? n * 2 - 9 : n * 2
    sum += n
  }
  return d + String((10 - (sum % 10)) % 10)
}

/** Opens a demo address in a tab of its own (the page base, /app and the path). */
export function openDocTab(appPath: string) {
  const base = ((import.meta.env.VITE_PAGE_BASE as string | undefined) ?? '/').replace(/\/$/, '')
  window.open(`${base}/app${appPath}`, '_blank')
}

/** Visa lönespecifikationen som den anställda får den: in a tab of its own, as the app's PDF. */
export function openPayslip(runId: string, emp: string) {
  openDocTab(`/salary/${runId}/lonespec/${emp}`)
}

/** The invoice mail's standard texts (Inställningar › Utskick › E-posttexter); a saved text replaces its own. */
export const MAIL_TEXTS = {
  sv: { subject: 'Faktura {fakturanummer} från {företag}', hello: 'Hej {förnamn},', body: 'Tack för ditt förtroende! Bifogat hittar du din faktura.', bye: 'Med vänliga hälsningar,' },
  en: { subject: 'Invoice {fakturanummer} from {företag}', hello: 'Hi {förnamn},', body: 'Thank you for your business. Attached you will find your invoice.', bye: 'Kind regards,' },
}

/** The name a customer is greeted by, as the app's customerGreetingName: the contact person's first
 *  name (Er referens here), else the company's whole name. */
export function greetingName(c: Pick<Customer, 'name' | 'ref'> | undefined): string {
  const first = (c?.ref ?? '').trim().split(/\s+/)[0]?.replace(/[,;:]+$/, '') ?? ''
  return first || (c?.name ?? '').trim()
}

/**
 * The subject and message the invoice mail goes out with, as the send dialog shows them: the saved
 * texts or the standard ones, the placeholders filled in once (a customer named "{belopp}" stays as
 * it is) and unknown ones left as text, as the app's applyPlaceholders.
 */
export function invoiceMail(b: Books, inv: Pick<Invoice, 'cust' | 'due' | 'total'>, number: string): { subject: string; message: string } {
  const c = b.customers.find((x) => x.id === inv.cust)
  // The customer's Fakturaspråk picks the texts: Inställningar › Utskick › E-posttexter keeps both.
  const lang = mailLang(c)
  const text = (k: keyof typeof MAIL_TEXTS.sv) => {
    const v = b.settings[`mail-${lang}-${k}`]
    return typeof v === 'string' && v.trim() ? v.trim() : MAIL_TEXTS[lang][k]
  }
  const values: Record<string, string> = {
    fakturanummer: number,
    kundnamn: c?.name ?? '',
    förnamn: greetingName(c),
    företag: b.name,
    förfallodatum: inv.due,
    belopp: mailAmount(inv.total, lang),
  }
  const fill = (t: string) => t.replace(/\{([^{}]+)\}/g, (m, k: string) => values[k] ?? m)
  return { subject: fill(text('subject')).replace(/\s*\n\s*/g, ' '), message: fill(text('body')) }
}

/** The language a customer's documents and mails go out in (Fakturaspråk). */
export const mailLang = (c?: Pick<Customer, 'lang'>): 'sv' | 'en' => (c?.lang === 'en' ? 'en' : 'sv')
/** An amount in a mail: kronor in Swedish, the ISO code for an English reader (as the app's mail). */
export const mailAmount = (n: number, lang: 'sv' | 'en') => (lang === 'en' ? `${num(n)} SEK` : kr(n))

/** The invoice mail's words, as the app's lib/email/invoice-templates LABELS. */
export const MAIL_WORDS = {
  sv: {
    doc: { Faktura: 'Faktura', Kreditfaktura: 'Kreditfaktura', Proformafaktura: 'Proformafaktura', Offert: 'Offert' },
    from: (doc: string, sender: string) => `${doc} från ${sender}`,
    number: (doc: string) => `${doc}nummer:`,
    date: (doc: string) => `${doc}datum:`,
    summary: (doc: string) => `${doc.toLowerCase()}sammanfattning:`,
    dueDate: 'Förfallodatum:',
    validUntil: 'Giltig till:',
    toPay: 'Att betala:',
    toCredit: 'Att kreditera:',
    total: 'Summa:',
    bodyInvoice: 'Tack för ditt förtroende! Bifogat hittar du din faktura.',
    bodyCreditNote: 'Bifogat hittar du en kreditfaktura som korrigerar en tidigare faktura.',
    bodyQuote: (valid: string) => `Tack för ditt intresse! Bifogat hittar du vår offert. Offerten är giltig till ${valid}.`,
    payOnline: 'Betala online',
    paymentHeading: 'Betalningsinformation',
    questions: 'Har du frågor om fakturan? Svara direkt på detta mejl så hjälper vi dig.',
    questionsQuote: 'Har du frågor om offerten? Svara direkt på detta mejl så hjälper vi dig.',
    orgNo: 'Org.nr:',
    seat: 'Säte:',
    vat: 'VAT:',
  },
  en: {
    doc: { Faktura: 'Invoice', Kreditfaktura: 'Credit note', Proformafaktura: 'Proforma invoice', Offert: 'Quote' },
    from: (doc: string, sender: string) => `${doc} from ${sender}`,
    number: (doc: string) => `${doc} number:`,
    date: (doc: string) => `${doc} date:`,
    summary: (doc: string) => `${doc} summary:`,
    dueDate: 'Due date:',
    validUntil: 'Valid until:',
    toPay: 'Total due:',
    toCredit: 'To credit:',
    total: 'Total:',
    bodyInvoice: 'Thank you for your business. Attached you will find your invoice.',
    bodyCreditNote: 'Attached you will find a credit note that corrects an earlier invoice.',
    bodyQuote: (valid: string) => `Thank you for your interest. Attached you will find our quote. The quote is valid until ${valid}.`,
    payOnline: 'Pay online',
    paymentHeading: 'Payment information',
    questions: 'Questions about the invoice? Reply directly to this email and we will help you.',
    questionsQuote: 'Questions about the quote? Reply directly to this email and we will help you.',
    orgNo: 'Reg. no.:',
    seat: 'Registered office:',
    vat: 'VAT:',
  },
} as const

/** The mail's payment rows: the bankgiro and the reference the customer copies, the OCR only on a
 *  Swedish invoice (as the PDF's), else the invoice number. */
export function mailPayRows(b: Books, c: Pick<Customer, 'lang'> | undefined, no: string): [string, string][] {
  const acc = invoiceAccount(b)
  const en = mailLang(c) === 'en'
  const ocr = !en && !!acc?.bankgiro && b.settings['pdf-ocr'] !== false ? ocrOf(no, b.settings['pdf-ocr-len'] === true) : ''
  const rows: [string, string][] = []
  if (acc?.bankgiro) rows.push(['Bankgiro', acc.bankgiro])
  if (ocr) rows.push(['OCR', ocr])
  else if (no) rows.push([en ? 'Reference' : 'Meddelande', no])
  return rows
}

/** Fast kopia (CC) and Fast dold kopia (BCC) from Inställningar › Utskick: one address per line, or
 *  separated by a comma or a semicolon. */
export function fixedCopies(b: Books, cust?: Pick<Customer, 'email' | 'cc' | 'bcc'>): { cc: string[]; bcc: string[] } {
  const list = (v: unknown) => String(v ?? '').split(/[\s,;]+/).map((x) => x.trim()).filter(Boolean)
  // With the customer: its own Extra mottagare after the company's, each address once and never the
  // customer's own (the app's resolveInvoiceEmailRecipients).
  const seen = new Set([(cust?.email ?? '').toLowerCase()])
  const once = (xs: string[]) => xs.filter((x) => !seen.has(x.toLowerCase()) && !!seen.add(x.toLowerCase()))
  const cc = once([...list(b.settings['send-cc']), ...(cust?.cc ?? [])])
  return { cc, bcc: once([...list(b.settings['send-bcc']), ...(cust?.bcc ?? [])]) }
}

/** How a sale is booked: as it is sent (faktureringsmetoden), in a step of its own (Inställningar ›
 *  Bokföring › Bokföring av fakturor: Registrera först, bokför i ett separat steg), or when its
 *  payment comes (kontantmetoden). */
export type BookingMode = 'send' | 'defer' | 'cash'
export const bookingMode = (b: Pick<Books, 'settings'>): BookingMode =>
  (b.settings['bk-method'] ?? 'Faktureringsmetoden') === 'Kontantmetoden' ? 'cash' : b.settings['bk-defer'] === 'true' ? 'defer' : 'send'
/** Whether a sale is booked as it is sent. */
export const booksOnSend = (b: Pick<Books, 'settings'>) => bookingMode(b) === 'send'

/** The verifikat a faktura books when it is sent: the receivable against the sale and its moms (a
 *  räntefaktura's interest on 8313, without moms). */
export function saleLines(inv: Pick<Invoice, 'net' | 'vat' | 'total' | 'lateInterest'>): Line[] {
  return [
    { a: '1510', d: inv.total, c: 0 },
    { a: inv.lateInterest ? '8313' : '3001', d: 0, c: inv.net },
    ...(inv.vat ? [{ a: '2611', d: 0, c: inv.vat }] : []),
  ]
}

