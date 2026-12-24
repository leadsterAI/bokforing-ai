import { AccountSettingsContent, type AccountSeed } from '@/components/settings/sections/AccountSettingsContent'
import { StoredPreferencesSeed } from '@/components/settings/StoredPreferencesSeed'
import { readStoredPreferenceRow, storedPreferencesOf } from '@/lib/user/stored-preferences'
import { getDashboardAuthContext } from '../../request-context'

/**
 * bokföring.ai: the person's name (profiles.full_name), e-mail and stored
 * preferences (Startsida, the assistant button) are read here, so Ditt konto's
 * first picture has its fields and rows filled. A settings page is never kept
 * by the browser, and read in the browser the fields stood empty and greyed
 * and the rows blank on every visit until the page had run. A read that
 * fails leaves the page to read it itself, as before.
 */
export default async function AccountSettingsPage() {
  const { supabase, user } = await getDashboardAuthContext()
  let initial: AccountSeed | null = null
  let preferences: ReturnType<typeof storedPreferencesOf> | null = null
  if (user) {
    const [profile, stored] = await Promise.all([
      supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle(),
      readStoredPreferenceRow(supabase, user.id),
    ])
    // A failed read is not seeded: the page reads it itself, as before.
    if (!profile.error) initial = { email: user.email ?? null, fullName: (profile.data?.full_name as string | null) ?? '' }
    if (!stored.error) preferences = storedPreferencesOf(stored.data)
  }
  return (
    <StoredPreferencesSeed value={preferences}>
      <AccountSettingsContent initial={initial} />
    </StoredPreferencesSeed>
  )
}
