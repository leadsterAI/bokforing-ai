import { redirect } from 'next/navigation'

/**
 * The previous wording of the terms belonged to the project this app was
 * built from and named its company. Bokföring.ai has no customers on an
 * earlier version, so the address only leads to the terms that apply.
 * It stays in LEGAL_DOCUMENTS.terms.previousVersionPaths, so it is public.
 */
export default function PreviousTermsPage() {
  redirect('/terms')
}
