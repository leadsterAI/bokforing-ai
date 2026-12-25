import { describe, expect, it } from 'vitest'
import { notFound, redirect } from 'next/navigation'
import { isNextRedirect } from '../next-redirect'

function thrownBy(run: () => unknown): unknown {
  try {
    run()
  } catch (err) {
    return err
  }
  return null
}

describe('isNextRedirect', () => {
  it("knows Next's own redirect error", () => {
    expect(isNextRedirect(thrownBy(() => redirect('/')))).toBe(true)
    expect(isNextRedirect(thrownBy(() => redirect('/onboarding?x=1')))).toBe(true)
  })

  it('takes nothing else for one', () => {
    expect(isNextRedirect(thrownBy(() => notFound()))).toBe(false)
    expect(isNextRedirect(new Error('NEXT_REDIRECT'))).toBe(false)
    expect(isNextRedirect({ digest: 42 })).toBe(false)
    expect(isNextRedirect(null)).toBe(false)
    expect(isNextRedirect('NEXT_REDIRECT;push;/;307;')).toBe(false)
  })
})
