import fs from 'node:fs'
import path from 'node:path'
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/**
 * GET /api/auth/demo-login: one-click sign-in for the local copy.
 *
 * Signs in as the company that npm run local:up seeded (its login is in
 * .local/state.json) and sends the browser to the portal. It only answers
 * outside production and only against a local Supabase, so it can never sign
 * anyone in on a real deployment.
 */
function isLocal(): boolean {
  if (process.env.NODE_ENV === 'production') return false
  try {
    const host = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').hostname
    return host === 'localhost' || host === '127.0.0.1' || host === '[::1]'
  } catch {
    // No or a malformed Supabase address: not a local stack, so no demo sign-in.
    return false
  }
}

function seededLogin(): { email: string; password: string } | null {
  try {
    const state = JSON.parse(fs.readFileSync(path.join(process.cwd(), '.local', 'state.json'), 'utf8'))
    return state.email && state.password ? { email: state.email, password: state.password } : null
  } catch {
    // No seeded local stack (.local/state.json): the route answers that there is no demo account.
    return null
  }
}

export async function GET(request: Request) {
  if (!isLocal()) return new NextResponse('Not found', { status: 404 })
  const login = seededLogin()
  if (!login) return new NextResponse('Run npm run local:up first', { status: 503 })

  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword(login)
  if (error) return new NextResponse(`Demo sign-in failed: ${error.message}`, { status: 500 })

  const next = new URL(request.url).searchParams.get('next')
  const target = next && next.startsWith('/') && !next.startsWith('//') ? next : '/'
  // Behind a proxy request.url names the local port, so the public app address leads the way back.
  return NextResponse.redirect(new URL(target, process.env.NEXT_PUBLIC_APP_URL || request.url), { status: 303 })
}
