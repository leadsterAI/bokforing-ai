'use client'

/**
 * A photographed receipt cut to its paper: the bright sheet found in the
 * photo (a small copy of it, read in the browser), drawn without the table
 * around it, so a phone's small picture shows the receipt, not a brown table
 * with a strip of paper in it. Nothing found that reads as a sheet (a white
 * table, a scan that is all paper, a photo the browser will not hand over)
 * shows the photo whole, as before. Display only: the file is unchanged.
 */
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

/** The sheet's box in the photo, as fractions of its width and height; null when no sheet stands out. */
export interface PaperBox {
  x: number
  y: number
  width: number
  height: number
}

/**
 * Find the paper: on a small grey copy, the pixels well above the photo's
 * middle brightness, their box widened a little. Too small (a reflection) or
 * nearly the whole photo (no table around it) is no crop.
 */
export function findPaper(grey: Uint8ClampedArray | number[], width: number, height: number): PaperBox | null {
  if (width < 8 || height < 8) return null
  const values = Array.from(grey)
  const sorted = [...values].sort((a, b) => a - b)
  const median = sorted[Math.floor(sorted.length / 2)]
  const bright = sorted[Math.floor(sorted.length * 0.95)]
  // Paper is clearly brighter than the photo's middle: else nothing to cut.
  if (bright - median < 40) return null
  const threshold = (median + bright) / 2
  // Rows and columns that hold enough paper to be the sheet, not a glint.
  const rowCount = new Array<number>(height).fill(0)
  const colCount = new Array<number>(width).fill(0)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (values[y * width + x] >= threshold) {
        rowCount[y]++
        colCount[x]++
      }
    }
  }
  const rows = rowCount.map((n, i) => (n >= width * 0.08 ? i : -1)).filter((i) => i >= 0)
  const cols = colCount.map((n, i) => (n >= height * 0.08 ? i : -1)).filter((i) => i >= 0)
  if (rows.length === 0 || cols.length === 0) return null
  const margin = 0.02
  const x0 = Math.max(0, cols[0] / width - margin)
  const x1 = Math.min(1, (cols[cols.length - 1] + 1) / width + margin)
  const y0 = Math.max(0, rows[0] / height - margin)
  const y1 = Math.min(1, (rows[rows.length - 1] + 1) / height + margin)
  const box = { x: x0, y: y0, width: x1 - x0, height: y1 - y0 }
  const area = box.width * box.height
  // A sheet is a part of the photo: not a speck, not all of it.
  if (area < 0.06 || area > 0.92) return null
  return box
}

export function PaperPicture({ src, alt, className }: { src: string; alt: string; className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [state, setState] = useState<'reading' | 'cut' | 'whole'>('reading')

  useEffect(() => {
    let gone = false
    const image = new Image()
    image.decoding = 'async'
    image.onload = () => {
      if (gone) return
      try {
        const small = document.createElement('canvas')
        const scale = 160 / Math.max(image.naturalWidth, image.naturalHeight)
        small.width = Math.max(1, Math.round(image.naturalWidth * scale))
        small.height = Math.max(1, Math.round(image.naturalHeight * scale))
        const context = small.getContext('2d', { willReadFrequently: true })
        if (!context) return setState('whole')
        context.drawImage(image, 0, 0, small.width, small.height)
        const { data } = context.getImageData(0, 0, small.width, small.height)
        const grey = new Uint8ClampedArray(small.width * small.height)
        for (let i = 0; i < grey.length; i++) grey[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]
        const box = findPaper(grey, small.width, small.height)
        const canvas = canvasRef.current
        if (!box || !canvas) return setState('whole')
        const sx = box.x * image.naturalWidth
        const sy = box.y * image.naturalHeight
        const sw = box.width * image.naturalWidth
        const sh = box.height * image.naturalHeight
        canvas.width = Math.round(sw)
        canvas.height = Math.round(sh)
        canvas.getContext('2d')?.drawImage(image, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height)
        setState('cut')
      } catch {
        // A photo the browser will not hand over (a tainted canvas): shown whole, as before.
        setState('whole')
      }
    }
    image.onerror = () => {
      if (!gone) setState('whole')
    }
    image.src = src
    return () => {
      gone = true
    }
  }, [src])

  return (
    <>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={alt}
        className={cn('block h-auto w-auto max-w-full object-contain', className, state !== 'cut' && 'hidden')}
      />
      {state === 'whole' && (
        // eslint-disable-next-line @next/next/no-img-element -- a same-origin file behind auth, not a static asset
        <img src={src} alt={alt} className={cn('block h-auto w-auto max-w-full object-contain', className)} />
      )}
    </>
  )
}
