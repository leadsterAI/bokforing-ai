import { formatCounterpartyKey, shownCounterpartyName, withoutMethodWords } from '@/lib/bookkeeping/counterparty-template-format'

/**
 * A bank's text as a name a person reads: no payment words ("Kortköp
 * 221220", "BG-BET.VIA INTERNET"), no bankgiro or card number before the
 * name, no reference or shop number after it ("CLAS OHLSON 112 GÖTEBORG"
 * reads "Clas Ohlson"). A text in capitals is cased; one the bank wrote in
 * mixed case keeps its own letters ("Serverhall Europa GmbH"). The bank's own
 * text still shows wherever the bank row itself is shown.
 */
export function readableBankName(raw: string): string {
  const original = raw.trim().replace(/\s+/g, ' ')
  if (original === '') return original
  // bokföring.ai: "Namn - Rubrik", as Nordea's file writes a row (bank-file/formats/nordea-business.ts),
  // read "SJ AB - Kortköp SJ AB" and "Skatteverket -". The part that names someone is the name: the one
  // before the dash when the heading after it names no one else ("Kortköp SJ AB", "BG KUNDBETALNING",
  // "Insättning", the tax account's OCR), the one after it when the part before names no one ("Kortköp -
  // 241212 ICA SUPERMARKET"). Two different names ("Express Checkout - Spotify AB") are read as before.
  const dash = original.indexOf(' - ')
  if (dash > 0) {
    const head = original.slice(0, dash)
    const tail = original.slice(dash + 3)
    const headNames = !namesNoOne(head)
    const tailNames = !namesNoOne(tail)
    if (!headNames && tailNames) return readableBankName(tail)
    if (headNames && (!tailNames || firstWord(readableBankName(head)) === firstWord(readableBankName(tail)))) return readableBankName(head)
  }
  const lower = original
    .toLowerCase()
    // "BG-BET.VIA INTERNET": the leading giro word and the punctuation the stored names drop.
    .replace(/^(bg|pg)[-\s]+/u, '')
    // A web address names the seller by its name: "GODADDY.COM" is Godaddy, "APPLE.COM/BILL" Apple
    // (with the dots merged below it read "Godaddycom").
    .replace(/(^|\s)www\./gu, '$1')
    .replace(WEB_ADDRESS, '$1')
    .replace(/(\p{L})\.(\p{L})/gu, '$1$2')
    // "Autogiro TELIA SVERIGE AB", "BG KUNDBETALNING RINGVÄG BYGG AB": how it was paid, not who.
    .replace(/^(autogiro|kundbetalning|leverantörsbetalning)\s+(?=\S)/u, '')
  // Payment words, then any number groups before the name (a date, a bankgiro number), then payment words again.
  let rest = withoutMethodWords(lower)
  rest = rest.replace(/^[\d\s\-/.:]+(?=\p{L})/u, '').trim()
  rest = withoutMethodWords(rest)
  rest = withoutReferenceNumbers(cardSeller(rest))
  const named = shownCounterpartyName(rest)
  if (!/\p{L}/u.test(named)) return original
  // Mixed case as the bank wrote it: keep its letters for the part that names.
  const at = original.toLowerCase().indexOf(named)
  if (at >= 0) {
    const segment = original.slice(at, at + named.length)
    const shouting = segment === segment.toUpperCase() && /\p{Lu}.*\p{Lu}/u.test(segment)
    if (!shouting && segment !== segment.toLowerCase()) return segment
    return keepShortCapitals(formatCounterpartyKey(named), segment)
  }
  return formatCounterpartyKey(named)
}

/**
 * A bank text that names no one: only payment words, giro words and numbers
 * ("Kortköp", "BG KUNDBETALNING", "Insättning", "165599911384").
 */
function namesNoOne(text: string): boolean {
  const words = text
    .toLowerCase()
    .replace(/[\d\-/.:]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(bg|pg)(\s|$)/u, '')
    .trim()
    .replace(/^(autogiro|kundbetalning|leverantörsbetalning)(\s|$)/u, '')
    .trim()
  // withoutMethodWords keeps a text of method words alone whole: a mark after it shows what is left.
  return words === '' || withoutMethodWords(`${words} ·`) === '·'
}

