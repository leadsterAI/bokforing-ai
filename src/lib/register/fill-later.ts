import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { todayIsoStockholm } from '@/lib/dates/iso'
import { deriveSwedishVatNumber } from '@/lib/vat/vat-number'
import { answersFromRegister, registerSnapshot } from './answers'
import type { RegisterCompany, RegisterProvider } from './types'

/**
 * bokföring.ai: a company made while the register could not answer is filled
 * in from it once it answers, by the app (Rasmus, 25 Dec: his Leadster AB was
 * made by hand while the register refused the key: "Vårt system ska ju klara
 * ut de här grejerna utan att man behöver fylla i det själv").
 *
 * Such a company has no register snapshot (companies.tic_snapshot), which
 * the way in stores whenever the register answered. A scheduled run
 * (api/register/fill/cron) asks the register for the newest of them first,
 * and fills what the register knows:
 * - the name as registered, where it is the same name ("leadster ab" is
 *   "Leadster AB"); a name of the person's own stays;
 * - the address, where none was given;
 * - säte, F-skatt, moms (with its period and number) and the employer
 *   registration, which are the register's facts, as the way in sets them;
 * and stores the snapshot, so the company is filled once. A number neither
 * register knows is asked again a few times, then left; a register that
 * does not answer costs no try. A number the register holds under another
 * name is left at once and filled with nothing: the person may have typed
 * the wrong number, and another company's F-skatt or moms must never land
 * on theirs. Nothing here logs an org number: an enskild firma's is a
 * personnummer.
 */

/** Companies made this long ago or less are filled in. */
export const FILL_WITHIN_DAYS = 60
/** A number no register knows is asked this many times, then left. */
export const FILL_MAX_TRIES = 24
/** Asked again at most this often. */
export const FILL_RETRY_GAP_MS = 10 * 60_000
/** Register lookups in one run. */
export const FILL_PER_RUN = 10

export interface StoredCompanySettings {
  company_name: string | null
  address_line1: string | null
  postal_code: string | null
  city: string | null
  registered_office: string | null
  f_skatt: boolean | null
  vat_registered: boolean | null
  moms_period: string | null
  vat_number: string | null
  pays_salaries: boolean | null
  employer_registered: boolean | null
  website: string | null
  org_number: string | null
}

