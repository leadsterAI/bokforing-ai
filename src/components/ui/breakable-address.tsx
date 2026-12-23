import { Fragment, type ReactNode } from 'react'
import { KeepCodes } from '@/components/ui/keep-dates'

/**
 * An address (or its first part) may break before its "@" and after a dot,
 * never inside a word, so a long one wraps whole instead of ending in a CSS
 * "…" (our rule: such a cut also makes Safari pop its own box). A name with
 * spaces wraps at them as any text does.
 */
export function breakableAddress(text: string): ReactNode {
  if (/\s/.test(text)) return text
  const at = text.indexOf('@')
  const local = at > 0 ? text.slice(0, at) : text
  const pieces = local.split('.')
  return (
    <>
      {pieces.map((piece, i) => (
        <Fragment key={i}>
          {piece}
          {i < pieces.length - 1 && (
            <>
              .<wbr />
            </>
          )}
        </Fragment>
      ))}
      {at > 0 && (
        <>
          <wbr />
          {text.slice(at)}
        </>
      )}
    </>
  )
}

/**
 * A line of words with an address in it ("AI-anslutning åt
 * anna@bokföring.ai"): it wraps at its spaces as any text does, and the
 * address moves to the next line whole; only an address wider than a whole
 * line breaks, as breakableAddress lets it.
 */
export function breakableText(text: string): ReactNode {
  if (!text.includes('@')) return text
  return text.split(/(\s+)/).map((part, i) => (
    <Fragment key={i}>
      {/* No hyphen is ever put into an address: it would read as part of it. */}
      {part.includes('@') ? <span className="inline-block max-w-full hyphens-none">{breakableAddress(part)}</span> : part}
    </Fragment>
  ))
}

/**
 * A file name may also break after an underscore, as it does after a hyphen
 * or a space: "Faktura_2026-12-21_Bygg_och_Fastighetsservice.pdf" wraps
 * between its parts instead of inside a word ("Vast / ra") once a line is
 * too short for it, and a code or date in it ("F-2026-1203", "2026-12-23")
 * moves to the next line whole (KeepCodes). Our rule: a file name reads
 * whole, never cut with "…".
 */
export function breakableFileName(name: string): ReactNode {
  const parts = name.split('_')
  return parts.map((part, i) => (
    <Fragment key={i}>
      <KeepCodes text={part} fit />
      {i < parts.length - 1 && (
        <>
          _<wbr />
        </>
      )}
    </Fragment>
  ))
}
