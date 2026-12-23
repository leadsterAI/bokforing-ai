import { useSyncExternalStore } from 'react'

const noSubscription = () => () => {}

/**
 * True while React draws on the server or hydrates what the server drew,
 * false in every render made in the browser: a page reached by a move inside
 * the app (after signing in, from the way in), and every render after
 * hydration.
 *
 * An inline script that has to run while the HTML is read renders only
 * while this is true. A script React makes in the browser never runs, and
 * React warns about each one ("Encountered a script tag while rendering
 * React component"). During hydration the server's value is used, so the
 * script hydrates as the server drew it; right after, it is taken out, its
 * work done.
 */
export function useServerMarkup(): boolean {
  return useSyncExternalStore(noSubscription, () => false, () => true)
}
