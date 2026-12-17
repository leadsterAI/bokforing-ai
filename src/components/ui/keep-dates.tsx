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
