import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { cookies, headers } from 'next/headers'
import QuickStart from '@/components/onboarding/quick/QuickStart'
import { pageFiles } from '@/lib/navigation/page-files'
import { CSP_NONCE_HEADER } from '@/lib/security/csp'
import { registerConfigured } from '@/lib/register/provider'
import { readViewCookie, VIEW_COOKIE } from '@/components/onboarding/quick/quickstart-draft'
import { SessionTimeoutController } from '@/components/auth/SessionTimeoutController'

export const dynamic = 'force-dynamic'

/**
 * Add-another-company: the same one-screen way in as a first company
 * (QuickStart, mode 'add': Tillbaka leads back to the app, no sign-out).
 */
export default async function NewCompanyPage() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    redirect('/login')
  }

  // Deterministic personal-team attachment (WL-08): ensure_user_team returns
  // the user's PERSONAL team (creating one if missing). The previous bare
  // `.limit(1)` membership pick could hand a consultant's new private company
  // to their byrå team; byrå client creation binds its team explicitly via
  // /companies/new-client instead.
  const { data: teamId } = await supabase.rpc('ensure_user_team')
  if (!teamId) {
    redirect('/login')
  }

  // Our own way in, as for a first company: one question, one screen, Hem.
  return (
    <div className="min-h-dvh bg-background">
      <SessionTimeoutController />
      <QuickStart
        teamId={teamId}
        owner={user.id}
        registerReady={registerConfigured()}
        backHref="/"
        mode="add"
        resume={readViewCookie((await cookies()).get(VIEW_COOKIE)?.value)}
        nonce={(await headers()).get(CSP_NONCE_HEADER) ?? undefined}
        // Hem's files, in case this tab has not loaded them (opened on its own).
        prefetch={pageFiles('/(dashboard)/page')}
      />
    </div>
  )
}
