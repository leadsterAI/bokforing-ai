'use client'

import { type Ref, useLayoutEffect, useRef, useState } from 'react'
import { CheckIcon } from '@/components/icons'
import { TAP_AREA_CLASS } from '@/components/ui/dry-table-classes'
import { cn } from '@/lib/utils'

/**
 * Stegen (concept scene 34): a numbered row of steps whose dots walk
 * check -> filled -> number. Shared by the bokslut guide and the
 * årsredovisning page so both flows read the same way.
 *
 * The caller decides each step's state and which steps can be selected:
 * the bokslut guide only lets the user go back, the årsredovisning page
 * scrolls to any step's section.
 *
 * `stacked` puts each label under its dot in equal columns, for a rail of
 * many steps that should read at a glance without scrolling sideways (the
 * nine-step årsredovisning). On a phone it shows the dots only; the step's
 * own heading names it.
 *
 * `stackWhenNarrow` keeps the row while it fits and turns to the stacked
 * form only when the row would not: beside both menus (985 px) the bokslut
 * guide's six steps scrolled sideways, cut at "Förhandsgrans" with the
 * current step out of sight.
 */
export interface StepRailStep {
  key: string
  label: string
  state: 'done' | 'current' | 'upcoming'
  /** Short status under the label ("klart", "3 fel"). */
  sub?: string | null
  /** The sub reads as an attention line (ochre), e.g. a blocker count. */
  warn?: boolean
}

function StepDot({ step, index }: { step: StepRailStep; index: number }) {
  return (
    <span
      className={cn(
        'flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs tabular-nums transition-colors duration-150',
        step.state === 'done'
          ? 'border-success/40 text-success'
          : step.state === 'current'
            ? 'border-foreground bg-foreground text-background'
            : 'border-border text-muted-foreground',
      )}
    >
      {step.state === 'done' ? <CheckIcon className="h-3.5 w-3.5" aria-hidden="true" /> : index + 1}
    </span>
  )
}

interface StepRailProps {
  steps: StepRailStep[]
  ariaLabel: string
  /** Steps without a handler, or for which `canSelect` is false, are inert. */
  onSelect?: (key: string) => void
  canSelect?: (step: StepRailStep, index: number) => boolean
  /** Tighter gaps for rails with many steps. */
  compact?: boolean
  /** Labels under the dots, in equal columns (see the component comment). */
  stacked?: boolean
  /** The row while it fits, the stacked form when it would not. */
  stackWhenNarrow?: boolean
  /**
   * A stacked rail's labels by each column's own width, not the window's: the nine-step årsredovisning beside
   * both menus has ~65 px a step at a 985 px window (labels fit, long names at their soft hyphens) and ~41 px at
   * 768, where the window's sm still showed them and the names ran into each other. Below 60 px: dots only.
   */
  labelsByRoom?: boolean
  className?: string
}

