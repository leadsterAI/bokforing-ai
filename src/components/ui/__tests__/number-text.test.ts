import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderInLocale } from '@/tests/i18n-render'
import { Input, type InputProps } from '../input'
import {
  numberFieldIssue,
  numberFieldText,
  numberFieldValue,
  sameNumberValue,
  settledNumberText,
  steppedNumberText,
} from '../number-text'

// A native number field reads what is typed by the browser's language: in an
// English Chrome "349,50" typed into an expense's amount became 34950. The
// field is a text field read by the app's language that hands its caller
// what the native field handed over.
describe('numberFieldValue: what the caller hears for the text typed', () => {
  it('reads a Swedish amount with either mark, spaces grouping', () => {
    expect(numberFieldValue('349,50', ',')).toBe('349.5')
    expect(numberFieldValue('349.50', ',')).toBe('349.5')
    expect(numberFieldValue('1 234,5', ',')).toBe('1234.5')
    expect(numberFieldValue('12', ',')).toBe('12')
    expect(numberFieldValue(',5', ',')).toBe('0.5')
    expect(numberFieldValue('−5', ',')).toBe('-5')
  })

  it('hands the number over while it is being typed', () => {
    expect(numberFieldValue('12,', ',')).toBe('12')
  })

  it('reads an English field with a comma as the decimal when it groups nothing', () => {
    expect(numberFieldValue('12,5', '.')).toBe('12.5')
    expect(numberFieldValue('1,234', '.')).toBe('1234')
    expect(numberFieldValue('349.50', '.')).toBe('349.5')
  })

  it('hands over nothing for text that is no number', () => {
    for (const text of ['', ' ', '-', 'abc', '12,5,3', '1.2.3,4.5']) expect(numberFieldValue(text, ',')).toBe('')
  })
})

describe('numberFieldText: what the field shows for a value set from code', () => {
  it('shows the caller\'s digits with the language\'s mark', () => {
    expect(numberFieldText('349.5', ',')).toBe('349,5')
    expect(numberFieldText('12.50', ',')).toBe('12,50')
    expect(numberFieldText(12.5, ',')).toBe('12,5')
    expect(numberFieldText(12.5, '.')).toBe('12.5')
    expect(numberFieldText(0, ',')).toBe('0')
    expect(numberFieldText(-3.25, ',')).toBe('-3,25')
  })

  it('shows nothing for no number, as a native field does', () => {
    for (const value of [null, undefined, '', 'abc', NaN, Infinity, '0x10', '12,5']) expect(numberFieldText(value, ',')).toBe('')
  })

  it('reads back as the same number', () => {
    for (const value of [349.5, 0.1, 1234567.89, -0.5, 100]) {
      expect(Number(numberFieldValue(numberFieldText(value, ','), ','))).toBe(value)
      expect(Number(numberFieldValue(numberFieldText(value, '.'), '.'))).toBe(value)
    }
  })
})

describe('sameNumberValue', () => {
  it('compares as numbers, empty with empty', () => {
    expect(sameNumberValue('12.5', '12.50')).toBe(true)
    expect(sameNumberValue('', '')).toBe(true)
    expect(sameNumberValue('', '0')).toBe(false)
    expect(sameNumberValue('0', '-0')).toBe(true)
    expect(sameNumberValue('12', '13')).toBe(false)
  })
})

describe('settledNumberText: the text once the field is left', () => {
  it('gives a Swedish number typed with a dot the comma, and leaves the rest', () => {
    expect(settledNumberText('12.5', ',')).toBe('12,5')
    expect(settledNumberText('12,5', ',')).toBe('12,5')
    expect(settledNumberText('1 234,50', ',')).toBe('1 234,50')
    expect(settledNumberText('abc', ',')).toBe('abc')
    expect(settledNumberText('12.5', '.')).toBe('12.5')
  })
})

