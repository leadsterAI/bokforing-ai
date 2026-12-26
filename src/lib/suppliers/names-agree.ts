/** Pure and client-safe: the supplier matcher (match-supplier.ts) and the invoice form use it alike. */

/**
 * Two names of one company: the first word of three letters or more is the same ("Skaraborgs
 * Trävaror AB" and "SKARABORGS TRÄVAROR AKTIEBOLAG"). A reading with no name agrees with any.
 */
export function namesAgree(card: string | null | undefined, read: string | null | undefined): boolean {
  const first = (name: string | null | undefined) =>
    (name ?? '')
      .toLocaleLowerCase('sv-SE')
      .split(/[^\p{L}\p{N}]+/u)
      .find((word) => word.length >= 3) ?? null
  const readWord = first(read)
  if (!readWord) return true
  return first(card) === readWord
}
