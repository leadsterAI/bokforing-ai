import { describe, it, expect } from 'vitest'
import { rotRutValidationMessages } from '../rot-rut-validation'
import { getErrorMessage } from '../get-error-message'

const CODE = 'INVOICE_CREATE_ROT_RUT_VALIDATION'

describe('rotRutValidationMessages', () => {
  it('says the rules the claim broke, in the validator\'s words', () => {
    const messages = rotRutValidationMessages(CODE, {
      errors: ['Fastighetsbeteckning krävs för ROT-avdrag.', ' Välj arbetstyp för ROT/RUT-raden. '],
      warnings: [],
    })
    expect(messages).toEqual({
      message_sv: 'Fastighetsbeteckning krävs för ROT-avdrag. Välj arbetstyp för ROT/RUT-raden.',
      message_en: 'The tax reduction failed validation: Fastighetsbeteckning krävs för ROT-avdrag. Välj arbetstyp för ROT/RUT-raden.',
    })
  })

  it('leaves the registry sentence when the refusal names no rule', () => {
    expect(rotRutValidationMessages(CODE, { errors: [] })).toBeNull()
    expect(rotRutValidationMessages(CODE, { errors: ['', 3] })).toBeNull()
    expect(rotRutValidationMessages(CODE, undefined)).toBeNull()
    expect(rotRutValidationMessages('SI_CREATE_INVALID_INPUT', { errors: ['x'] })).toBeNull()
  })

  it('reaches the toast through getErrorMessage', () => {
    const error = { error: { code: CODE, message: 'x', details: { errors: ['Personnummer krävs för ROT/RUT-avdrag.'] } } }
    expect(getErrorMessage(error, { locale: 'sv', context: 'invoice', statusCode: 400 })).toBe('Personnummer krävs för ROT/RUT-avdrag.')
    expect(getErrorMessage(error, { locale: 'en', context: 'invoice', statusCode: 400 })).toBe(
      'The tax reduction failed validation: Personnummer krävs för ROT/RUT-avdrag.',
    )
  })
})
