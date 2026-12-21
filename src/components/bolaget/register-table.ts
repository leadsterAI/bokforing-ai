import { cn } from '@/lib/utils'
import { TAP_AREA_CLASS, TD_CLASS } from '@/components/ui/dry-table'

/** A column a phone leaves out, so the name and the figures fit without sideways scroll. */
export const PHONE_HIDDEN = 'hidden sm:table-cell'

/**
 * A column a narrow TABLE leaves out, measured on the table's own width (its wrapper is `@container`), not
 * the window's: beside both menus the page is ~590 px at a 985 px window and ~370 px at 768, where a window
 * breakpoint (sm) would still show every column and push the table sideways.
 */
export const FROM_34 = 'hidden @[34rem]:table-cell'
export const FROM_44 = 'hidden @[44rem]:table-cell'

/** The quiet actions that end a register row: 28px row buttons centred in the 44px row. */
export const ROW_ACTIONS_TD = cn(TD_CLASS, 'whitespace-nowrap py-2 text-right')

/**
 * A row's own name or date when it opens the row's detail: body text, underlined on hover. On a touch
 * screen it takes TAP_AREA_CLASS (40 px tall, nothing moves): the rows are 44 px, so no two meet.
 */
export const NAME_LINK_CLASS = cn(
  'text-left text-strong underline-offset-[3px] hover:underline focus-visible:underline focus-visible:outline-none',
  TAP_AREA_CLASS,
)

/** The heading of a preview inside a dialog: a 12px/500 muted label over a plain section, no box. */
export const PREVIEW_LABEL_CLASS = 'text-[12px] font-medium leading-4 text-muted-foreground'

/** The Summa row that closes a register table. */
export const SUM_ROW_CLASS = 'font-medium text-strong'

/** A share of capital or votes, two decimals on every row so the column lines up. */
export function pct(value: number): string {
  return `${value.toLocaleString('sv-SE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %`
}