/** A company name without case, punctuation, spacing or its form's suffix: "leadster ab" and "Leadster AB" are one. */
export function nameKey(name: string | null | undefined): string {
  return (name ?? '')
    .normalize('NFKC')
    .toLocaleLowerCase('sv-SE')
    .replace(/[.,'"()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\s+(ab|aktiebolag|hb|kb|handelsbolag|ek för|ekonomisk förening)$/u, '')
    .trim()
}

/** What the register fills in the stored settings: only what differs, by the rules above. */
export function fillPatch(stored: StoredCompanySettings, company: RegisterCompany, today: string): Partial<StoredCompanySettings> {
  const { settings } = answersFromRegister(company, today)
  const patch: Partial<StoredCompanySettings> = {}
  const set = <K extends keyof StoredCompanySettings>(key: K, value: StoredCompanySettings[K] | undefined) => {
    if (value === undefined || value === stored[key]) return
    patch[key] = value
  }
  if (settings.company_name && nameKey(stored.company_name) === nameKey(settings.company_name)) set('company_name', settings.company_name)
  if (!stored.address_line1?.trim() && !stored.postal_code?.trim() && !stored.city?.trim()) {
    set('address_line1', settings.address_line1 ?? null)
    set('postal_code', settings.postal_code ?? null)
    set('city', settings.city ?? null)
  }
  if (settings.registered_office) set('registered_office', settings.registered_office)
  if (typeof settings.f_skatt === 'boolean') set('f_skatt', settings.f_skatt)
  if (typeof settings.vat_registered === 'boolean') {
    set('vat_registered', settings.vat_registered)
    if (settings.vat_registered) {
      if (!stored.moms_period) set('moms_period', settings.moms_period ?? 'quarterly')
      if (!stored.vat_number) set('vat_number', deriveSwedishVatNumber(stored.org_number ?? company.orgNumber) ?? undefined)
    }
  }
  if (typeof settings.employer_registered === 'boolean') {
    set('employer_registered', settings.employer_registered)
    set('pays_salaries', settings.employer_registered)
  }
  if (settings.website && !stored.website?.trim()) set('website', settings.website)
  return patch
}

const SETTINGS_COLUMNS =
  'company_id, company_name, address_line1, postal_code, city, registered_office, f_skatt, vat_registered, moms_period, vat_number, pays_salaries, employer_registered, website, org_number, register_fill_tried_at, register_fill_attempts, register_filled_at'

type SettingsRow = StoredCompanySettings & {
  company_id: string
  register_fill_tried_at: string | null
  register_fill_attempts: number | null
  register_filled_at: string | null
}

export interface FillRun {
  asked: number
  filled: number
  notKnown: number
  /** The register holds the number under another name: left, never filled. */
  otherName: number
  unanswered: number
  failed: number
}

/** One run: the newest companies without a register snapshot, asked of the register, filled where it answers. */
export async function fillCompaniesFromRegister(
  service: SupabaseClient,
  provider: RegisterProvider,
  opts: { now?: Date; deadline?: number; perRun?: number } = {},
): Promise<FillRun> {
  const now = opts.now ?? new Date()
  const run: FillRun = { asked: 0, filled: 0, notKnown: 0, otherName: 0, unanswered: 0, failed: 0 }
  const since = new Date(now.getTime() - FILL_WITHIN_DAYS * 86_400_000).toISOString()
  const { data: companies, error } = await service
    .from('companies')
    .select('id, name, org_number, created_at')
    .is('tic_snapshot', null)
    .is('archived_at', null)
    .not('org_number', 'is', null)
    .gte('created_at', since)
    .order('created_at', { ascending: false })
    .limit(100)
  if (error) throw new Error(`register fill: companies read failed (${error.code ?? 'unknown'})`)
  const list = (companies ?? []) as Array<{ id: string; name: string | null; org_number: string | null; created_at: string }>
  if (list.length === 0) return run
  const { data: settingsRows, error: settingsError } = await service
    .from('company_settings')
    .select(SETTINGS_COLUMNS)
    .in('company_id', list.map((c) => c.id))
  if (settingsError) throw new Error(`register fill: settings read failed (${settingsError.code ?? 'unknown'})`)
  const byCompany = new Map(((settingsRows ?? []) as unknown as SettingsRow[]).map((row) => [row.company_id, row]))
  const today = todayIsoStockholm(now)

  for (const company of list) {
    if (run.asked >= (opts.perRun ?? FILL_PER_RUN)) break
    if (opts.deadline && Date.now() > opts.deadline) break
    const stored = byCompany.get(company.id)
    if (!stored || stored.register_filled_at || (stored.register_fill_attempts ?? 0) >= FILL_MAX_TRIES) continue
    if (stored.register_fill_tried_at && now.getTime() - new Date(stored.register_fill_tried_at).getTime() < FILL_RETRY_GAP_MS) continue
    const orgNumber = company.org_number
    if (!orgNumber) continue
    run.asked++
    const answer = await provider.lookup(orgNumber)
    const triedAt = now.toISOString()
    if (answer.status === 'unavailable') {
      // The register did not answer: no try is spent.
      run.unanswered++
      await service.from('company_settings').update({ register_fill_tried_at: triedAt }).eq('company_id', company.id)
      continue
    }
    if (answer.status === 'not_found') {
      run.notKnown++
      await service
        .from('company_settings')
        .update({ register_fill_tried_at: triedAt, register_fill_attempts: (stored.register_fill_attempts ?? 0) + 1 })
        .eq('company_id', company.id)
      continue
    }
    if (nameKey(stored.company_name ?? company.name) !== nameKey(answer.company.name)) {
      run.otherName++
      await service
        .from('company_settings')
        .update({ register_fill_tried_at: triedAt, register_fill_attempts: FILL_MAX_TRIES })
        .eq('company_id', company.id)
      continue
    }
    const ok = await fillOne(service, company, stored, answer.company, today, triedAt)
    if (ok) run.filled++
    else run.failed++
  }
  return run
}

async function fillOne(
  service: SupabaseClient,
  company: { id: string; name: string | null },
  stored: SettingsRow,
  found: RegisterCompany,
  today: string,
  at: string,
): Promise<boolean> {
  const patch = fillPatch(stored, found, today)
  const { error: settingsError } = await service
    .from('company_settings')
    .update({ ...patch, register_filled_at: at, register_fill_tried_at: at, register_fill_attempts: (stored.register_fill_attempts ?? 0) + 1 })
    .eq('company_id', company.id)
  if (settingsError) return false
  const companyPatch: Record<string, unknown> = { tic_snapshot: registerSnapshot(found), tic_snapshot_fetched_at: at }
  // The menu's and the switcher's name follow the settings' when the register's spelling was taken.
  if (patch.company_name && nameKey(company.name) === nameKey(patch.company_name)) companyPatch.name = patch.company_name
  const { error: companyError } = await service.from('companies').update(companyPatch).eq('id', company.id)
  return !companyError
}
