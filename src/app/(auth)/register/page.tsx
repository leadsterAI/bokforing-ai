import { Suspense } from 'react'
import { AuthPageSkeleton } from '@/components/auth/AuthPageSkeleton'
import { PrefetchPageFiles } from '@/components/system/PrefetchPageFiles'
import { fetchAuthSettings, type GoTrueAuthSettings } from '@/lib/auth/gotrue-providers'
import { RegisterClient } from './register-client'

export default async function RegisterPage() {
  const authSettings: GoTrueAuthSettings = await fetchAuthSettings()

  // A new account goes on to the way in: its files come in while the person
  // types, so Skapa konto waits only for the account and the page's data.
  return (
    <>
      <PrefetchPageFiles page="/(onboarding)/onboarding/page" />
      <Suspense fallback={<AuthPageSkeleton />}>
        <RegisterClient authSettings={authSettings} />
      </Suspense>
    </>
  )
}
