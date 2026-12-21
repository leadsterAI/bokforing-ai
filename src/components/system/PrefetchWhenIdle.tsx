'use client'

import { useEffect, useState } from 'react'

/**
 * Lets the browser fetch `files` (another page's scripts and styles, from
 * lib/navigation/page-files: the way in fetches Hem's) at the lowest
 * priority, once this page has loaded and the browser is idle, so they never
 * stand in the way of this page's own.
 * React puts the links in the head. Skipped when the person asked the browser
 * to save data. The links carry no `as`: the content security policy checks
 * them as plain fetches of our own address (default-src 'self').
 */
export function PrefetchWhenIdle({ files }: { files: readonly string[] }) {
  const [ready, setReady] = useState(false)
  // By content: a parent that builds the list anew on each render does not
  // start the wait over each time.
  const list = files.join('\n')
  useEffect(() => (list ? whenIdle(() => setReady(true)) : undefined), [list])
  if (!ready) return null
  return (
    <>
      {files.map((href) => (
        <link key={href} rel="prefetch" href={href} />
      ))}
    </>
  )
}

/**
 * Runs `then` once this page has loaded and the browser is idle (at most 2 s
 * after the load), never when the person asked the browser to save data.
 * Returns the cancel, for an effect's cleanup.
 */
export function whenIdle(then: () => void): () => void {
  if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return () => {}
  let idle: number | undefined
  let timer: number | undefined
  const start = () => {
    if (typeof window.requestIdleCallback === 'function') idle = window.requestIdleCallback(then, { timeout: 2000 })
    else timer = window.setTimeout(then, 300)
  }
  if (document.readyState === 'complete') start()
  else window.addEventListener('load', start, { once: true })
  return () => {
    window.removeEventListener('load', start)
    if (idle !== undefined) window.cancelIdleCallback(idle)
    if (timer !== undefined) window.clearTimeout(timer)
  }
}
