'use client'

import type { PendingOperation } from '@/types'
import { usePlainFacts } from './PlainFacts'

/**
 * The amount a proposal names, in a list's amount column: what was paid or
 * is asked, in kronor with "kr" (plain-facts.ts), never the debit and credit
 * sum of its verifikat; the receipt's own currency under it. An empty cell of
 * the same width where it names none, so the columns stay in line.
 */
export function RowAmount({ op }: { op: PendingOperation }) {
  const plain = usePlainFacts()(op)
  return (
    <span className="flex w-28 shrink-0 flex-col items-end text-right text-[13px] tabular-nums text-strong max-sm:w-auto" data-ph-mask="">
      {plain.amount && <span className="whitespace-nowrap">{plain.amount}</span>}
      {plain.foreign && <span className="whitespace-nowrap text-xs text-muted-foreground">({plain.foreign})</span>}
    </span>
  )
}
