import { ReferenceDataSeed } from '@/components/providers/ReferenceDataSeed'
import { TemplatesSettingsContent } from '@/components/settings/sections/TemplatesSettingsContent'
import { listCompanyBookingTemplates, listCompanyCounterpartyTemplates } from '@/lib/bookkeeping/template-lists'
import { getDashboardAuthContext, getDashboardCompanyId } from '../../request-context'

/**
 * bokföring.ai: both lists are read here and handed to their panels, so the
 * page's first picture is the page itself. A settings page is never kept by
 * the browser (lib/kept-page), so every visit and every reload drew a few
 * waiting rows and then the list, which pushed the rest down. A read that
 * fails leaves its panel to read on its own, as before.
 */
/** The most counterparty templates the page's first picture carries. */
const SEEDED_COUNTERPARTY_LIMIT = 500

export default async function TemplatesSettingsPage() {
  const [{ supabase, user }, companyId] = await Promise.all([getDashboardAuthContext(), getDashboardCompanyId()])
  const [booking, counterparty] =
    user && companyId
      ? await Promise.all([
          listCompanyBookingTemplates(supabase, companyId).catch(() => {
            // The skattekonto lookup throws when it fails: not seeded, the panel reads the list itself.
            return null
          }),
          listCompanyCounterpartyTemplates(supabase, companyId).catch(() => {
            // Not seeded: the panel reads the list itself and says so there if that fails too.
            return null
          }),
        ])
      : [null, null]
  return (
    <ReferenceDataSeed companyId={companyId} bookingTemplates={booking?.kind === 'listed' ? booking.templates : undefined}>
      {/* A long list is left to the panel's own read: every row would ride in the page's HTML. */}
      <TemplatesSettingsContent counterpartyTemplates={counterparty && counterparty.length <= SEEDED_COUNTERPARTY_LIMIT ? counterparty : null} />
    </ReferenceDataSeed>
  )
}
