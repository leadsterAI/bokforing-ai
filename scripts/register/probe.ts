/**
 * Checks the way in's register with a real key, from the operator's shell:
 *
 *   LEADSTER_API_KEY=ls_... npx tsx scripts/register/probe.ts 556527-7752 "Strecket"
 *
 * Prints what the provider reads from a company lookup and from a name search,
 * and the raw keys of the search's first row (the one answer shape the code
 * could not see before a key existed: lib/register/leadster.ts parseLeadsterHit).
 * Run on the server where the key lives; never paste a sole trader's number
 * into a shared log.
 */
import { createLeadsterProvider, LEADSTER_BASE } from '../../src/lib/register/leadster'

async function main() {
  const key = process.env.LEADSTER_API_KEY?.trim()
  if (!key) throw new Error('Set LEADSTER_API_KEY first.')
  const [orgNumber, query] = process.argv.slice(2)
  const provider = createLeadsterProvider({ apiKey: key })
  if (orgNumber) {
    const found = await provider.lookup(orgNumber)
    console.log('lookup:', JSON.stringify(found, null, 2))
  }
  if (query) {
    const res = await fetch(`${LEADSTER_BASE}/search`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ keywords: [query], view: 'companies', peoplePerCompany: 1, hasEmail: false, isActive: true, limit: 3, showOnDashboard: false }),
    })
    const raw = (await res.json()) as Record<string, unknown>
    const rows = (['companies', 'results', 'rows'].map((k) => raw[k]).find(Array.isArray) ?? []) as Record<string, unknown>[]
    console.log('search status:', res.status, 'top-level keys:', Object.keys(raw).join(', '))
    console.log('first row keys:', rows[0] ? Object.keys(rows[0]).join(', ') : '(no rows)')
    console.log('parsed:', JSON.stringify(await provider.search(query, { limit: 3 }), null, 2))
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err))
  process.exit(1)
})
