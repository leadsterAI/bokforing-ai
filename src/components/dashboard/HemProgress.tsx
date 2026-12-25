import { cn } from '@/lib/utils'
import type { ProgressState } from '@/lib/next-thing/progress'

/**
 * How far the year's books are (lib/next-thing/progress.ts): one bar, one
 * part per step, each filled as far as the books say, the steps named under
 * it in plain words and one sentence on where things stand. The words come
 * from the server (hem-now-section.tsx). No motion, no client code.
 */
export interface HemProgressProps {
  /** "Året 2026". */
  title: string
  /** Where the books stand, in one or two sentences. */
  line: string
  steps: { key: string; label: string; state: ProgressState; share: number; /** Read aloud: "Bokföra: klart". */ spoken: string }[]
  /** The bar as one sentence for a screen reader. */
  label: string
}

export function HemProgress({ title, line, steps, label }: HemProgressProps) {
  return (
    <section aria-label={label} className="@container mt-12 max-w-[38rem]">
      <h2 className="text-sm font-medium text-muted-foreground">{title}</h2>
      <ol className="mt-2.5 grid gap-1" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
        {steps.map((step) => (
          <li key={step.key} className="min-w-0">
            <span className="sr-only">{step.spoken}</span>
            {/* The step in progress has a darker track, so the bar says where things are before any of it is filled. */}
            <span aria-hidden className={cn('block h-2 overflow-hidden rounded-full', step.state === 'now' ? 'bg-foreground/[0.16]' : 'bg-foreground/[0.08]')}>
              <span
                className={cn('block h-full rounded-full', step.state === 'done' || step.share > 0 ? 'bg-success' : 'bg-transparent')}
                style={{ width: `${Math.round(Math.max(0, Math.min(1, step.share)) * 1000) / 10}%` }}
              />
            </span>
            {/* The step's name under its part where there is room for every name (four short ones fit a phone); else only the line below says it. */}
            <span
              aria-hidden
              className={cn(
                'mt-1.5 hidden text-xs leading-tight hyphens-auto break-words',
                steps.length <= 4 ? '@[18rem]:block' : '@[32rem]:block',
                step.state === 'now' ? 'font-medium text-strong' : step.state === 'done' ? 'text-foreground/70' : 'text-muted-foreground',
              )}
            >
              {step.label}
            </span>
          </li>
        ))}
      </ol>
      {line && <p className="mt-3 text-sm leading-relaxed text-foreground/85 text-pretty">{line}</p>}
    </section>
  )
}
