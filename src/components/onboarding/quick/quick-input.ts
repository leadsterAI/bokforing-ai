import type { EntityType } from '@/types'
import { creatableEntityTypes, usesPersonnummerAsOrgNumber } from '@/lib/company/entity-type'
import { swedishNumberKind } from '@/lib/invariants/org-number'

/**
 * What the way in's one field reads from what is typed in it: a number or a
 * name, whether a number is whole yet, the form a number settles by itself.
 */

/** The form a number settles by itself: a personnummer is an enskild firma, a 55/56 number an aktiebolag. */
export function formFromNumber(key: string): EntityType | null {
  const creatable = creatableEntityTypes()
  if (swedishNumberKind(key) === 'person') return creatable.find(usesPersonnummerAsOrgNumber) ?? null
  if (/^5[0-9]/.test(key) && creatable.includes('aktiebolag')) return 'aktiebolag'
  return null
}

/** True while the field could still be the start of a 12-digit number (19900909123 on its way to 199009091233). */
export function mayGrowLonger(raw: string): boolean {
  const digits = raw.replace(/\D/g, '')
  return digits.length === 10 && /^(16|18|19|20)/.test(digits) && !/^\d{6}-\d{4}$/.test(raw.trim())
}

/** A momsregistreringsnummer (SE + the number + 01) read as the number it is built from. */
export function withoutVatShape(raw: string): string {
  const compact = raw.replace(/[\s-]/g, '')
  return /^SE\d{10}01$/i.test(compact) ? compact.slice(2, 12) : raw
}

/** Digits (with spaces, hyphens or a plus) rather than a name. */
export function looksLikeNumber(raw: string): boolean {
  const value = withoutVatShape(raw.trim())
  return /^[\d\s+-]+$/.test(value) && value.replace(/\D/g, '').length > 0
}
