/**
 * Who, when and how much, read from a receipt's or an invoice's own text,
 * with no AI: a PDF with a text layer says it in words, so it needs no model
 * to be read. Used where nothing else reads an upload (no AI on this
 * installation, or a company without it): the seller, the day and the total
 * then fill the fields, and the payment it belongs to can be suggested by its
 * amount. Conservative on purpose: a value it is not sure of is left out
 * (null), never guessed, since the person checks the fields and a wrong total
 * would point at the wrong bank row.
 *
 * Pure: text in, facts out.
 */

export interface ReceiptTextFacts {
  /** What the text says it is: an invoice to pay, or a receipt for a purchase made. Null when it says neither. */
  kind: 'supplier_invoice' | 'receipt' | null
  supplierName: string | null
  /** The seller's organisationsnummer as written (556677-8899). */
  orgNumber: string | null
  /** yyyy-mm-dd */
  date: string | null
  /** What is paid, in `currency`. */
  total: number | null
  currency: string
}

// The words a total stands after, best first: what is to be paid beats a sum.
const TOTAL_LABELS: readonly RegExp[] = [
  /\b(?:att betala|summa att betala|totalt att betala|belopp att betala|amount due|total due)\b/i,
  /\b(?:totalbelopp|totalsumma|total sek|totalt sek|totalt|total)\b/i,
  /\b(?:summa|belopp)\b/i,
]

// Lines that state a share of the total, never the total itself.
const NOT_A_TOTAL = /\b(?:moms|vat|netto|exkl|exklusive|varav|delsumma|subtotal|rabatt|avrundning|öresavrundning|växel|kontant|betalt med)\b/i

// The first lines of a document that name the document, not the seller.
const HEADER_WORDS = /^(?:kvitto|faktura|invoice|receipt|kassakvitto|orderbekräftelse|sida|page|datum|date|tack)\b/i

const DATE_LABEL = /\b(?:fakturadatum|köpdatum|datum|date|invoice date)\b/i

// An invoice names itself and what is to be paid by when; a receipt names itself or the card it was paid with.
const INVOICE_WORDS = /\b(?:faktura|fakturanummer|förfallodatum|förfaller|invoice|due date|ocr)\b/i
const RECEIPT_WORDS = /\b(?:kvitto|kassakvitto|receipt|kortbetalning|mastercard|amex|maestro)\b|\bkort\s*:/i

/** An amount as a Swedish document writes it: "1 526,00", "1526.00", "89,00", "1.526,00". */
const AMOUNT = /(?<![\d,.])-?\d{1,3}(?:[  .]\d{3})*[,.]\d{2}(?![\d])|(?<![\d,.])-?\d+[,.]\d{2}(?![\d])/g

function parseAmount(raw: string): number | null {
  let s = raw.replace(/[  ]/g, '')
  const lastComma = s.lastIndexOf(',')
  const lastDot = s.lastIndexOf('.')
  // The last separator with two digits after it is the decimal mark; any other is a thousands mark.
  const decimalAt = Math.max(lastComma, lastDot)
  if (decimalAt < 0) return null
  s = s.slice(0, decimalAt).replace(/[.,]/g, '') + '.' + s.slice(decimalAt + 1)
  const value = Number(s)
  return Number.isFinite(value) ? value : null
}

function amountsIn(line: string): number[] {
  return [...line.matchAll(AMOUNT)].map((m) => parseAmount(m[0])).filter((n): n is number => n !== null && n > 0)
}

function currencyOf(text: string): string {
  if (/\bEUR\b|€/.test(text)) return 'EUR'
  if (/\bUSD\b|US\$/.test(text)) return 'USD'
  if (/\bNOK\b/.test(text)) return 'NOK'
  if (/\bDKK\b/.test(text)) return 'DKK'
  return 'SEK'
}

function isRealDay(year: number, month: number, day: number): boolean {
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day && year >= 2000 && year <= 2100
}

