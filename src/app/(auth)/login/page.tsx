import { Suspense } from 'react'
import { cookies } from 'next/headers'
import { AuthPageSkeleton } from '@/components/auth/AuthPageSkeleton'
import { LOGIN_METHOD_COOKIE, isLoginMethod } from '@/lib/auth/login-method'
import { fetchAuthSettings, type GoTrueAuthSettings } from '@/lib/auth/gotrue-providers'
import { getEmailService } from '@/lib/email/service'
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
  // No mail provider on this installation yet (lib/launch, `mail`): a reset
  // link could not reach anyone, so the reset form says when it opens.
  const mailClosed = !(await getEmailService().then((svc) => svc.isConfigured()).catch(() => false)) // unreadable mail settings read as no mail: the reset form says so instead of promising a link

  return (
    <Suspense fallback={<AuthPageSkeleton />}>
      <LoginClient
        initialMethod={isLoginMethod(stored) ? stored : null}
        authSettings={authSettings}
        canUseSaml={!!(process.env.NEXT_PUBLIC_SSO_DOMAIN || process.env.NEXT_PUBLIC_SSO_PROVIDER_ID)}
        mailClosed={mailClosed}
      />
    </Suspense>
  )
}