export function StepRail({
  steps,
  ariaLabel,
  onSelect,
  canSelect,
  compact = false,
  stacked = false,
  stackWhenNarrow = false,
  labelsByRoom = false,
  className,
}: StepRailProps) {
  const navRef = useRef<HTMLElement>(null)
  // The row's own width (measured when it overflowed): the stacked form gives
  // way to the row again once the rail is at least this wide.
  const rowWidth = useRef(0)
  const [narrow, setNarrow] = useState(false)
  const labels = steps.map((step) => `${step.label}|${step.sub ?? ''}`).join('\n')
  useLayoutEffect(() => {
    if (!stackWhenNarrow || stacked) return
    const nav = navRef.current
    if (!nav) return
    const check = () => {
      const row = nav.querySelector<HTMLOListElement>('ol[data-row]')
      if (row) {
        if (row.scrollWidth > row.clientWidth + 1) {
          rowWidth.current = row.scrollWidth
          setNarrow(true)
        }
      } else if (rowWidth.current > 0 && nav.clientWidth >= rowWidth.current) {
        setNarrow(false)
      }
    }
    check()
    const observer = new ResizeObserver(check)
    observer.observe(nav)
    return () => observer.disconnect()
  }, [stackWhenNarrow, stacked, narrow, labels])
  if (stacked || narrow) return <StackedStepRail ref={navRef} labelsByRoom={narrow ? 'wide' : labelsByRoom ? 'snug' : false} steps={steps} ariaLabel={ariaLabel} onSelect={onSelect} canSelect={canSelect} className={className} />
  const isSelectable = (step: StepRailStep, i: number) => Boolean(onSelect) && (canSelect ? canSelect(step, i) : true)
  return (
    <nav ref={navRef} aria-label={ariaLabel} className={cn('w-full', className)}>
      {/* A step a finger can press has a 28 px dot: its touch area reaches
          12 px above and below (TAP_AREA_CLASS). This row scrolls sideways,
          which also clips it up and down, so on a touch screen the row gets
          the same 12 px as padding and gives it back as margin: the area
          fits inside and nothing moves. */}
      <ol
        data-row
        className={cn(
          'flex w-full items-center overflow-x-auto px-1',
          compact ? 'gap-2' : 'gap-3',
          steps.some(isSelectable) && 'pointer-coarse:-my-3 pointer-coarse:py-3',
        )}
      >
        {steps.map((step, i) => {
          const selectable = isSelectable(step, i)
          return (
            <li
              key={step.key}
              className={cn(
                'flex items-center',
                i > 0 ? 'flex-1' : 'shrink-0',
                compact ? 'gap-2' : 'gap-3',
              )}
            >
              {i > 0 && (
                <span
                  className={cn('h-px flex-1 bg-border', compact ? 'min-w-3' : 'min-w-4')}
                  aria-hidden="true"
                />
              )}
              <button
                type="button"
                aria-current={step.state === 'current' ? 'step' : undefined}
                disabled={!selectable}
                onClick={() => {
                  if (selectable) onSelect?.(step.key)
                }}
                className={cn(
                  'group flex shrink-0 items-center gap-2 text-left',
                  selectable ? TAP_AREA_CLASS : 'cursor-default',
                )}
              >
                <StepDot step={step} index={i} />
                {/* One line: a label's soft hyphen or space must not count as a
                    place to wrap, or the row takes less room than it draws
                    (the label then ran into the next step's line). */}
                <span className="leading-tight whitespace-nowrap">
                  <span
                    className={cn(
                      'block text-xs transition-colors duration-150',
                      step.state === 'current'
                        ? 'font-medium'
                        : cn('text-muted-foreground', selectable && 'group-hover:text-foreground'),
                    )}
                  >
                    {step.label}
                  </span>
                  {step.sub && (
                    <span
                      className={cn(
                        'block text-xs tabular-nums',
                        step.warn ? 'text-attn' : 'text-muted-foreground',
                      )}
                    >
                      {step.sub}
                    </span>
                  )}
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

function StackedStepRail({
  ref,
  labelsByRoom = false,
  steps,
  ariaLabel,
  onSelect,
  canSelect,
  className,
}: Omit<StepRailProps, 'compact' | 'stacked' | 'stackWhenNarrow' | 'labelsByRoom'> & {
  ref?: Ref<HTMLElement>
  /** Labels by each column's own width instead of the window's: a stacked
   *  rail beside both menus on an iPad (768 px) has ~59 px a step, where the
   *  names ran together ("Förhands-Verkställ"); there it shows the dots, as
   *  on a phone. 'wide' wants 68 px a column (the bokslut guide's names),
   *  'snug' 60 px (the årsredovisning's, which break at soft hyphens). */
  labelsByRoom?: 'wide' | 'snug' | false
}) {
  return (
    <nav ref={ref} aria-label={ariaLabel} className={cn('w-full', className)}>
      <ol className="grid w-full" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
        {steps.map((step, i) => {
          const selectable = Boolean(onSelect) && (canSelect ? canSelect(step, i) : true)
          const previousDone = i > 0 && steps[i - 1].state === 'done'
          return (
            <li key={step.key} className={cn('relative flex justify-center', labelsByRoom !== false && '@container')}>
              {i > 0 && (
                <span
                  className={cn(
                    'absolute top-3.5 right-[calc(50%+20px)] h-px w-[calc(100%-40px)]',
                    previousDone ? 'bg-success/30' : 'bg-border',
                  )}
                  aria-hidden="true"
                />
              )}
              <button
                type="button"
                aria-current={step.state === 'current' ? 'step' : undefined}
                aria-label={step.sub ? `${step.label}, ${step.sub}` : step.label}
                disabled={!selectable}
                onClick={() => {
                  if (selectable) onSelect?.(step.key)
                }}
                className={cn(
                  'group flex w-full min-w-0 flex-col items-center gap-[7px] rounded-lg px-1 text-center',
                  // On a phone the step is its 28 px dot: a finger gets 12 px more above and below.
                  selectable ? TAP_AREA_CLASS : 'cursor-default',
                )}
              >
                <StepDot step={step} index={i} />
                {/* A long name breaks only where its label puts a soft hyphen. */}
                <span
                  className={cn(
                    'hidden max-w-full leading-tight hyphens-manual',
                    labelsByRoom === 'wide' ? '@min-[68px]:block' : labelsByRoom === 'snug' ? '@min-[60px]:block' : 'sm:block',
                  )}
                  aria-hidden="true"
                >
                  <span
                    className={cn(
                      'block text-xs leading-[15px] transition-colors duration-150',
                      step.state === 'current'
                        ? 'font-medium text-strong'
                        : cn('text-muted-foreground', selectable && 'group-hover:text-foreground'),
                    )}
                  >
                    {step.label}
                  </span>
                  {step.sub && (
                    <span
                      className={cn(
                        'mt-px block text-xs leading-4 tabular-nums',
                        step.warn ? 'text-attn' : step.state === 'done' ? 'text-success' : 'text-muted-foreground',
                      )}
                    >
                      {step.sub}
                    </span>
                  )}
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
