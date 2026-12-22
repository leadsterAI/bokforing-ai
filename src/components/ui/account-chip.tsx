'use client'

import { getAccountName } from '@/lib/bookkeeping/client-account-names'
import { cn } from '@/lib/utils'
import { WRAP_WHOLE_CLASS } from '@/components/ui/dry-table-classes'

/**
 * How a counterpart books, said the way the Transaktioner category chip
 * says it: the account's name and the number muted after it, on the quiet
 * wash (Stil v3: no hue dots; the name carries it). A bare "5420" nub told
 * the person nothing.
 */
export function AccountChip({
  account,
  name,
  className,
  wrap = false,
}: {
  account: string | null
  name?: string | null
  className?: string
  /**
   * The name wraps whole inside the chip instead of one clamped line: for a
   * chip in a narrow cell, where one line left "Övriga…" or "Legoarbeten…".
   */
  wrap?: boolean
}) {
  if (!account) return <span className="text-muted-foreground">·</span>
  // The company's own name for the account when the page has it (custom
  // accounts included); the BAS name otherwise; nothing when the map only
  // echoes the number back, so the chip never reads "6540 6540".
  const bas = getAccountName(account)
  const shown = (name && name.trim()) || (bas !== account ? bas : '')
  // Narrow: one text that wraps, the number after the name on its last line, so the
  // name has the chip's whole width (as a column of its own the number left it ~100 px).
  // No 16rem cap: where the cell has room the name stays on one line.
  if (wrap) {
    return (
      <span lang="sv" className={cn('block min-w-0 max-w-full rounded-md bg-secondary/60 px-2 py-1 text-left text-xs leading-4 text-pretty', WRAP_WHOLE_CLASS, className)}>
        <span translate={shown ? undefined : 'no'}>{shown || account}</span>
        {/* A real space, not a margin: the line may break there (a margin glued "inventarier5410" into
            one word that split anywhere), and the number starts its own line without an indent. */}
        {shown && (
          <>
            {' '}
            <span translate="no" className="whitespace-nowrap font-mono text-xs tabular-nums text-muted-foreground">{account}</span>
          </>
        )}
      </span>
    )
  }
  // translate="no" on the number, not the name, as in AccountNumber.
  return (
    <span className={cn('inline-flex min-h-6 max-w-[16rem] items-center gap-1.5 rounded-md bg-secondary/60 px-2 py-0.5 text-left text-xs leading-4', className)}>
      {/* bokföring.ai: the name reads in full, a second line inside the chip where it is long
          ("Reparation och underhåll av fastighet" was clamped on a phone): never a "…" (our rule). */}
      <span className="min-w-0 [overflow-wrap:anywhere]" translate={shown ? undefined : 'no'}>{shown || account}</span>
      {shown && <span translate="no" className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">{account}</span>}
    </span>
  )
}
