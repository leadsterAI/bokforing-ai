// The API reference's detail per resource (pages/reference/<slug>.json, written from the app's own
// registry by scripts/landing-reference.ts). Each resource is its own file, fetched when its page
// opens; loadPageAt fetches it before the first paint, so a resource page draws whole at once.

export type RefRow = [name: string, type: string, required: boolean, description: string]
export type RefEndpoint = {
  /** "METHOD /path/{param}", as the endpoint table's rows. */
  key: string
  op: string
  scope: string | null
  summary: string
  description: string
  useWhen: string
  dontUse: string
  pitfalls: string[]
  risk: string
  idempotent: boolean
  reversible: boolean
  dryRun: boolean
  stage: boolean
  query: RefRow[]
  body: RefRow[]
  response: RefRow[]
  exampleRequest: string | null
  exampleResponse: string | null
}

const FILES = import.meta.glob<RefEndpoint[]>('./reference/*.json', { import: 'default' })
const loaded = new Map<string, RefEndpoint[]>()
const pending = new Map<string, Promise<RefEndpoint[]>>()

/** The resource's endpoints once fetched, else undefined. */
export function refLoaded(slug: string): RefEndpoint[] | undefined {
  return loaded.get(slug)
}

/** Fetches the resource's detail (once); an unknown resource has none. */
export function loadRef(slug: string): Promise<RefEndpoint[]> {
  let p = pending.get(slug)
  if (!p) {
    const file = FILES[`./reference/${slug}.json`]
    p = (file ? file() : Promise.resolve([] as RefEndpoint[])).then(
      (rows) => {
        loaded.set(slug, rows)
        return rows
      },
      (err) => {
        pending.delete(slug) // try again next time
        throw err
      },
    )
    pending.set(slug, p)
  }
  return p
}
