import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { useKept } from './keepState'
import { restoringLoad } from './keepPlace'

// A small engine for looping pictures that are drawn straight into the page:
// it runs only while the picture is on screen, stops for a pause button and
// for people who ask for less motion, and measures again when sizes change.

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)

const SPRING_END = 1 - 8 * Math.exp(-7)
/** Fast start, soft landing, like a spring that settles without bouncing. */
export const springEase = (p: number) => {
  const r = clamp01(p)
  return (1 - (1 + 7 * r) * Math.exp(-7 * r)) / SPRING_END
}

/** Where an element sits inside another: centre, size and top left corner. */
export function boxIn(root: Element, el: Element) {
  const a = root.getBoundingClientRect()
  const b = el.getBoundingClientRect()
  return { x: b.left - a.left + b.width / 2, y: b.top - a.top + b.height / 2, w: b.width, h: b.height, l: b.left - a.left, t: b.top - a.top }
}

/** Sets opacity only when it changed, so a frame touches as little as possible. */
export function setOpacity(el: SVGElement | HTMLElement | null, v: number) {
  if (!el) return
  const s = v.toFixed(3)
  if (el.style.opacity !== s) el.style.opacity = s
}

export type Scene<S> = {
  /** One loop, in milliseconds. */
  length: number
  /** The moment shown, standing still, to people who ask for less motion. */
  still: number
  prepare: (root: HTMLElement) => S
  measure?: (s: S) => void
  /** Draws moment t of the loop; loops counts the loops played before this one (0 on the first). */
  draw: (s: S, t: number, loops: number) => void
}

const momentKey = (name: string) => `bf-scene:${location.pathname}${location.search}|${name}`

/** Where in its loop a scene was when the page went away, on a reload; else the start. */
function keptMoment(name: string, length: number): number {
  if (typeof window === 'undefined' || !restoringLoad()) return 0
  try {
    const v = Number(sessionStorage.getItem(momentKey(name)))
    return Number.isFinite(v) && v >= 0 && v < length ? v : 0
  } catch {
    return 0
  }
}

/**
 * Plays a scene while it is on screen. The scene object must not change between renders. keepAs names
 * a scene with a pause button: a reload keeps it paused, at the moment it stopped.
 */
export function useScene<S>(ref: RefObject<HTMLElement | null>, scene: Scene<S>, keepAs = '') {
  const [pausedAt, setPausedAt] = useKept<number | null>(`paus:${keepAs}`, null, {
    ok: (v) => v === null || (keepAs !== '' && typeof v === 'number' && v >= 0 && v < scene.length),
  })
  const paused = pausedAt !== null
  const pausedRef = useRef(paused)
  /** Where in the loop the scene is. A reload goes on from where a playing scene was (kept below). */
  const at = useRef(pausedAt ?? (keepAs ? keptMoment(keepAs, scene.length) : 0))
  useEffect(() => {
    if (!keepAs) return
    const save = () => {
      try {
        sessionStorage.setItem(momentKey(keepAs), String(Math.round(at.current)))
      } catch {
        // no room: a reload starts the loop over
      }
    }
    addEventListener('pagehide', save)
    return () => removeEventListener('pagehide', save)
  }, [keepAs])
  const sync = useRef(() => {})
  const jumpTo = useRef((_playing: number, _still: number) => {})
  const holdFor = useRef((_on: boolean) => {})
  // Set up before the first paint, so the picture is drawn in the page's first frame, not one after.
  useLayoutEffect(() => {
    const root = ref.current
    if (!root) return
    const s = scene.prepare(root)
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
    // A loop taken up again after a reload has been played once already.
    let loops = at.current > 0 ? 1 : 0
    let raf = 0
    let last = 0
    let visible = false
    let held = false
    let alive = true
    const drawNow = () => scene.draw(s, reduce.matches ? scene.still : at.current, reduce.matches ? 0 : loops)
    const frame = (now: number) => {
      const dt = last ? Math.min(now - last, 50) : 16
      last = now
      const t = at.current + dt
      if (t >= scene.length) loops++
      at.current = t % scene.length
      scene.draw(s, at.current, loops)
      raf = requestAnimationFrame(frame)
    }
    const update = () => {
      const play = visible && !pausedRef.current && !held && !reduce.matches
      const v = play ? '1' : ''
      if (root.dataset.playing !== v) root.dataset.playing = v
      if (play && !raf) {
        last = 0
        raf = requestAnimationFrame(frame)
      } else if (!play && raf) {
        cancelAnimationFrame(raf)
        raf = 0
      }
    }
    sync.current = update
    // A press that shows one part of the loop: from its start while playing, at its end while
    // paused or for people who ask for less motion (as theirs).
    jumpTo.current = (playing, still) => {
      const stop = pausedRef.current || reduce.matches
      at.current = stop ? still : playing
      last = 0
      scene.draw(s, at.current, loops)
    }
    // Held while something opened over the picture is read (a window from the card).
    holdFor.current = (on) => {
      held = on
      update()
    }
    const remeasure = () => {
      scene.measure?.(s)
      drawNow()
    }
    remeasure()
    document.fonts?.ready.then(() => alive && remeasure())
    const ro = new ResizeObserver(remeasure)
    ro.observe(root)
    const io = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting && (e.intersectionRatio >= 0.4 || e.intersectionRect.height >= 0.5 * window.innerHeight)
        update()
      },
      { threshold: [0, 0.2, 0.4, 0.6, 0.8, 1] },
    )
    io.observe(root)
    const onReduce = () => {
      drawNow()
      update()
    }
    reduce.addEventListener('change', onReduce)
    return () => {
      alive = false
      cancelAnimationFrame(raf)
      raf = 0
      io.disconnect()
      ro.disconnect()
      reduce.removeEventListener('change', onReduce)
    }
  }, [ref, scene])
  return {
    paused,
    toggle: () => {
      pausedRef.current = !pausedRef.current
      setPausedAt(pausedRef.current ? Math.round(at.current) : null)
      sync.current()
    },
    jump: (playing: number, still: number) => {
      jumpTo.current(playing, still)
      if (pausedRef.current) setPausedAt(Math.round(at.current))
    },
    hold: (on: boolean) => holdFor.current(on),
  }
}
