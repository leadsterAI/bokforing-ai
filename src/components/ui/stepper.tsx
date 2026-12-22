import { Fragment, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { CheckIcon } from '@/components/icons'
import { cn } from '@/lib/utils'

/** The ids that tie a step's tab to its panel (aria-controls, aria-labelledby): the page's panels take the same. */
export function stepperIds(base: string, step: number): { tab: string; panel: string } {
  return { tab: `${base}-tab-${step}`, panel: `${base}-panel-${step}` }
}

/** One column a step when the row does not fit (Stepper's stacked form), written out so Tailwind sees each class. */
const STACK_COLUMNS: Partial<Record<number, string>> = {
  2: 'grid-cols-2',
  3: 'grid-cols-3',
  4: 'grid-cols-4',
  5: 'grid-cols-5',
  6: 'grid-cols-6',
}

export interface StepperStep {
  label: string
  /** The step's status in a word or two, under its label. */
  sub?: string | null
  done: boolean
  /** The status needs attention. */
  warn?: boolean
}

/**
 * The header of a guided process on one page (Moms, INK2, INK3): its steps in
 * a row, each with its status, and a click to any of them. The step's content
 * is the page's; StepBar carries the way on.
 */
export function Stepper({
  steps,
  active,
  onSelect,
  label,
  idBase,
}: {
  steps: readonly StepperStep[]
  /** Counted from 1. */
  active: number
  onSelect: (step: number) => void
  /** What the steps are of, for a screen reader. */
  label: string
  /** With it, each tab names its panel (stepperIds); the page gives its panels the same ids. */
  idBase?: string
}) {
  // On a narrow screen the row scrolls sideways: the step that is open stays in view.
  const listRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const list = listRef.current
    const tab = list?.querySelector<HTMLElement>('[aria-selected="true"]')
    if (!list || !tab) return
    const { left, right } = list.getBoundingClientRect()
    const box = tab.getBoundingClientRect()
    if (box.left < left) list.scrollLeft -= left - box.left
    else if (box.right > right) list.scrollLeft += box.right - right
  }, [active])
  // bokföring.ai: the row while it fits; one column a step with the words
  // under the dots when it does not (beside both menus at 985 px the row
  // scrolled and the last step, Lämna in, was cut at the edge). The row's own
  // width, measured when it overflowed, decides when it may come back.
  const rowWidth = useRef(0)
  const [stacked, setStacked] = useState(false)
  const shape = steps.map((step) => `${step.label}|${step.sub ?? ''}|${step.done}|${step.warn ?? false}`).join('/')
  useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return
    const check = () => {
      if (!stacked) {
        if (list.scrollWidth > list.clientWidth + 1) {
          rowWidth.current = list.scrollWidth
          setStacked(true)
        }
      } else if (rowWidth.current > 0 && list.clientWidth >= rowWidth.current) {
        setStacked(false)
      }
    }
    check()
    const observer = new ResizeObserver(check)
    observer.observe(list)
    return () => observer.disconnect()
  }, [stacked, shape])
  // A tab list is one stop for Tab, the open step; the arrow keys, Home and
  // End move between the steps and open them, as a click does.
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const moves: Partial<Record<string, number>> = {
      ArrowRight: (i + 1) % steps.length,
      ArrowLeft: (i - 1 + steps.length) % steps.length,
      Home: 0,
      End: steps.length - 1,
    }
    const to = moves[event.key]
    if (to === undefined) return
    event.preventDefault()
    listRef.current?.querySelectorAll<HTMLElement>('[role="tab"]')[to]?.focus()
    onSelect(to + 1)
  }
  const tab = (step: StepperStep, i: number, wide: boolean) => {
    const n = i + 1
    return (
      <button
        type="button"
        role="tab"
        id={idBase && stepperIds(idBase, n).tab}
        aria-controls={idBase && stepperIds(idBase, n).panel}
        aria-selected={active === n}
        tabIndex={active === n ? 0 : -1}
        onClick={() => onSelect(n)}
        onKeyDown={(event) => onKeyDown(event, i)}
        className={
          wide
            ? 'group flex shrink-0 items-center gap-2 text-left'
            : 'group flex w-full min-w-0 flex-col items-center gap-[7px] rounded-lg px-1 text-center'
        }
      >
        <span
          className={cn(
            'flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs tabular-nums transition-colors duration-150',
            step.done
              ? 'border-success/40 text-success'
              : active === n
                ? 'border-foreground bg-foreground text-background'
                : 'border-border text-muted-foreground group-hover:border-foreground/30',
          )}
        >
          {step.done ? <CheckIcon className="h-3.5 w-3.5" aria-hidden="true" /> : n}
        </span>
        <span className={wide ? 'leading-tight' : 'max-w-full leading-tight'}>
          <span
            className={cn(
              'block text-xs transition-colors duration-150',
              active === n ? 'font-medium' : 'text-muted-foreground group-hover:text-foreground',
            )}
          >
            {step.label}
          </span>
          {step.sub && (
            <span className={cn('block text-xs tabular-nums', step.warn ? 'text-attn' : 'text-muted-foreground')}>
              {step.sub}
            </span>
          )}
        </span>
      </button>
    )
  }
  if (stacked) {
    return (
      <div ref={listRef} className={cn('grid w-full', STACK_COLUMNS[steps.length] ?? 'grid-cols-4')} role="tablist" aria-label={label}>
        {steps.map((step, i) => (
          <div key={i + 1} className="relative flex justify-center">
            {i > 0 && (
              <span
                className="absolute top-3.5 right-[calc(50%+20px)] h-px w-[calc(100%-40px)] bg-border"
                aria-hidden="true"
              />
            )}
            {tab(step, i, false)}
          </div>
        ))}
      </div>
    )
  }
  return (
    <div ref={listRef} className="flex w-full items-center gap-3 overflow-x-auto px-1" role="tablist" aria-label={label}>
      {steps.map((step, i) => (
        <Fragment key={i + 1}>
          {i > 0 && <span className="h-px min-w-4 flex-1 bg-border" aria-hidden="true" />}
          {tab(step, i, true)}
        </Fragment>
      ))}
    </div>
  )
}
