import type { SupabaseClient } from '@supabase/supabase-js'
import type { UserUiState } from '@/types'
import { storedStartPages } from '@/lib/company/start-page'

/** The person's own preferences row, as GET /api/user/preferences reads it. */
export interface StoredPreferenceRow {
  hide_assistant_fab: boolean | null
  auto_logout: boolean | null
  ui_state: unknown
}

/**
 * bokföring.ai: the read of GET /api/user/preferences, moved here unchanged so
 * Ditt konto's page reads the same row on the server for its first picture.
 */
export async function readStoredPreferenceRow(supabase: SupabaseClient, userId: string) {
  return supabase
    .from('user_preferences')
    .select('hide_assistant_fab, auto_logout, ui_state')
    .eq('user_id', userId)
    .maybeSingle<StoredPreferenceRow>()
}

/** The `data` GET /api/user/preferences answers for a row (none: the defaults). */
export function storedPreferencesOf(data: StoredPreferenceRow | null) {
  return {
    hide_assistant_fab: data?.hide_assistant_fab ?? false,
    auto_logout: data?.auto_logout ?? false,
    // Read here so the settings row has one place to ask; written through
    // /api/user/ui-state, where it is stored (lib/ui-state/fab-preference.ts).
    support_fab_hidden: (data?.ui_state as UserUiState | null | undefined)?.support_fab_hidden === true,
    // Startsida per company, for the settings row: written through
    // /api/user/ui-state like support_fab_hidden (lib/company/start-page.ts).
    start_page: storedStartPages((data?.ui_state as UserUiState | null | undefined)?.start_page),
  }
}
