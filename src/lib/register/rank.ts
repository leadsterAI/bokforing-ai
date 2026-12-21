import type { RegisterHit } from './types'

/**
 * The name search's rows in the order a person typing a name looks for them:
 * names that start with what was typed first, then names where a word starts
 * with it, then the rest. Within each group the register's own order (by
 * revenue, for Leadster) stands. "Strecket" so puts Strecket Produktion AB
 * above TaktStrecket i Perserud AB and Bostadsrättsföreningen Klädstrecket.
 *
 * Case and Swedish letters are compared as a person reads them: "strecket"
 * finds "STRECKET", and å, ä and ö stay their own letters. Pure.
 */
export function rankHitsByName<T extends Pick<RegisterHit, 'name'>>(query: string, hits: readonly T[]): T[] {
  const typed = fold(query)
  if (!typed) return [...hits]
  const rank = (name: string): number => {
    const folded = fold(name)
    if (folded.startsWith(typed)) return 0
    if (` ${folded}`.includes(` ${typed}`)) return 1
    return 2
  }
  return hits
    .map((hit, at) => ({ hit, at, rank: rank(hit.name) }))
    .sort((a, b) => a.rank - b.rank || a.at - b.at)
    .map(({ hit }) => hit)
}

/** Lower case, one space between words, punctuation that does not separate words dropped ("A.B." reads "ab"). */
function fold(text: string): string {
  return text
    .toLocaleLowerCase('sv')
    .replace(/[.,'’"”]/g, '')
    .replace(/[\s\-–/&]+/g, ' ')
    .trim()
}
