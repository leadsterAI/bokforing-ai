import { TaxSettingsContent, type TaxRegistrySeed } from '@/components/settings/sections/TaxSettingsContent'
import { plannedLegalFormOfSnapshot } from '@/lib/company-lookup/entity-type-map'
import { registryRegistrationsOf } from '@/lib/company/registry-registrations'
import { getDashboardAuthContext, getDashboardCompanyId } from '../../request-context'

/**
 * bokföring.ai: the company's registry snapshot (companies.tic_snapshot) is
 * read here, so the page's first picture shows F-skatt and moms as the
 * register's facts. Read in the browser after the form was drawn, both rows
 * stood as switches and then turned into "Ja · Enligt bolagsuppgifterna" on
 * every visit, for every company the way in filled from the register. Only
 * the two small answers travel, not the snapshot. A read that fails leaves
 * the page to read it itself, as before.
 */
export default async function TaxSettingsPage() {
  const [{ supabase, user }, companyId] = await Promise.all([getDashboardAuthContext(), getDashboardCompanyId()])
  let registry: TaxRegistrySeed | null = null
  if (user && companyId) {
    const { data, error } = await supabase
      .from('companies')
      .select('tic_snapshot, tic_snapshot_fetched_at')
      .eq('id', companyId)
      .maybeSingle()
    // A failed read is not seeded: the page reads the snapshot itself, as before.
    if (!error) {
      registry = {
        formLabel: plannedLegalFormOfSnapshot(data?.tic_snapshot)?.label ?? null,
        registrations: registryRegistrationsOf(data?.tic_snapshot, (data?.tic_snapshot_fetched_at as string | null) ?? null),
      }
    }
  }
  return <TaxSettingsContent initialRegistry={registry} />
}
