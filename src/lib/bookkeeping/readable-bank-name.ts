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
  const lower = original
    .toLowerCase()
    // "BG-BET.VIA INTERNET": the leading giro word and the punctuation the stored names drop.
    .replace(/^(bg|pg)[-\s]+/u, '')
    .replace(/(\p{L})\.(\p{L})/gu, '$1$2')
    // "Autogiro TELIA SVERIGE AB": how it was paid, not who.
    .replace(/^autogiro\s+(?=\S)/u, '')
  // Payment words, then any number groups before the name (a date, a bankgiro number), then payment words again.
  let rest = withoutMethodWords(lower)
  rest = rest.replace(/^[\d\s\-/.:]+(?=\p{L})/u, '').trim()
  rest = withoutMethodWords(rest)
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
