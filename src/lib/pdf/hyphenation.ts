/**
 * Swedish word breaks for every PDF drawn with @react-pdf/renderer.
 *
 * Without a callback react-pdf splits long words with English patterns, so
 * a narrow column in a Swedish report printed "försäljn-ing",
 * "anläggn-ingstillgångar" and "kost-nader" (seen in Balansrapport's
 * Kontonamn column). The Swedish TeX patterns that ship with the same
 * `hyphen` package give "för-sälj-ning" and "an-lägg-nings-till-gång-ar".
 *
 * react-pdf keeps one hyphenation callback per process (Font is a
 * singleton), so this registers once on import: every PDF template that
 * draws Swedish text imports it for that side effect, which makes the
 * breaks the same whichever document a process renders first.
 */
import { Font } from '@react-pdf/renderer'
import { hyphenateSync } from 'hyphen/sv'

/** Built via fromCharCode so no editor or transport can strip it. */
const SOFT_HYPHEN = String.fromCharCode(0xad)

/** Shorter words are never split. */
const MIN_WORD_LENGTH = 8

const letterCount = (part: string) => part.replace(/[^\p{L}]/gu, '').length

/**
 * The parts react-pdf may break a word between, without hyphens of their
 * own (react-pdf draws the hyphen where it breaks). Words with digits (an
 * amount, an account number, a date) stay whole, and a break never leaves
 * fewer than two letters before it or three after it ("Kund-ford-ringar:",
 * not "...ring-ar:").
 */
export function swedishSyllables(word: string): string[] {
  if (word.length < MIN_WORD_LENGTH || /\d/.test(word)) return [word]
  const parts = hyphenateSync(word, { hyphenChar: SOFT_HYPHEN })
    .split(SOFT_HYPHEN)
    .filter((part) => part.length > 0)
  while (parts.length > 1 && letterCount(parts[parts.length - 1]!) < 3) {
    const tail = parts.pop()!
    parts[parts.length - 1] += tail
  }
  while (parts.length > 1 && letterCount(parts[0]!) < 2) {
    const head = parts.shift()!
    parts[0] = head + parts[0]
  }
  return parts
}

let registered = false

export function registerSwedishHyphenation(): void {
  if (registered) return
  registered = true
  try {
    Font.registerHyphenationCallback(swedishSyllables)
  } catch {
    // A test's stand-in renderer (vi.mock of @react-pdf/renderer with only
    // the primitives a template draws) has no Font; the real one always has.
  }
}

registerSwedishHyphenation()
