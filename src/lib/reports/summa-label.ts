/**
 * "Summa" before a section title, as Swedish writes it: the title's first
 * letter in lower case and the rest as written ("Summa försäljning tjänster
 * utanför Sverige", where lowercasing the whole title printed "sverige"),
 * and a title that opens with an abbreviation kept whole ("Summa EU-...").
 */
export function summaLabel(title: string): string {
  const firstWord = title.split(/[\s-]/)[0] ?? ''
  const abbreviation = firstWord.length > 1 && firstWord === firstWord.toLocaleUpperCase('sv')
  return `Summa ${abbreviation ? title : title.charAt(0).toLocaleLowerCase('sv') + title.slice(1)}`
}
