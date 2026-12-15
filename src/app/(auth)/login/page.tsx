import { Suspense } from 'react'
import { cookies } from 'next/headers'
import { AuthPageSkeleton } from '@/components/auth/AuthPageSkeleton'
import { LOGIN_METHOD_COOKIE, isLoginMethod } from '@/lib/auth/login-method'
import { fetchAuthSettings, type GoTrueAuthSettings } from '@/lib/auth/gotrue-providers'
import { LoginClient } from './login-client'

// Server component: reads the method-hint cookie so the panel opens in the
// state the user last logged in with, rendered correctly on the first paint.
// The Suspense wrapper is still required because the client component uses
// useSearchParams(), which forces dynamic rendering in Next.js 16.
export default async function LoginPage() {
  const cookieStore = await cookies()
  const stored = cookieStore.get(LOGIN_METHOD_COOKIE)?.value

  // Fetch auth settings from GoTrue: enabled providers, password login,
  // and registration status. Lightweight GET, cached for 60 seconds.
  const authSettings: GoTrueAuthSettings = await fetchAuthSettings()

  return (
    <Suspense fallback={<AuthPageSkeleton />}>
      <LoginClient
        initialMethod={isLoginMethod(stored) ? stored : null}
        authSettings={authSettings}
        canUseSaml={!!(process.env.NEXT_PUBLIC_SSO_DOMAIN || process.env.NEXT_PUBLIC_SSO_PROVIDER_ID)}
        // The hidden preview (BF_PREVIEW_DEMO_LOGIN=1) cannot send sign-in mail or run BankID, so its
        // login page leads with one button into the demo company (/api/auth/demo-login).
        demoLogin={process.env.BF_PREVIEW_DEMO_LOGIN === '1'}
      />
    </Suspense>
  )
}
