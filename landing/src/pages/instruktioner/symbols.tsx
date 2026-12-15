import { useEffect, useRef, type CSSProperties } from 'react'
import type { Kind } from './catalog'

// The drawn symbol for each kind of instruction, sized from a 64 px drawing, and the drawn strata
// behind the featured card. Colours come from --fh (the item's hue); motion is in
// styles/instruktioner.css and runs on hover.

export function KindSymbol({ kind, hue, size, open = false }: { kind: Kind; hue: number; size: number; open?: boolean }) {
  const style = { width: size, height: size, '--fh': hue } as CSSProperties
  const scale = { transform: `scale(${size / 64})` }
  if (kind === 'knowledge')
    return (
      <span className="sym-folder" style={{ ...style, width: size * 0.82, height: size * 0.7 }} data-open={open ? '' : undefined} aria-hidden>
        <span className="sym-folder-back" />
        <span className="sym-paper sym-p1" />
        <span className="sym-paper sym-p2" />
        <span className="sym-paper sym-p3" />
        <span className="sym-folder-front" />
      </span>
    )
  if (kind === 'workflow')
    return (
      <span className="sym-flow" style={style} aria-hidden>
        <span className="sym-box" style={scale}>
          <span className="sym-tilt">
            <svg className="sym-path" width="64" height="64" viewBox="0 0 64 64" fill="none" strokeWidth="2.4" strokeLinecap="round" style={{ position: 'absolute', inset: 0 }}>
              <path d="M18 14 C 46 14, 46 14, 46 32 C 46 50, 46 50, 18 50" strokeDasharray="1 5" />
            </svg>
            <span className="sym-dot" />
            <span className="sym-step sym-s1" />
            <span className="sym-step sym-s2" />
            <span className="sym-step sym-s3">
              <svg width="10" height="10" viewBox="0 0 16 16" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3.5 8.5l3 3 6-7" />
              </svg>
            </span>
          </span>
        </span>
      </span>
    )
  return (
    <span className="sym-ana" style={style} aria-hidden>
      <span className="sym-box" style={scale}>
        <span className="sym-tilt">
          <span className="sym-sheet" />
          <span className="sym-bar sym-b1" />
          <span className="sym-bar sym-b2" />
          <span className="sym-bar sym-b3" />
          <svg className="sym-line" width="64" height="64" viewBox="0 0 64 64" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 34 L28 26 L36 29 L52 14" />
            <circle cx="52" cy="14" r="2.6" />
          </svg>
        </span>
      </span>
    </span>
  )
}

/** How much of each row carries lines: about three parts in four, as theirs. */
const FILL = 0.72

/** A repeatable random number in 0..1 for a seed and a step. */
function rand(seed: number, n: number) {
  const x = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453
  return x - Math.floor(x)
}

/**
 * The featured card's drawn strata, as theirs: still rows of thin horizontal runs, 2 px every 6 px,
 * that gather into a few large soft shapes, faint in a deeper shade of the card's hue. Our own
 * drawing from seeded value noise. Drawn once, again when the card changes size.
 */
export function Strata({ seed, hue }: { seed: number; hue: number }) {
  const box = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const wrap = box.current
    const cv = canvas.current
    if (!wrap || !cv) return
    // Value noise on a small grid that repeats, smoothed between its points.
    const GX = 32, GY = 16
    const cell = (i: number, j: number) => rand(seed, (((j % GY) + GY) % GY) * GX + (((i % GX) + GX) % GX))
    const noise = (x: number, y: number) => {
      const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j
      const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy)
      const a = cell(i, j), b = cell(i + 1, j), c = cell(i, j + 1), d = cell(i + 1, j + 1)
      return a + (b - a) * sx + (c - a + (a - b - c + d) * sx) * sy
    }
    const paint = () => {
      const w = wrap.clientWidth
      const h = wrap.clientHeight
      if (!w || !h) return
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      cv.width = Math.round(w * dpr)
      cv.height = Math.round(h * dpr)
      const g = cv.getContext('2d')
      if (!g) return
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      g.clearRect(0, 0, w, h)
      g.fillStyle = `hsl(${hue + 8} 40% 45% / 0.045)`
      // Large shapes, with a finer noise on top so their edges fray. The cut is taken from the
      // card's own values, so every card is filled alike whatever its seed.
      const cols = Math.floor(w / 4) + 1
      const rows = Math.ceil(h / 6)
      const v = new Float32Array(cols * rows)
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++) v[r * cols + c] = 0.7 * noise((c * 4) / 240, (r * 6) / 90) + 0.3 * noise((c * 4) / 44, (r * 6) / 22 + 31)
      const cut = Float32Array.from(v).sort()[Math.floor(v.length * (1 - FILL))]
      for (let r = 0; r < rows; r++) {
        let from = -1
        for (let c = 0; c <= cols; c++) {
          const on = c < cols && v[r * cols + c] > cut
          if (on && from < 0) from = c
          else if (!on && from >= 0) {
            g.fillRect(from * 4, r * 6, Math.min(w, c * 4) - from * 4, 2)
            from = -1
          }
        }
      }
    }
    paint()
    let last = `${wrap.clientWidth}x${wrap.clientHeight}`
    let timer = 0
    const ro = new ResizeObserver(() => {
      const now = `${wrap.clientWidth}x${wrap.clientHeight}`
      if (now === last) return
      last = now
      window.clearTimeout(timer)
      timer = window.setTimeout(paint, 120)
    })
    ro.observe(wrap)
    return () => {
      ro.disconnect()
      window.clearTimeout(timer)
    }
  }, [seed, hue])
  return (
    <div ref={box} className="ins-strata" style={{ background: `hsl(${hue} 32% 90%)` }} aria-hidden>
      <canvas ref={canvas} />
    </div>
  )
}
