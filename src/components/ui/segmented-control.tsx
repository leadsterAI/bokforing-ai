'use client'

import * as React from 'react'
import { cn } from '@/lib/utils'
import { CountTile } from '@/components/ui/count-tile'

export interface SegmentedControlOption<T extends string> {
  value: T
  /** Segment label. Pass a fragment for custom trailing content (e.g. a muted count). */
  label: React.ReactNode
  /**
   * The standard count chip after the label, 0 included. A segment that can
   * carry a count names the key from the first render, undefined while the
   * number is not known: its room is then kept, so the segments stand still
   * when the count lands, reaches 0 or gains a second digit. Once known the
   * room always holds the number, so it never stands empty as stray padding.
   */
  count?: number
  /**
   * Why the segment cannot be chosen right now. The segment stays in the
   * tablist (focusable, aria-disabled) with the reason as its tooltip and
   * its accessible description.
   */
  disabledReason?: string
}

interface SegmentedControlProps<T extends string> {
  value: T
  onChange: (value: T) => void
  options: SegmentedControlOption<T>[]
  'aria-label'?: string
  className?: string
}

/**
 * The toolbar segmented control (view/mode switcher), Stil v3: a wash track
 * (8px radius, 2px inset) holding 28px segments (6px radius, concentric),
 * the selected one on the raised control surface. One fixed height (h-8)
 * shared with ToolbarSearch and the pickers so a toolbar row reads as one
 * line. Counts sit in CountTile.
 */
export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  className,
  ...aria
}: SegmentedControlProps<T>) {
  const idPrefix = React.useId()
  const reasonId = (index: number) => `${idPrefix}-reason-${index}`
  // Where the control sits in a sideways scroller (a toolbar narrower than its
  // segments: an iPad beside both menus, a phone), the chosen segment is
  // brought into that scroller, also on the first paint; at 768 px
  // Bokföringsregler's chosen "Alla" sat half under the strip's edge. Only the
  // scroller moves, never the page.
  const listRef = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    const list = listRef.current
    const chosen = list?.querySelector<HTMLElement>('[role=tab][aria-selected=true]')
    if (!list || !chosen) return
    let box: HTMLElement | null = list.parentElement
    while (box && !(box.scrollWidth > box.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(box).overflowX))) box = box.parentElement
    if (!box) return
    const outer = box.getBoundingClientRect()
    const inner = chosen.getBoundingClientRect()
    if (inner.right > outer.right) box.scrollLeft += inner.right - outer.right
    else if (inner.left < outer.left) box.scrollLeft -= outer.left - inner.left
  }, [value])
  return (
    <>
      <div
        ref={listRef}
        className={cn(
          // On a touch screen the segments are 40 px, as the buttons' pointer-coarse:min-h-10.
          // bokföring.ai: segments that do not fit the width go on a second row instead of
          // scrolling under the strip's edge, where a label stood cut ("allna 0" for
          // Förfallna on Fakturor at 390 and 768): nothing is cut. One row is as before
          // (28 px segments in a 32 px strip, 40 in 44 on touch).
          'inline-flex max-w-full shrink-0 flex-wrap items-center gap-x-0.5 gap-y-1 rounded-lg bg-secondary/80 p-0.5',
          className,
        )}
        role="tablist"
        aria-label={aria['aria-label']}
      >
        {options.map((opt, index) => {
          const disabled = Boolean(opt.disabledReason)
          return (
            // data-ph-unmask: segment labels are static i18n chrome in session
            // replays; the count chip inside is data and carries data-ph-mask
            // (nearest tag wins), matching the nav count bubbles.
            <button
              key={opt.value}
              type="button"
              role="tab"
              aria-selected={value === opt.value}
              aria-disabled={disabled || undefined}
              aria-describedby={disabled ? reasonId(index) : undefined}
              title={opt.disabledReason}
              onClick={() => {
                if (!disabled) onChange(opt.value)
              }}
              data-ph-unmask=""
              className={cn(
                'group/seg inline-flex min-h-7 items-center gap-1.5 self-stretch rounded-md px-3 text-[13px] font-medium transition-[background-color,box-shadow,color] duration-150 pointer-coarse:min-h-10',
                value === opt.value
                  ? 'bg-control text-strong shadow-raised'
                  : disabled
                    ? 'cursor-not-allowed text-muted-foreground/60'
                    : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {opt.label}
              {'count' in opt && (
                <span className="inline-flex h-4 min-w-5.5 items-center">
                  {typeof opt.count === 'number' && <CountTile value={opt.count} />}
                </span>
              )}
            </button>
          )
        })}
      </div>
      {/* Outside the tablist, which may only own tabs. */}
      {options.map((opt, index) =>
        opt.disabledReason ? (
          <span key={opt.value} id={reasonId(index)} className="sr-only">
            {opt.disabledReason}
          </span>
        ) : null,
      )}
    </>
  )
}
