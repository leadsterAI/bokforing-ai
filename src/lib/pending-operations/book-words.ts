/**
 * The bookkeeper's words an agent writes into a text a person reads first
 * (a hand-made verifikat's name on Att godkänna), and the text without them.
 * Swedish matching data, the same in every locale: it lives in lib/, beside
 * the other readers of an agent's or a bank's words.
 */

// A bookkeeper's word for who pays the moms on a purchase from abroad, as an agent writes it into a text.
const REVERSE_CHARGE_WORDS = String.raw`omvänd (?:skatt|betal|betalnings)skyldighet|reverse charge`
const BOOK_WORDS_IN_BRACKETS = new RegExp(String.raw`\s*\([^()]*\b(?:${REVERSE_CHARGE_WORDS})\b[^()]*\)`, 'giu')
const BOOK_WORDS_PART = new RegExp(String.raw`^(?:${REVERSE_CHARGE_WORDS})(?: enligt fakturan)?\.?$`, 'iu')

/**
 * A text an agent wrote, without the bookkeeper's words a person cannot read
 * ("Serverhall Europa GmbH, serverhyra december (omvänd skattskyldighet)"
 * reads "Serverhall Europa GmbH, serverhyra december"). The words stay in the
 * bookkeeping behind Visa bokföringen; what is booked does not change.
 */
export function withoutBookWords(value: string): string {
  const stripped = value.replace(BOOK_WORDS_IN_BRACKETS, '')
  // Parts as a text lists them ("…, omvänd skattskyldighet"); "1,30 EUR" has no space and stays whole.
  const parts = stripped.split(', ')
  const kept = parts.filter((part) => !BOOK_WORDS_PART.test(part.trim()))
  const plain = (kept.length === parts.length ? stripped : kept.join(', ')).trim()
  return plain === '' ? value : plain
}
