/**
 * Pure counterparty-template helpers: the display form of a normalized
 * counterparty name and the id convention that tells a counterparty template
 * from a catalog template. Client components import these from here;
 * counterparty-templates.ts re-exports them for its server callers.
 */

/** Swedish company suffixes that should be uppercased */
const UPPER_SUFFIXES = new Set(['ab', 'hb', 'kb', 'ek', 'ef', 'uf'])

/** Company forms from abroad, written their own way when they end a name: "Serverhall Europa GmbH", not "Gmbh". */
const FOREIGN_FORMS: ReadonlyMap<string, string> = new Map([
  ['gmbh', 'GmbH'],
  ['ag', 'AG'],
  ['ug', 'UG'],
  ['llc', 'LLC'],
  ['plc', 'PLC'],
  ['aps', 'ApS'],
  ['asa', 'ASA'],
  ['bv', 'BV'],
  ['nv', 'NV'],
  ['oü', 'OÜ'],
  ['sarl', 'SARL'],
  ['srl', 'SRL'],
])

/**
 * Short Swedish and English joining words that stay lower case inside a
 * name: "skärm och tillbehör" reads "Skärm och Tillbehör", never
 * "Skärm Och Tillbehör". The first word of a name is still capitalized.
 */
export const NAME_SMALL_WORDS = new Set(['och', 'i', 'på', 'för', 'till', 'med', 'av', 'om', 'vid', 'and', 'of', 'the', 'for', '&'])

/**
 * bokföring.ai: how the money moved, where the stored name keeps it at its
 * start. The stored name is the bank text normalised (normalizeCounterpartyName,
 * persisted and mirrored in SQL): it drops a leading "BG" and the punctuation
 * but not the method words after them, so "BG-BET.VIA INTERNET 5566-7786
 * FASTIGHETSAKTIEBOLAGET KVARNEN" is stored "betvia internet
 * fastighetsaktiebolaget kvarnen" and the rule read "Betvia Internet
 * Fastighetsaktiebolaget Kvarnen". Every display form of a stored name
 * (shownCounterpartyName) and the matcher's reading of one (matchingKey in
 * counterparty-templates.ts) leave these words out; the stored name stays as
 * it is (a rename keeps the old name as an alias). A phrase counts only as
 * whole words, the longer ones are tried first, and one word is always kept.
 */
const METHOD_PREFIXES: readonly string[] = [
  'överföring via internet',
  'överföring via mobil',
  'överföring via app',
  'överföring inom bank',
  'överföring mellan konton',
  'internetbank överföring',
  'betvia internet',
  'bet via internet',
  'betalning bg',
  'betalning pg',
  'internetbetalning',
  'mobilbetalning',
  'direktbetalning',
  'direktöverföring',
  'autogirobetalning',
  'utlandsbetalning',
  'kortbetalning',
  'kortköp',
  'webbköp',
  'efaktura',
  'ocrbet',
  'internetbanken',
  'internetbank',
  'överföring',
  'betalning',
  'via internet',
  'insättning',
  'inbetalning',
  'inb',
]

export function withoutMethodWords(name: string): string {
  let rest = name.trim()
  for (;;) {
    const hit = METHOD_PREFIXES.find((phrase) => rest.startsWith(`${phrase} `))
    if (!hit) break
    rest = rest.slice(hit.length).trim()
  }
  // Method words alone ("överföring via internet") name no one: the stored name stays whole.
  return rest === '' || METHOD_PREFIXES.includes(rest) ? name.trim() : rest
}

/**
 * A reference the bank writes after the name, and all that follows it:
 * "Autogiro TELIA SVERIGE AB AVTALSNUMMER 88123456789" is stored "telia
 * sverige avtalsnummer" (the digits go, the word stays). Never the first word.
 */
const REFERENCE_TAIL =
  /\s(avtalsnummer|avtalsnr|kundnummer|kundnr|referensnummer|referens|ref|ocrnummer|ocr|fakturanummer|fakturanr|meddelande)(\s.*)?$/

/** A stored name without the bank's method words and reference (withoutMethodWords, REFERENCE_TAIL). */
export function withoutBankWording(name: string): string {
  const rest = withoutMethodWords(name).replace(REFERENCE_TAIL, '').trim()
  return rest === '' ? name.trim() : rest
}

/**
 * The name a person reads for a stored one (order F item 19): no method
 * words, no reference, and no shop number with what follows it ("clas
 * ohlson 112 göteborg kungsgatan", from "Kortköp 221220 CLAS OHLSON 112
 * GÖTEBORG KUNGSGATAN"), which tells the shop, not the company. Only after
 * two words of name: "Lager 157" and "Kanal 5" are names with their number.
 * Matching keeps it all: this is for reading only, and never written back
 * as a key (formatCounterpartyKey is the stored name, capitalized).
 */
export function shownCounterpartyName(name: string): string {
  const named = withoutBankWording(name)
  const rest = named.replace(/^(\S+\s+\S+.*?)\s\d{1,3}(\s.*)?$/u, '$1').trim()
  return rest === '' ? named : rest
}

/**
 * Capitalize a normalized counterparty name for display.
 * "telia sverige ab" → "Telia Sverige AB"
 * "bröderna berg och söner ab" → "Bröderna Berg och Söner AB"
 */
export function formatCounterpartyName(name: string): string {
  return formatCounterpartyKey(shownCounterpartyName(name))
}

/**
 * A stored name capitalized as it is, nothing left out: where the name is
 * written back (a rename starts from it), so saving it unchanged keeps the key.
 */
export function formatCounterpartyKey(name: string): string {
  const words = name.split(' ')
  return words
    .map((w, i) =>
      UPPER_SUFFIXES.has(w)
        ? w.toUpperCase()
        : i > 0 && i === words.length - 1 && FOREIGN_FORMS.has(w)
          ? (FOREIGN_FORMS.get(w) as string)
          : i > 0 && NAME_SMALL_WORDS.has(w)
            ? w
            : w.charAt(0).toUpperCase() + w.slice(1),
    )
    .join(' ')
}

export const COUNTERPARTY_PREFIX = 'counterparty:'
export function isCounterpartyTemplateId(id: string): boolean { return id.startsWith(COUNTERPARTY_PREFIX) }
export function toCounterpartyTemplateId(id: string): string { return COUNTERPARTY_PREFIX + id }
