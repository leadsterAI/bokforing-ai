/**
 * A short last word stays with the one before it ("Q4 2026", "Sextiosex AB"): where a byrå's list
 * is narrow and a company name or a deadline wraps, the word never stands alone on the last line.
 */
export function keepShortTail(text: string): string {
  return text.replace(/ (\S{1,4})$/, ' $1')
}
