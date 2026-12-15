import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { inViewAsLeft } from '../keepPlace'
import { num } from '../ui'
import { clamp01 } from '../scene'

// Motion shared by the landing pages that is not a looping scene.

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** A number as we write it: 2340, 13,000, or with a decimal comma (3,4). */
function format(v: number, decimals: number) {
  return decimals > 0 ? v.toFixed(decimals).replace('.', ',') : num(v)
}

/**
 * A number that counts up from zero the first time it comes into view, fast at
 * first and slowing to a stop. Before that, and for people who ask for less
 * motion, it shows the final number; so does one in the window when a reload
 * draws the page again.
 */
export function CountUp({
  value,
  decimals = 0,
  prefix = '',
  suffix = '',
  duration = 1400,
  className,
}: {
  value: number
  decimals?: number
  prefix?: string
  suffix?: string
  duration?: number
  className?: string
}) {
  const ref = useRef<HTMLSpanElement>(null)
  const asLeft = useRef(false)
  useLayoutEffect(() => {
    if (ref.current && inViewAsLeft(ref.current)) asLeft.current = true
  }, [])
  useEffect(() => {
    const el = ref.current
    const node = el?.firstChild
    const text = (v: number) => prefix + format(v, decimals) + suffix
    if (!el || !node || reducedMotion() || asLeft.current) return
    let raf = 0
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return
        io.disconnect()
        const start = performance.now()
        const tick = (now: number) => {
          const p = Math.min(1, Math.max(0, (now - start) / duration))
          node.nodeValue = text(value * (1 - Math.pow(1 - p, 4)))
          if (p < 1) raf = requestAnimationFrame(tick)
        }
        raf = requestAnimationFrame(tick)
      },
      { rootMargin: '0px 0px -10% 0px' },
    )
    io.observe(el)
    return () => {
      io.disconnect()
      cancelAnimationFrame(raf)
      node.nodeValue = text(value)
    }
  }, [value, decimals, prefix, suffix, duration])
  return (
    <span ref={ref} className={className}>
      {prefix + format(value, decimals) + suffix}
    </span>
  )
}

/**
 * A value that runs from 0 to 1 over `duration` ms, starting `delay` ms after the
 * element is half in view. `restart` runs it again (for tabs). People who ask for
 * less motion get 1 at once, and so does one in the window when a reload draws
 * the page again.
 */
export function useProgress<T extends Element>(duration: number, delay = 0) {
  const ref = useRef<T>(null)
  const [p, setP] = useState(0)
  const raf = useRef(0)
  const restart = useCallback(() => {
    cancelAnimationFrame(raf.current)
    if (reducedMotion()) {
      setP(1)
      return
    }
    setP(0)
    let start: number | null = null
    const tick = (now: number) => {
      if (start === null) start = now + delay
      const v = clamp01((now - start) / duration)
      setP(v)
      if (v < 1) raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
  }, [duration, delay])
  const asLeft = useRef(false)
  useLayoutEffect(() => {
    if (!ref.current || !inViewAsLeft(ref.current)) return
    asLeft.current = true
    setP(1)
  }, [])
  useEffect(() => {
    const el = ref.current
    if (!el || asLeft.current) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return
        io.disconnect()
        restart()
      },
      { threshold: 0.5 },
    )
    io.observe(el)
    return () => {
      io.disconnect()
      cancelAnimationFrame(raf.current)
    }
  }, [restart])
  return { ref, p, restart }
}

/** Where one part of a longer run is: 0 before it starts at `a`, 1 once it is done at `b`. */
export const part = (p: number, a: number, b: number) => clamp01((p - a) / (b - a))

/** Waiting, under way or done. */
export type Stage = 'vantar' | 'pagar' | 'klar'
export const stage = (r: number): Stage => (r >= 1 ? 'klar' : r > 0 ? 'pagar' : 'vantar')

/** A count that ticks up quickly at first and slows towards its total. */
export const tick = (r: number, total: number) => num(Math.round((1 - Math.pow(1 - clamp01(r), 2)) * total))
