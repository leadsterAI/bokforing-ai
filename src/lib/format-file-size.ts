/**
 * A file's size for people, in the reader's language: `21,7 kB`, `1,3 MB`
 * (`21.7 kB` in English). Several screens printed `21.7 KB` with a decimal
 * point to Swedish readers.
 */
export function formatFileSize(bytes: number, locale: string = 'sv'): string {
  const nf = new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'sv-SE', { maximumFractionDigits: 1 })
  if (bytes < 1024) return `${nf.format(bytes)} B`
  if (bytes < 1024 * 1024) return `${nf.format(bytes / 1024)} kB`
  if (bytes < 1024 * 1024 * 1024) return `${nf.format(bytes / (1024 * 1024))} MB`
  return `${nf.format(bytes / (1024 * 1024 * 1024))} GB`
}
