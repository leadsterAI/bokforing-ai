import type { EntityType } from '@/types'
import { companyLaw, creatableEntityTypes, usesPersonnummerAsOrgNumber } from '@/lib/company/entity-type'
import { swedishNumberKind } from '@/lib/invariants/org-number'
import { readOrgFieldText } from '@/lib/onboarding-journey/org-number-hint'

/**
 * What the way in's one field reads from what is typed in it: a number or a
 * name, whether a number is whole yet, the form a number settles by itself.
 */

/** Bolagsverket's group number 5, the first digit of every aktiebolag's number (556…, 559…). */
const isAktiebolagGroup = (orgKey: string) => orgKey.startsWith('5')

/** A form under aktiebolagslagen: the one form a group-5 number belongs to. */
const isUnderAbl = (form: EntityType) => companyLaw(form) === 'ABL'

/** The form a number settles by itself: a personnummer is an enskild firma, a 55/56 number an aktiebolag. */
export function formFromNumber(key: string): EntityType | null {
  const creatable = creatableEntityTypes()
  if (swedishNumberKind(key) === 'person') return creatable.find(usesPersonnummerAsOrgNumber) ?? null
  if (isAktiebolagGroup(key)) return creatable.find(isUnderAbl) ?? null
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

/**
 * The field's text read as a number: a typographic dash (an en dash from a
 * PDF, a phone's minus) as the hyphen it stands for, a momsnummer as the
 * org number it is built from. Only for a text that is a number: a name keeps
 * its own dashes.
 */
export function numberText(raw: string): string {
  return withoutVatShape(readOrgFieldText(raw.trim()))
}

/** Digits (with spaces, hyphens of any kind or a plus) rather than a name. */
export function looksLikeNumber(raw: string): boolean {
  const value = numberText(raw)
  return /^[\d\s+-]+$/.test(value) && value.replace(/\D/g, '').length > 0
}

/**
 * The forms an org number allows, of those that can be created here: a
 * personnummer only the form whose number is the owner's (an enskild firma),
 * a number starting with 5 only an aktiebolag, another legal person's only
 * the other forms (föreningar). Null without a number: any form.
 */
export function formsForNumber(key: string | null | undefined): EntityType[] | null {
  if (!key) return null
  const kind = swedishNumberKind(key)
  const creatable = creatableEntityTypes()
  if (kind === 'person') return creatable.filter(usesPersonnummerAsOrgNumber)
  if (kind !== 'legal_person') return null
  if (isAktiebolagGroup(key)) return creatable.filter(isUnderAbl)
  return creatable.filter((f) => !isUnderAbl(f) && !usesPersonnummerAsOrgNumber(f))
}
