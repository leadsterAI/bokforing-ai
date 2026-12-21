import type { EntityType } from '@/types'
import { isEntityTypeCreatable } from '@/lib/company/entity-type'

/** SCB's legal form codes (Juridisk form) that name a form this app sets up. Leadster carries the same codes. */
const FORM_BY_SCB_CODE: Record<string, EntityType> = {
  '10': 'enskild_firma',
  '41': 'aktiebolag',
  '42': 'aktiebolag',
  '43': 'aktiebolag',
  '49': 'aktiebolag',
  '51': 'ekonomisk_forening',
  '53': 'bostadsrattsforening',
  '61': 'ideell_forening',
}

/** The form a legal form code names, when this deployment can set it up; null otherwise. */
export function formFromScbCode(code: string | null | undefined): EntityType | null {
  const form = code ? (FORM_BY_SCB_CODE[code.trim().replace(/^0+(?=\d)/, '')] ?? null) : null
  return form && isEntityTypeCreatable(form) ? form : null
}
