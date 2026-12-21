'use client'

import { createContext, createElement, useContext, useEffect, useState, type ReactNode } from 'react'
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
    .catch(() => null) // unknown (offline, refused): callers keep their usual behaviour, as without fetch
    .finally(() => {
      inflight = null
    })
  return inflight
}

const Seeded = createContext<LaunchAvailability | null>(null)

/**
 * The server's answer, handed down with the page: the dashboard and onboarding
 * layouts read lib/launch/availability.ts and wrap their pages in this. A place
 * that offers a service the installation cannot run then draws its launch note
 * on the first paint, instead of first offering the service and swapping the
 * note in when GET /api/launch/availability answers.
 */
export function LaunchAvailabilityProvider({ value, children }: { value: LaunchAvailability; children: ReactNode }) {
  return createElement(Seeded.Provider, { value }, children)
}

/**
 * What this installation can run (lib/launch/types.ts): the layout's answer
 * when there is one (LaunchAvailabilityProvider), else asked once per page
 * load. Null until the answer is in, or when it cannot be read: callers then
 * keep their usual behaviour.
 */
export function useLaunchAvailability(): LaunchAvailability | null {
  const seeded = useContext(Seeded)
  const [value, setValue] = useState<LaunchAvailability | null>(cached)
  useEffect(() => {
    if (seeded || cached) return
    let live = true
    void load().then((v) => {
      if (live) setValue(v)
    })
    return () => {
      live = false
    }
  }, [seeded])
  return seeded ?? value
}