/** A name's first word, as it is compared: "Telia Sverige AB" and "Telia företag" are the same name. */
function firstWord(name: string): string {
  return name.toLowerCase().split(' ')[0] ?? ''
}

// Card payment services that write the shop after the star: "PAYPAL *SPOTIFY" is Spotify.
const SERVICE_BEFORE_STAR: ReadonlySet<string> = new Set(['paypal', 'sq', 'sumup', 'iz', 'izettle', 'zettle', 'payson', 'klarna'])

/**
 * The seller of a card text with a star: "uber *trip" is Uber (what was
 * bought follows the star), "paypal *spotify" is Spotify (a payment service
 * writes the shop after it). A text with no star stays as it is.
 */
function cardSeller(text: string): string {
  const star = text.indexOf('*')
  if (star < 0) return text
  const before = text.slice(0, star).trim()
  const after = text.slice(star + 1).trim()
  const seller = before === '' || SERVICE_BEFORE_STAR.has(before) ? after : before
  return /\p{L}/u.test(seller) ? seller : text
}

// A name with a web ending, and the page after it: "godaddy.com", "apple.com/bill", "zoom.us".
const WEB_ADDRESS =
  /([\p{L}\d][\p{L}\d-]*)\.(?:com|se|nu|io|net|org|us|ai|co|app|dev|de|uk|eu|dk|no|fi|fr|nl|es|it|me|tv|shop)(?:\/\S*)?(?=\s|$)/gu

/**
 * A name without the reference the bank wrote after it, when that is a long
 * number: "skatteverket 16 5599900056" (the tax account's OCR) is
 * Skatteverket, "telia 88123456789" Telia, or a long code of letters and
 * digits: "spotify p1a2b3c4" is Spotify. A short number is part of the name
 * ("kanal 5", "lager 157") and stays.
 */
function withoutReferenceNumbers(text: string): string {
  const code = /\s+(?=(?:[\p{L}]*\d){2})(?=(?:\d*\p{L}){2})[\p{L}\d]{8,}$/u.exec(text)
  if (code && /\p{L}/u.test(text.slice(0, code.index))) return withoutReferenceNumbers(text.slice(0, code.index).trim())
  const tail = /(?:\s+[\d][\d\-/.]*)+$/u.exec(text)
  if (!tail) return text
  const digits = tail[0].replace(/\D/g, '')
  const rest = text.slice(0, tail.index).trim()
  return digits.length >= 6 && /\p{L}/u.test(rest) ? rest : text
}

// Three-letter names a bank writes in capitals that are written so (ICA, not Ica); other three-letter words are words.
const CAPITAL_NAMES: ReadonlySet<string> = new Set(['ICA', 'SAS', 'SEB', 'OBS', 'SVT', 'SKF', 'ABB', 'AMF', 'SPP', 'KPA', 'MAX', 'TV4', 'DHL', 'UPS', 'GLS', 'LKAB'])

/**
 * A name read out of a bank text in capitals, cased as a person reads it, but
 * with the short capital names kept as they are written: "SJ AB", not "Sj
 * AB"; "ICA", "OKQ8", "H&M". A two-letter word, one with a digit or an &, and
 * the known three-letter names stay as the bank wrote them.
 */
function keepShortCapitals(cased: string, written: string): string {
  const writtenWords = written.split(' ')
  const casedWords = cased.split(' ')
  if (writtenWords.length !== casedWords.length) return cased
  return casedWords
    .map((word, index) => {
      const asWritten = writtenWords[index]
      // A small word the casing wrote small ("i", "och", "på") stays small.
      if (word === word.toLowerCase()) return word
      const short = /^\p{Lu}{2}$/u.test(asWritten)
      const marked = /^[\p{Lu}\d&]{2,6}$/u.test(asWritten) && /[\d&]/u.test(asWritten)
      return short || marked || CAPITAL_NAMES.has(asWritten) ? asWritten : word
    })
    .join(' ')
}
