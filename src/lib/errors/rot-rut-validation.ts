// Pure module (no imports): the sentences for a refused skattereduktion.

/**
 * INVOICE_CREATE_ROT_RUT_VALIDATION carries the validator's own sentences in
 * details.errors (lib/bookkeeping/rot-rut-rules.ts and the customer card
 * check in lib/invoices/build-invoice-write.ts, Swedish, one per rule broken:
 * "Fastighetsbeteckning krävs för ROT-avdrag."). The registry's one sentence
 * asked the person to check the personnummer, the property and every
 * deduction row when only one of them was wrong; these say which. Null when
 * the refusal names none, so the registry's sentence stands.
 */
export function rotRutValidationMessages(code: unknown, details: unknown): { message_sv: string; message_en: string } | null {
  if (code !== 'INVOICE_CREATE_ROT_RUT_VALIDATION') return null
  const errors = (details as { errors?: unknown } | null | undefined)?.errors
  if (!Array.isArray(errors)) return null
  const reasons = errors.flatMap((error) => (typeof error === 'string' && error.trim() ? [error.trim()] : []))
  if (reasons.length === 0) return null
  const sv = reasons.join(' ')
  return { message_sv: sv, message_en: `The tax reduction failed validation: ${sv}` }
}
