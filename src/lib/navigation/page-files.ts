import 'server-only'
import { readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

/**
 * The files a page of the app needs before it can be drawn (its scripts and
 * any styles of its own), read from the client reference manifest Next writes
 * for that page, so the page before it can let the browser fetch them while
 * the person is still busy there (<link rel="prefetch">, PrefetchWhenIdle:
 * the way in fetches Hem's).
 *
 * Why: the way in ends on Hem, whose layout and page bring about twenty
 * script files the way in never loaded. Fetched only after Till Hem, they
 * waited behind Hem's own render on the server: with them already in the
 * browser, Till Hem to Hem took 3.2 s instead of 4.6 s (next dev, 21 Dec
 * 2026). Next's own prefetch cannot do it: the dashboard's layout sends a
 * person without a company back to the way in, and next dev prefetches
 * nothing.
 *
 * Best effort and never in the way: a missing or unreadable manifest (a page
 * not compiled yet on next dev, a Next upgrade that moved the file) gives no
 * files, and a stale list costs a few unused requests at the lowest priority.
 */

/** The root layout's files are on every page already. */
const ROOT_LAYOUT = /(^|\/)src\/app\/layout$/
/** A cap, so a manifest of another shape can never fill a page's head. */
const MAX_FILES = 60

type Manifest = {
  entryJSFiles?: Record<string, unknown>
  entryCSSFiles?: Record<string, unknown>
  clientModules?: Record<string, { chunks?: unknown } | undefined>
}

/**
 * A file named in the manifest as the browser asks for it: under /_next/,
 * each part of the path encoded as the bundler's loader does ("@" as %40), so
 * the prefetched answer is the one the page's own request finds in the cache.
 */
export function fileUrl(name: string): string | null {
  const path = name.startsWith('/_next/') ? name.slice('/_next/'.length) : name
  if (!/^static\//.test(path) || !/\.(js|css)$/.test(path)) return null
  try {
    return '/_next/' + path.split('/').map((part) => encodeURIComponent(decodeURIComponent(part))).join('/')
  } catch {
    // A name that is not valid percent-encoding: no file to fetch ahead.
    return null
  }
}

function namesIn(list: unknown): string[] {
  if (!Array.isArray(list)) return []
  return list.flatMap((item) => {
    if (typeof item === 'string') return [item]
    // Styles are { path, inlined }: an inlined one is in the page already.
    if (item && typeof item === 'object' && typeof (item as { path?: unknown }).path === 'string' && !(item as { inlined?: unknown }).inlined) {
      return [(item as { path: string }).path]
    }
    return []
  })
}

/**
 * The files of `page` (a key such as "/(dashboard)/page") in the manifest's
 * source, without the root layout's. Exported for unit testing.
 */
export function pageFilesFromManifest(source: string, page: string): string[] {
  const key = `__RSC_MANIFEST[${JSON.stringify(page)}]`
  const at = source.indexOf(key)
  if (at < 0) return []
  const start = source.indexOf('{', at + key.length)
  const end = source.lastIndexOf('}')
  if (start < 0 || end < start) return []
  let manifest: Manifest
  try {
    manifest = JSON.parse(source.slice(start, end + 1)) as Manifest
  } catch {
    // A manifest of another shape (a Next upgrade): nothing is fetched ahead,
    // the next page loads its files itself, as it did before.
    return []
  }
  const root = new Set<string>()
  const files = new Set<string>()
  for (const entries of [manifest.entryJSFiles, manifest.entryCSSFiles]) {
    for (const [entry, list] of Object.entries(entries ?? {})) {
      for (const name of namesIn(list)) {
        const url = fileUrl(name)
        if (url) (ROOT_LAYOUT.test(entry) ? root : files).add(url)
      }
    }
  }
  // The client components' own files: one streamed in later (a section's
  // empty state) is not among the entries.
  for (const mod of Object.values(manifest.clientModules ?? {})) {
    for (const name of namesIn(mod?.chunks)) {
      const url = fileUrl(name)
      if (url) files.add(url)
    }
  }
  return [...files].filter((url) => !root.has(url)).slice(0, MAX_FILES)
}

const read = new Map<string, { mtimeMs: number; files: string[] }>()

/**
 * The files of `page` on this server: next dev writes its manifests under
 * .next/dev, a production build under .next. Read again only when the file
 * changed (next dev rewrites it when the page compiles).
 */
export function pageFiles(page: string): string[] {
  const rel = join('server', 'app', `${page}_client-reference-manifest.js`)
  const file = join(process.cwd(), '.next', ...(process.env.NODE_ENV === 'development' ? ['dev'] : []), rel)
  try {
    const { mtimeMs } = statSync(file)
    const known = read.get(file)
    if (known && known.mtimeMs === mtimeMs) return known.files
    const files = pageFilesFromManifest(readFileSync(file, 'utf8'), page)
    read.set(file, { mtimeMs, files })
    return files
  } catch {
    // No manifest (the page not compiled yet on next dev, or a build that
    // keeps it elsewhere): nothing is fetched ahead, which is how it was.
    return []
  }
}
