import { TD_CLASS, WRAP_WHOLE_CLASS } from '@/components/ui/dry-table'
import { cn } from '@/lib/utils'
import { formatQty } from '@/components/sales-orders/labels'

// bokföring.ai: the line cells of the order's quantity dialogs (Skapa faktura,
// Registrera leverans). The description wraps in the room the figure and the
// field leave: a one-line "…" made the table as wide as the text, so the field
// to type in stood past the dialog's edge behind a sideways scroll. The text
// and the figure start level with the field's text (32 px, 40 px on touch).

/** A line's description, wrapped: long Swedish words hyphenated, a long code (a serial number) broken as the last resort. */
export function OrderLineDescriptionCell({ description }: { description: string }) {
  return (
    <td className={cn(TD_CLASS, 'w-full pl-0')}>
      <span
        lang="sv"
        className={cn('block pt-1.5 pointer-coarse:pt-2.5', WRAP_WHOLE_CLASS)}
      >
        {description}
      </span>
    </td>
  )
}

/** A line's quantity with its unit, never split between them. */
export function OrderLineQuantityCell({ quantity, unit }: { quantity: number; unit: string | null }) {
  return (
    <td className={cn(TD_CLASS, 'text-right tabular-nums text-muted-foreground')}>
      <span className="inline-block pt-1.5 pointer-coarse:pt-2.5">
        {formatQty(quantity)}
        {unit ? ` ${unit}` : ''}
      </span>
    </td>
  )
}
