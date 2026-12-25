import { Suspense } from 'react'
import { AuthPageSkeleton } from '@/components/auth/AuthPageSkeleton'
import { PrefetchWhenIdle } from '@/components/system/PrefetchWhenIdle'
import { fetchAuthSettings, type GoTrueAuthSettings } from '@/lib/auth/gotrue-providers'
import { pageFiles } from '@/lib/navigation/page-files'
import { RegisterClient } from './register-client'

export default async function RegisterPage() {
  const authSettings: GoTrueAuthSettings = await fetchAuthSettings()

  return (
    <Suspense fallback={<AuthPageSkeleton />}>
      <RegisterClient authSettings={authSettings} />
      {/* bokföring.ai: the way in's first question comes next, and its files
          were fetched only once the account was made (production, 25 Dec:
          after its page's answer, before the question showed). Fetched while
          the person types, as the question fetches Hem's. */}
      <PrefetchWhenIdle files={pageFiles('/(onboarding)/onboarding/page')} />
    </Suspense>
  )
}
