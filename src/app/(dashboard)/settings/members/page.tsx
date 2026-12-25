import { headers } from 'next/headers'
import { MembersSettingsContent } from '@/components/settings/sections/MembersSettingsContent'
import { GET as readMembersRoute } from '@/app/api/company/members/route'
import { readOwnRoute } from '@/lib/api/own-route-read'
import { getDashboardAuthContext } from '../../request-context'

/**
 * bokföring.ai: who has access (GET /api/company/members) is read here on a
 * full load, so the page's first picture is the list: a settings page is
 * never kept by the browser (lib/kept-page), and every reload stood as three
 * waiting rows until the browser's read came, then one row and "Bjud in".
 * The route's own handler, called in this request (lib/api/own-route-read).
 * The router's own requests skip it (the section reads it there, as before:
 * the router may hand back an older answer of the page), and so does a read
 * that fails or is slow.
 */
export default async function MembersSettingsPage() {
  const fullLoad = (await headers()).get('rsc') !== '1'
  const { user } = await getDashboardAuthContext()
  const initial = fullLoad && user ? await readOwnRoute(readMembersRoute, '/api/company/members') : null
  return <MembersSettingsContent initial={initial} />
}
