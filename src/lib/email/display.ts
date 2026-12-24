/**
 * An e-mail address as a person reads it: an internationalised domain in
 * Unicode (test@xn--bokfring-q4a.ai is test@bokföring.ai). The auth server
 * stores and compares addresses in their ASCII (punycode) form, so only what
 * is shown goes through this; inputs, links and comparisons keep the stored
 * address. Anything that does not decode is shown as it is.
 */

const BASE = 36
const T_MIN = 1
const T_MAX = 26
const SKEW = 38
const DAMP = 700
const INITIAL_BIAS = 72
const INITIAL_N = 128

function adapt(delta: number, numPoints: number, firstTime: boolean): number {
  let d = firstTime ? Math.floor(delta / DAMP) : delta >> 1
  d += Math.floor(d / numPoints)
  let k = 0
  while (d > ((BASE - T_MIN) * T_MAX) >> 1) {
    d = Math.floor(d / (BASE - T_MIN))
    k += BASE
  }
  return k + Math.floor(((BASE - T_MIN + 1) * d) / (d + SKEW))
}

function digitOf(code: number): number {
  if (code >= 48 && code <= 57) return code - 22 // 0-9 are 26-35
  if (code >= 65 && code <= 90) return code - 65 // A-Z
  if (code >= 97 && code <= 122) return code - 97 // a-z
  return BASE
}

/** RFC 3492 decoding of one label's part after "xn--". Throws on input that is not punycode. */
export function decodePunycodeLabel(input: string): string {
  const output: number[] = []
  const basicEnd = Math.max(0, input.lastIndexOf('-'))
  for (let j = 0; j < basicEnd; j++) {
    const code = input.charCodeAt(j)
    if (code >= 0x80) throw new Error('not punycode')
    output.push(code)
  }
  let n = INITIAL_N
  let bias = INITIAL_BIAS
  let i = 0
  for (let index = basicEnd > 0 ? basicEnd + 1 : 0; index < input.length; ) {
    const oldI = i
    let w = 1
    for (let k = BASE; ; k += BASE) {
      if (index >= input.length) throw new Error('not punycode')
      const digit = digitOf(input.charCodeAt(index++))
      if (digit >= BASE) throw new Error('not punycode')
      i += digit * w
      const t = k <= bias ? T_MIN : k >= bias + T_MAX ? T_MAX : k - bias
      if (digit < t) break
      w *= BASE - t
    }
    const length = output.length + 1
    bias = adapt(i - oldI, length, oldI === 0)
    n += Math.floor(i / length)
    i %= length
    output.splice(i++, 0, n)
  }
  return String.fromCodePoint(...output)
}

/**
 * The letters a label may be shown in: ASCII, and the Latin letters with
 * marks Swedish and its neighbours write (å, ä, ö, é, ü, ø, æ ...). Not the
 * Latin letters that pass for others (dotless ı for i, kra ĸ, long ſ for f).
 * A label decoded into anything else, a Cyrillic "а" for an "a", keeps its
 * "xn--" form, so a lookalike of a supplier's domain never reads as the real
 * one (the rule browsers follow for the address bar).
 */
const SHOWN_LABEL_RE = /^[a-z0-9\u00df-\u00f6\u00f8-\u00ff\u0100-\u0130\u0132-\u0137\u0139-\u017e-]+$/

/** A domain with each "xn--" label in Unicode, where it is written in Latin letters. */
export function domainToUnicode(domain: string): string {
  return domain
    .split('.')
    .map((label) => {
      if (!/^xn--/i.test(label)) return label
      try {
        const decoded = decodePunycodeLabel(label.slice(4).toLowerCase())
        return SHOWN_LABEL_RE.test(decoded) ? decoded : label
      } catch {
        // Not valid punycode: shown as written, which is still the right address.
        return label
      }
    })
    .join('.')
}

/** An e-mail address with its domain in Unicode, for display only. Null and empty pass through. */
export function displayEmail<T extends string | null | undefined>(email: T): T {
  if (!email) return email
  const at = email.lastIndexOf('@')
  if (at < 0 || !/xn--/i.test(email.slice(at + 1))) return email
  return `${email.slice(0, at + 1)}${domainToUnicode(email.slice(at + 1))}` as T
}

/**
 * The address as the auth server keeps it: a domain with letters outside
 * ASCII in punycode ("bokföring.ai" as "xn--bokfring-q4a.ai"), the local part
 * as typed. What a form compares with the stored address and sends, while it
 * shows displayEmail's form. An address that will not parse passes through.
 */
export function asciiEmail(email: string): string {
  const at = email.lastIndexOf('@')
  if (at < 0) return email
  const domain = email.slice(at + 1)
  if (/^[\x00-\x7f]*$/.test(domain)) return email
  try {
    return `${email.slice(0, at + 1)}${new URL(`http://${domain}`).hostname}`
  } catch {
    // A domain no URL accepts: kept as typed, never altered into another address.
    return email
  }
}

/**
 * Whether a typed address is the stored one: the same once both are in the
 * stored (ASCII) form, whatever the case and the spaces around. A person may
 * type the domain as shown ("bokföring.ai") or as kept ("xn--bokfring-q4a.ai").
 */
export function sameEmail(typed: string, stored: string): boolean {
  return asciiEmail(typed.trim()).toLowerCase() === asciiEmail(stored.trim()).toLowerCase()
}

/**
 * Every address inside a sentence ("Claude åt test-4@xn--…", a report's
 * actor or detail line) with its domain as typed. Words around it are kept.
 */
export function displayEmailsIn<T extends string | null | undefined>(text: T): T {
  if (!text || !/xn--/i.test(text)) return text
  return text.replace(/@([A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+)/g, (whole, domain: string) =>
    /xn--/i.test(domain) ? `@${domainToUnicode(domain)}` : whole,
  ) as T
}
