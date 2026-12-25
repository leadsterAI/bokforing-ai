import { headers } from 'next/headers'
import { AttestSettingsContent, type AttestSettingsData } from '@/components/settings/sections/AttestSettingsContent'
import { GET as readAttestPolicyRoute } from '@/app/api/supplier-invoices/attest-policy/route'
import { readOwnRoute } from '@/lib/api/own-route-read'
import { getDashboardAuthContext } from '../../request-context'

/**
 * Bokföring → Attest: the attest policy for supplier invoices.
 *
 * bokföring.ai: the policy is read here on a full load (the route's own
 * handler, called in this request: lib/api/own-route-read), so the form is
 * the page's first picture: a settings page is never kept by the browser, and
 * every reload stood as waiting rows until the browser's read came. The
 * router's own requests skip it (the form reads it there, as before), and so
 * does a read that fails or is slow.
 */
export default async function AttestSettingsPage() {
  const fullLoad = (await headers()).get('rsc') !== '1'
  const { user } = await getDashboardAuthContext()
  const body = fullLoad && user ? await readOwnRoute(readAttestPolicyRoute, '/api/supplier-invoices/attest-policy') : null
  const initial = (body as { data?: AttestSettingsData } | null)?.data ?? null
  return <AttestSettingsContent initial={initial} />
}
