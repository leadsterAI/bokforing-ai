'use client'

import type { ReactNode } from 'react'
import { StoredPreferencesSeedContext, type StoredPreferences } from '@/components/settings/use-stored-preference'

/** bokföring.ai: hands the preferences a page read on the server to its rows (useStoredPreference). */
export function StoredPreferencesSeed({ value, children }: { value: StoredPreferences | null; children: ReactNode }) {
  return <StoredPreferencesSeedContext.Provider value={value}>{children}</StoredPreferencesSeedContext.Provider>
}
