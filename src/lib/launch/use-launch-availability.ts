'use client'

import { useEffect, useState } from 'react'
import type { LaunchAvailability } from './types'

let cached: LaunchAvailability | null = null
let inflight: Promise<LaunchAvailability | null> | null = null

function load(): Promise<LaunchAvailability | null> {
  if (cached) return Promise.resolve(cached)
  // No fetch (a test's DOM without one): unknown, so callers keep their usual behaviour.
  if (typeof fetch !== 'function') return Promise.resolve(null)
  inflight ??= Promise.resolve()
    .then(() => fetch('/api/launch/availability', { cache: 'no-store' }))
    .then((r) => (r.ok ? r.json() : null))
    .then((j: { data?: LaunchAvailability } | null) => (cached = j?.data ?? null))
    .catch(() => null)
    .finally(() => {
      inflight = null
    })
  return inflight
}

/**
 * What this installation can run (lib/launch/types.ts), asked once per page
 * load. Null until the answer is in, or when it cannot be read: callers then
 * keep their usual behaviour.
 */
export function useLaunchAvailability(): LaunchAvailability | null {
  const [value, setValue] = useState<LaunchAvailability | null>(cached)
  useEffect(() => {
    if (cached) return
    let live = true
    void load().then((v) => {
      if (live) setValue(v)
    })
    return () => {
      live = false
    }
  }, [])
  return value
}
