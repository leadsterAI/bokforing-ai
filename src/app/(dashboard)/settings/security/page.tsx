import { SecuritySettingsContent } from '@/components/settings/sections/SecuritySettingsContent'
import { listDeletedCompanyExports } from '@/lib/company/deleted-company-export'
import { createServiceClient } from '@/lib/supabase/server'
import { getDashboardAuthContext } from '../../request-context'

/**
 * bokföring.ai: the deleted companies whose archive can still be downloaded
 * are read here, so the page's first picture holds their group. A settings
 * page is never kept by the browser (lib/kept-page), and read in the browser
 * the group came after the page was drawn and pushed "Radera konto" down on
 * every visit by a person who has one. As GET /api/account/deleted-companies:
 * the service client (RLS hides archived companies), the person's own
 * memberships; the page passed the same sign-in and MFA gate. A read that
 * fails leaves the group to read on its own, as before.
 */
export default async function SecuritySettingsPage() {
  const { user } = await getDashboardAuthContext()
  const deletedCompanies = user
    ? await listDeletedCompanyExports(createServiceClient(), user.id).catch(() => {
        // Not seeded: the group reads the list itself, and says so there if that fails too.
        return null
      })
    : null
  return <SecuritySettingsContent deletedCompanies={deletedCompanies} />
}
