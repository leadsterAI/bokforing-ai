import { Fragment } from 'react'

const ISO_DATE = /(\d{4}-\d{2}-\d{2})/

/**
 * A sentence whose ISO dates (2026-11-30) never split at a hyphen over two
 * lines: Chrome and Safari break after a hard hyphen, so "Äldsta förföll
 * 2026-11-30" read "2026-" / "11-30" where the line ran out. The rest of the
 * text wraps as before.
 */
export function KeepDates({ text }: { text: string }) {
  const parts = text.split(ISO_DATE)
  if (parts.length === 1) return <>{text}</>
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <span key={i} className="whitespace-nowrap">
            {part}
          </span>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  )
}

// A code made of letters and digits joined by hyphens, with a digit in it:
// an invoice number (F-2026-1203), a date (2026-11-30), an org number
// (559990-0007). At most 20 characters, so a long one still wraps.
const CODE = /((?=[\p{L}\d-]*\d)[\p{L}\d]+(?:-[\p{L}\d]+)+)/u

/**
 * A heading or sentence whose codes never split at a hyphen over two lines:
 * "faktura F-2026-1203" read "F-2026-" / "1203" where Hem's step heading ran
 * out on a phone. KeepDates' rule, for every code with a digit in it.
 *
 * `fit`, for a box that does not grow (a record page's title in the phone's
 * top bar, which clips): a code moves to the next line whole, and only one
 * longer than a whole line breaks after all, instead of running past the
 * edge. Without it a code never breaks, which a table column needs: there
 * the column grows to the code.
 */
export function KeepCodes({ text, fit = false }: { text: string; fit?: boolean }) {
  const parts = text.split(CODE)
  if (parts.length === 1) return <>{text}</>
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 && part.length <= 20 && /\d/.test(part) ? (
          <span key={i} className={fit ? 'inline-block max-w-full' : 'whitespace-nowrap'}>
            {part}
          </span>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  )
}
