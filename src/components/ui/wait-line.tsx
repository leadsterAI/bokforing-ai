import { cn } from '@/lib/utils'

/**
 * bokföring.ai: the place of a line whose answer is on its way (a status, a
 * check against the books): a short bar past 300 ms (LateReveal's timing) and
 * the words for a screen reader. Never a visible "Hämtar…"/"Kontrollerar…"
 * line (our rule, Rasmus 3 Dec: nothing stands behind a loading text).
 *
 * The bar is .skeleton-later: the page around it is already usable, and the
 * kept-page cover waits only for .skeleton-shimmer.
 */
export function WaitLine({ label, className, barClassName }: { label: string; className?: string; barClassName?: string }) {
  return (
    <span aria-busy="true" className={cn('animate-late flex min-h-4 items-center', className)}>
      <span className="sr-only">{label}</span>
      <span aria-hidden="true" className={cn('skeleton-later block h-3 w-40 max-w-full rounded-sm', barClassName)} />
    </span>
  )
}

/**
 * bokföring.ai: a fact row (label left, value right) whose value is on its
 * way: the label stands at once, the value is a bar past 300 ms. Rows as
 * the dialogs' summaries draw them (py-2, text-sm), so nothing moves when
 * the figures come.
 */
export function FactWaitRow({ label, barClassName }: { label: React.ReactNode; barClassName?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd aria-hidden="true" className="animate-late">
        <span className={cn('skeleton-later block h-3 w-10 rounded-sm', barClassName)} />
      </dd>
    </div>
  )
}

/**
 * bokföring.ai: bars in the shape of the text that will come, line for line:
 * the words are drawn transparent on the shimmer, so the bars wrap and stand
 * exactly where the answer will (one line at 985, two on a phone) and the
 * row is already its final height. For a line whose usual wording is known
 * before its answer; hidden from a screen reader, which gets the wait's own
 * words. Shown past 300 ms, as LateReveal.
 */
export function WaitText({ children, className }: { children: React.ReactNode; className?: string }) {
  // Past 300 ms, as every wait here: a quick answer never flashes its bars.
  // The fade is on this span, the shimmer on the one inside (never both on one).
  // The words are guesses (the usual answer): never selectable, and hidden where the system's own
  // colours replace ours (Windows contrast themes paint the text and drop the bars).
  return (
    <span aria-hidden="true" className={cn('animate-late min-w-0 select-none forced-colors:invisible', className)}>
      <span className="skeleton-later rounded-sm text-transparent [-webkit-box-decoration-break:clone] [box-decoration-break:clone]">
        {children}
      </span>
    </span>
  )
}

const PROSE_WAIT_WIDTHS = ['w-full', 'w-11/12', 'w-full', 'w-3/5', 'w-10/12', 'w-2/3'] as const

/**
 * bokföring.ai: a text still on its way (a skill's body, a document's
 * words): a paragraph of bars past 300 ms where it will stand, and the
 * words of the wait for a screen reader. Never a "Läser in…"/"Hämtar…"
 * line with a spinner (our rule, Rasmus 3 Dec).
 */
export function ProseWait({ label, lines = 4, className }: { label: string; lines?: number; className?: string }) {
  return (
    <div aria-busy="true" className={cn('py-1', className)}>
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="animate-late space-y-2.5">
        {PROSE_WAIT_WIDTHS.slice(0, Math.max(1, Math.min(lines, PROSE_WAIT_WIDTHS.length))).map((width, i) => (
          <span key={i} className={cn('skeleton-later block h-3 rounded-sm', width)} />
        ))}
      </div>
    </div>
  )
}