describe('numberFieldIssue: what refuses a submit, as the native field did', () => {
  it('lets an empty field be (required is the caller\'s)', () => {
    expect(numberFieldIssue('', ',', { min: 1 })).toBeNull()
  })

  it('refuses text that is no number', () => {
    expect(numberFieldIssue('abc', ',', {})).toEqual({ kind: 'invalid' })
  })

  it('holds min and max', () => {
    expect(numberFieldIssue('5', ',', { min: 10 })).toEqual({ kind: 'low', min: 10 })
    expect(numberFieldIssue('150', ',', { max: '100' })).toEqual({ kind: 'high', max: 100 })
    expect(numberFieldIssue('100', ',', { min: 0, max: 100 })).toBeNull()
  })

  it('holds the step, 1 when none is given, counted from min', () => {
    expect(numberFieldIssue('2,5', ',', {})).toEqual({ kind: 'whole' })
    expect(numberFieldIssue('2,5', ',', { step: 'any' })).toBeNull()
    expect(numberFieldIssue('2,505', ',', { step: '0.01' })).toEqual({ kind: 'decimals', places: 2 })
    expect(numberFieldIssue('2,55', ',', { step: '0.1' })).toEqual({ kind: 'decimals', places: 1 })
    expect(numberFieldIssue('2,25', ',', { step: '0.5' })).toEqual({ kind: 'step', step: 0.5 })
    expect(numberFieldIssue('2,50', ',', { step: '0.01' })).toBeNull()
    expect(numberFieldIssue('7,5', ',', { step: 0.5 })).toBeNull()
    expect(numberFieldIssue('0,3', ',', { step: '0.1' })).toBeNull()
    expect(numberFieldIssue('3', ',', { min: 1, step: 2 })).toBeNull()
    expect(numberFieldIssue('2', ',', { min: 1, step: 2 })).toEqual({ kind: 'step', step: 2 })
  })

  it('counts the step in whole units, so large amounts with öre pass as the browser lets them', () => {
    for (const text of ['150 000,30', '1 234 567,89', '111 848,18', '99 999 999,99']) {
      expect(numberFieldIssue(text, ',', { min: 0, step: '0.01' })).toBeNull()
    }
    expect(numberFieldIssue('150 000,305', ',', { min: 0, step: '0.01' })).toEqual({ kind: 'decimals', places: 2 })
  })

  it('counts from the field\'s own value where there is no min, as the browser does', () => {
    // Controlled: React keeps the value attribute equal to the value.
    expect(numberFieldIssue('2,5', ',', { stepFrom: null })).toBeNull()
    // Uncontrolled: from the default the field was given.
    expect(numberFieldIssue('12 345,67', ',', { stepFrom: '12345.67' })).toBeNull()
    expect(numberFieldIssue('12 346,67', ',', { stepFrom: '12345.67' })).toBeNull()
    expect(numberFieldIssue('12 346,5', ',', { stepFrom: '12345.67' })).toEqual({ kind: 'whole' })
    // min wins over the value.
    expect(numberFieldIssue('2,5', ',', { min: 0, stepFrom: null })).toEqual({ kind: 'whole' })
  })
})

describe('steppedNumberText: ArrowUp and ArrowDown', () => {
  it('steps by the step, 1 for any, inside min and max', () => {
    expect(steppedNumberText('5', ',', 1, {})).toBe('6')
    expect(steppedNumberText('2,5', ',', 1, { step: '0.5' })).toBe('3')
    expect(steppedNumberText('12,5', ',', 1, { step: 'any' })).toBe('13,5')
    expect(steppedNumberText('100', ',', 1, { max: 100 })).toBe('100')
    expect(steppedNumberText('0', ',', -1, { min: 0 })).toBe('0')
  })

  it('keeps the decimals clean', () => {
    expect(steppedNumberText('0,2', ',', 1, { step: '0.1' })).toBe('0,3')
    expect(steppedNumberText('0.2', '.', 1, { step: '0.1' })).toBe('0.3')
  })

  it('starts an empty field at min, or 0', () => {
    expect(steppedNumberText('', ',', 1, { min: 1 })).toBe('1')
    expect(steppedNumberText('', ',', 1, {})).toBe('0')
  })
})

const render = (props: InputProps, locale: 'sv' | 'en' = 'sv') => renderInLocale(createElement(Input, props), locale)
const tags = (html: string, name: string) => html.match(new RegExp(`<${name}\\b[^>]*>`, 'g')) ?? []
const attr = (tag: string | undefined, name: string) => tag?.match(new RegExp(`\\s${name}="([^"]*)"`, 'i'))?.[1]

describe('Input type="number" renders a text field', () => {
  it('shows a controlled value with the language\'s mark and the decimal keyboard', () => {
    const [field] = tags(render({ type: 'number', id: 'amount', min: 0, step: '0.01', value: 349.5, onChange: () => {} }), 'input')
    expect(attr(field, 'type')).toBe('text')
    expect(attr(field, 'id')).toBe('amount')
    expect(attr(field, 'value')).toBe('349,5')
    expect(attr(field, 'inputMode')).toBe('decimal')
    expect(attr(field, 'autoComplete')).toBe('off')
    expect(attr(field, 'step')).toBeUndefined()
    const [en] = tags(render({ type: 'number', value: 349.5, onChange: () => {} }, 'en'), 'input')
    expect(attr(en, 'value')).toBe('349.5')
  })

  it('opens the decimal pad where the value cannot be negative, whole numbers too, the full keyboard where it can', () => {
    expect(attr(tags(render({ type: 'number', min: 1, defaultValue: 3 }), 'input')[0], 'inputMode')).toBe('decimal')
    expect(attr(tags(render({ type: 'number', defaultValue: 3 }), 'input')[0], 'inputMode')).toBeUndefined()
    expect(attr(tags(render({ type: 'number', inputMode: 'decimal', defaultValue: 3 }), 'input')[0], 'inputMode')).toBe('decimal')
  })

  it('keeps its name, so react-hook-form and a FormData read find it (the form\'s formdata event hands over the number)', () => {
    const inputs = tags(render({ type: 'number', name: 'next_invoice_number', min: 1, defaultValue: 12.5 }), 'input')
    expect(inputs).toHaveLength(1)
    expect(attr(inputs[0], 'name')).toBe('next_invoice_number')
    expect(attr(inputs[0], 'value')).toBe('12,5')
  })
})
