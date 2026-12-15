// When a new version of the site goes live, the files of the one before are gone. A tab opened
// before then still asks for them when the visitor moves to another page, logs in to the app
// stand-in or opens an article, and the page went blank. Theirs (Next.js) then loads the page anew
// from the server; so does this: the page at the address is loaded again, with the new files.
// At most once a minute for an address, so a fault that a reload does not cure shows as one
// (PageTrouble in App.tsx) instead of reloading for ever.

let reloading = false
let background = 0

/** True once the page is on its way to being loaded anew: keep showing what is there until then. */
export const isLoadingAnew = () => reloading

/** Load the page at the address anew. False when that was just tried, or cannot be kept track of. */
export function loadAnew(): boolean {
  if (reloading) return true
  try {
    const key = `bf-anew:${location.pathname}`
    if (Date.now() - Number(sessionStorage.getItem(key) || 0) < 60_000) return false
    sessionStorage.setItem(key, String(Date.now()))
  } catch {
    return false
  }
  reloading = true
  location.reload()
  return true
}

/** Fetching other pages' files in the background: a failure there is no reason to reload. */
export async function inBackground<T>(work: () => Promise<T>): Promise<T> {
  background++
  try {
    return await work()
  } finally {
    background--
  }
}

/**
 * Every file the site loads on demand (a page, an article's text, a guide) fails through Vite's
 * vite:preloadError when it is gone: load the page anew then, unless the fetch was a background one.
 */
export function loadAnewWhenFilesAreGone() {
  addEventListener('vite:preloadError', () => {
    if (background === 0) loadAnew()
  })
}
