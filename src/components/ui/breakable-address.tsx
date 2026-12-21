import { Fragment, type ReactNode } from 'react'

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
