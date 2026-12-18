import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface EditorSectionProps {
  /** The uppercase hairline label: Kund, Rader, Betalning ... */
  label: ReactNode
  /** Right side of the label row: a count, where a value comes from, a quiet action. */
  aside?: ReactNode
  id?: string
  className?: string
  children: ReactNode
}

/**
 * One section of the editor's form column: an 11px uppercase label over a
 * hairline, an optional muted aside on the right, then the content. Flat,
 * no card: the hairline carries the hierarchy (design convention: surfaces
 * sit flat on the panel).
 */
export function EditorSection({ label, aside, id, className, children }: EditorSectionProps) {
  return (
    <section id={id} className={cn('scroll-mt-4', className)}>
      <div className="mb-3 flex items-center justify-between gap-2 border-b-hairline pb-2">
        {/* The section kicker (as DetailSection): font-sans because h2 takes
            the display serif from the global heading style. */}
        <h2 className="font-sans text-xs font-medium text-muted-foreground">{label}</h2>
        {/* Read in full, wrapped at the right, never cut with "…" (Safari pops
            its own box over a cut text), and nothing clipped: a quiet action
            here keeps its touch tap area (TAP_AREA_CLASS). */}
        {aside ? <div className="min-w-0 text-right text-xs text-muted-foreground [overflow-wrap:anywhere]">{aside}</div> : null}
      </div>
      {children}
    </section>
  )
}