function dateIn(line: string): string | null {
  const iso = /\b(20\d{2})-(\d{2})-(\d{2})\b/.exec(line)
  if (iso && isRealDay(Number(iso[1]), Number(iso[2]), Number(iso[3]))) return `${iso[1]}-${iso[2]}-${iso[3]}`
  const dmy = /\b(\d{1,2})[./](\d{1,2})[./](20\d{2})\b/.exec(line)
  if (dmy && isRealDay(Number(dmy[3]), Number(dmy[2]), Number(dmy[1]))) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`
  }
  return null
}

const ORG_NUMBER = /\b(\d{6})-?(\d{4})\b/

// A company's form at the end of its name ("Espresso House Sweden AB", "Serverhall Europa GmbH").
const COMPANY_FORM_END = /(?:^|\s)(?:AB|HB|KB|Aktiebolag|GmbH|Ltd|Limited|Inc|LLC|Oy|AS|ASA|ApS|A\/S|BV|B\.V\.|SA|SAS|SRL|AG|plc)\.?$/i

// An address line: a Swedish postcode, a street or a box.
const ADDRESS = /\b\d{3}\s?\d{2}\b|(?:gatan|vägen|väg|torg|torget|gränd|allé|backe|plan|box)\b/i

function looksLikeName(line: string): boolean {
  if (HEADER_WORDS.test(line) || ADDRESS.test(line)) return false
  const letters = line.replace(/[^\p{L}]/gu, '')
  if (letters.length < 3) return false
  // Mostly figures (a phone line, a reference) is not a name.
  return letters.length >= line.replace(/\s/g, '').length / 2
}

/** The seller among some lines: one that ends in a company form first, else the first that reads as a name. */
function sellerAmong(lines: readonly string[]): string | null {
  const names = lines.filter(looksLikeName)
  return names.find((line) => COMPANY_FORM_END.test(line)) ?? names[0] ?? null
}

export function receiptTextFacts(text: string): ReceiptTextFacts {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter((line) => line !== '')

  // The total: on the best-labelled line that is not a share of it, else on the line under that label.
  let total: number | null = null
  for (const label of TOTAL_LABELS) {
    for (let i = 0; i < lines.length && total === null; i++) {
      const line = lines[i]
      if (!label.test(line) || NOT_A_TOTAL.test(line)) continue
      const here = amountsIn(line)
      const next = i + 1 < lines.length && !NOT_A_TOTAL.test(lines[i + 1]) ? amountsIn(lines[i + 1]) : []
      const found = here.length > 0 ? here[here.length - 1] : next.length === 1 ? next[0] : null
      if (found !== null) total = found
    }
    if (total !== null) break
  }

  // The day: on a line that names it first, else the first real day in the text.
  let date: string | null = null
  for (const line of lines) if (date === null && DATE_LABEL.test(line)) date = dateIn(line)
  for (const line of lines) if (date === null) date = dateIn(line)

  // The seller's number, where the text names it as one.
  let orgNumber: string | null = null
  let orgLine = -1
  for (let i = 0; i < lines.length && orgNumber === null; i++) {
    if (!/\borg(?:\.|anisations)?\s*-?\s*n(?:r|ummer)\b/i.test(lines[i])) continue
    const m = ORG_NUMBER.exec(lines[i]) ?? (i + 1 < lines.length ? ORG_NUMBER.exec(lines[i + 1]) : null)
    if (m) {
      orgNumber = `${m[1]}-${m[2]}`
      orgLine = i
    }
  }

  // The seller: a name over its org number (the nearest above it first), else among the first lines.
  const overOrg = orgLine > 0 ? lines.slice(Math.max(0, orgLine - 4), orgLine).reverse() : []
  const supplierName = sellerAmong(overOrg) ?? sellerAmong(lines.slice(0, 6))

  const kind = INVOICE_WORDS.test(text) ? 'supplier_invoice' : RECEIPT_WORDS.test(text) ? 'receipt' : null
  return { kind, supplierName, orgNumber, date, total, currency: currencyOf(text) }
}
