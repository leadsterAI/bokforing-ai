/**
 * bokföring.ai: whether `err` is what a server action's redirect() rejects
 * its caller's promise with (Next's NEXT_REDIRECT digest, the same test as
 * Next's own isRedirectError, which is not public). The router is already
 * moving to the redirect's address with the page the action's answer
 * carried, so the caller has nothing to show: no error, no state to set.
 */
export function isNextRedirect(err: unknown): boolean {
  if (typeof err !== 'object' || err === null || !('digest' in err)) return false
  const digest = (err as { digest?: unknown }).digest
  return typeof digest === 'string' && digest.startsWith('NEXT_REDIRECT;')
}
