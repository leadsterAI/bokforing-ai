import type { SupabaseClient } from '@supabase/supabase-js'
import { UUID_RE } from '@/lib/invariants/uuid'
import { libraryLinesForSkattekonto, libraryLinesTouchSkattekonto } from '@/lib/bookkeeping/template-library'
import { resolveSkattekontoAccount } from '@/lib/skatteverket/skattekonto-account'
import { fetchAllRows } from '@/lib/supabase/fetch-all'
import type { BookingTemplateWithUsage } from '@/lib/reference-data/fetchers'
import type { BookingTemplateLibrary, CategorizationTemplate } from '@/types'

/**
 * The template lists Inställningar › Bokföringsmallar shows, read the one
 * way for their API routes (GET /api/settings/booking-templates and
 * /api/settings/counterparty-templates) and for the page itself, which hands
 * them to its panels with the first picture (bokföring.ai: a settings page is
 * never kept by the browser, so a reload drew four waiting rows and then
 * the list).
 */

export type CompanyBookingTemplates =
  | { kind: 'listed'; templates: BookingTemplateWithUsage[] }
  | { kind: 'invalid_company' }
  | { kind: 'failed'; error: unknown }

/**
 * Every booking template the selected company sees: the system ones, its own
 * and its team's, each with when the company last used it and whether it hid
 * it. Most recently used first, the never used ones by category and name.
 */
export async function listCompanyBookingTemplates(supabase: SupabaseClient, companyId: string): Promise<CompanyBookingTemplates> {
  // Resolve the team this company belongs to (if any) so team-shared
  // templates stay visible while this company is selected.
  // read-error-ignored: a failed read lists the system and company templates without the team's, as the route always has.
  const { data: company } = await supabase
    .from('companies')
    .select('team_id')
    .eq('id', companyId)
    .maybeSingle()
  const teamId = (company as { team_id: string | null } | null)?.team_id ?? null

  // The scope below builds a PostgREST .or() filter by string interpolation.
  // Both ids are server-derived (companyId from membership, teamId from a DB
  // column), but assert their shape before interpolating them.
  if (!UUID_RE.test(companyId)) return { kind: 'invalid_company' }

  // Scope to the SELECTED company: system + this company + this company's team.
  // RLS (btl_select) is membership-wide: it returns templates from *every*
  // company the user belongs to: so the active-company narrowing must happen
  // here (mirrors counterparty-templates). Without this, a user who owns
  // several companies sees all of their templates merged.
  const scope = [
    'is_system.eq.true',
    `company_id.eq.${companyId}`,
    ...(teamId && UUID_RE.test(teamId) ? [`team_id.eq.${teamId}`] : []),
  ].join(',')

  const [templatesRes, usageRes, hiddenRes] = await Promise.all([
    supabase
      .from('booking_template_library')
      .select('*')
      .eq('is_active', true)
      .or(scope)
      .order('category')
      .order('name'),
    supabase
      .from('booking_template_usage')
      .select('template_id, last_used_at')
      .eq('company_id', companyId),
    supabase
      .from('booking_template_hidden')
      .select('template_id')
      .eq('company_id', companyId),
  ])

  if (templatesRes.error) return { kind: 'failed', error: templatesRes.error }
  // usage lookup failing is non-fatal: we just fall back to default ordering
  const usageByTemplate = new Map<string, string>()
  if (!usageRes.error && usageRes.data) {
    for (const row of usageRes.data as Array<{ template_id: string; last_used_at: string }>) {
      usageByTemplate.set(row.template_id, row.last_used_at)
    }
  }

  // hidden lookup failing is also non-fatal: falling back to "nothing
  // hidden" shows extra templates, which is the safe direction.
  const hiddenIds = new Set<string>()
  if (!hiddenRes.error && hiddenRes.data) {
    for (const row of hiddenRes.data as Array<{ template_id: string }>) {
      hiddenIds.add(row.template_id)
    }
  }

  const templates = (templatesRes.data ?? []) as BookingTemplateLibrary[]
  // System templates name the skattekonto as 1630; a company that runs it
  // on 2012 (an enskild firma, PH 175) gets them on 2012, so every client
  // that applies one books where the skattekonto guards look.
  const skattekontoAccount = templates.some((t) => t.is_system && libraryLinesTouchSkattekonto(t.lines))
    ? await resolveSkattekontoAccount(supabase, companyId)
    : undefined
  const decorated: BookingTemplateWithUsage[] = templates.map((t) => ({
    ...t,
    ...(t.is_system && Array.isArray(t.lines) ? { lines: libraryLinesForSkattekonto(t.lines, skattekontoAccount) } : {}),
    last_used_at: usageByTemplate.get(t.id) ?? null,
    is_hidden: hiddenIds.has(t.id),
  }))

  // Stable-sort: templates with last_used_at come first (most-recent first).
  // Templates without usage keep their category/name order from the query.
  // ISO 8601 timestamps are fixed-width ASCII: plain relational comparison
  // is correct and avoids any locale-dependent behaviour from localeCompare.
  decorated.sort((a, b) => {
    const aUsed = a.last_used_at
    const bUsed = b.last_used_at
    if (aUsed && bUsed) {
      if (bUsed > aUsed) return -1
      if (bUsed < aUsed) return 1
      return 0
    }
    if (aUsed) return -1
    if (bUsed) return 1
    return 0
  })

  return { kind: 'listed', templates: decorated }
}

/**
 * The company's active counterparty templates, the most used first. Paged: one
 * company holds more than PostgREST's 1,000-row page, and id breaks
 * occurrence_count ties so the pages never overlap or skip. Throws when the
 * read fails.
 */
export function listCompanyCounterpartyTemplates(supabase: SupabaseClient, companyId: string): Promise<CategorizationTemplate[]> {
  return fetchAllRows<CategorizationTemplate>(({ from, to }) =>
    supabase
      .from('categorization_templates')
      .select('*')
      .eq('company_id', companyId)
      .eq('is_active', true)
      .order('occurrence_count', { ascending: false })
      .order('id')
      .range(from, to),
  )
}
