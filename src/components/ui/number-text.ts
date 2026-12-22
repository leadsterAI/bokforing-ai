import { parseDecimalInputByLanguage, type DecimalMark } from '@/lib/money'

/**
 * `<Input type="number">` as typed text (components/ui/number-field.tsx).
 *
 * A native number field reads what is typed by the browser's own language,
 * not the page's: in an English Chrome "349,50" typed into an amount became
 * 34950, a hundred times the receipt, with nothing on screen but a missing
 * comma. The field is a text field instead, read by the app's language the
 * way the verifikat rows and the invoice rows read theirs
 * (parseDecimalInputByLanguage: in Swedish both marks are decimals, spaces
 * group), and it hands its caller what a native number field hands over, so
 * no caller changes: the number in the form JavaScript writes ("349.5"), or
 * '' when the text is not one number.
 *
 * Pure: the field renders what these return.
 */

export interface NumberFieldLimits {
  min?: number | string
  max?: number | string
  step?: number | string
}

/** The caller's value for the text typed: "349.5" for "349,50", '' when the text is no number. */
export function numberFieldValue(text: string, decimal: DecimalMark): string {
  const n = parseDecimalInputByLanguage(text, decimal)
  return n === null ? '' : String(n)
}

/**
 * What the field shows for a value set from code (a controlled value, a
 * default, react-hook-form's setValue): the caller's own digits with the
 * language's decimal mark, ungrouped, so it reads back as the same number.
 * Empty for a value that is no number, as a native number field shows it.
 */
export function numberFieldText(value: unknown, decimal: DecimalMark): string {
  if (value === null || value === undefined) return ''
  const text = String(value).trim()
  if (text === '' || !Number.isFinite(Number(text)) || /[a-df-z]/i.test(text)) return ''
  // Exponent forms ("1e-7") are left as JavaScript wrote them.
  if (/e/i.test(text)) return text
  return decimal === ',' ? text.replace('.', ',') : text
}

/**
 * What the field shows once it is left: in Swedish a number typed with a
 * dot ("12.5") takes the comma ("12,5"); everything else stays as typed,
 * text that is no number included.
 */
export function settledNumberText(text: string, decimal: DecimalMark): string {
  if (decimal !== ',' || numberFieldValue(text, decimal) === '') return text
  const dots = text.split('.').length - 1
  return dots === 1 && !text.includes(',') ? text.replace('.', ',') : text
}

/** True when the two values are the same number, or both no number at all. */
export function sameNumberValue(a: string, b: string): boolean {
  const x = a.trim() === '' ? NaN : Number(a)
  const y = b.trim() === '' ? NaN : Number(b)
  return Object.is(x, y) || x === y
}

function limit(value: number | string | undefined): number | null {
  if (value === undefined || value === '') return null
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

/** The step a native field would hold the value to: none for "any", 1 when the caller gave none. */
function stepOf(step: number | string | undefined): number | null {
  if (step === 'any') return null
  const n = limit(step)
  return n !== null && n > 0 ? n : 1
}

function decimalsOf(n: number): number {
  const text = String(n)
  if (/e-/i.test(text)) return Number(text.split(/e-/i)[1]) + (text.split('.')[1]?.split(/e/i)[0].length ?? 0)
  return text.split('.')[1]?.length ?? 0
}

export type NumberFieldIssue =
  | { kind: 'invalid' }
  | { kind: 'low'; min: number }
  | { kind: 'high'; max: number }
  | { kind: 'whole' }
  | { kind: 'decimals'; places: number }
  | { kind: 'step'; step: number }

/**
 * Why a native number field would refuse the text at submit, or null: text
 * that is no number, a value under min or over max, or one off the step
 * (counted from min, as the browser counts it). An empty field is the
 * caller's `required` to judge.
 */
export function numberFieldIssue(text: string, decimal: DecimalMark, limits: NumberFieldLimits): NumberFieldIssue | null {
  if (text.trim() === '') return null
  const value = numberFieldValue(text, decimal)
  if (value === '') return { kind: 'invalid' }
  const n = Number(value)
  const min = limit(limits.min)
  const max = limit(limits.max)
  if (min !== null && n < min) return { kind: 'low', min }
  if (max !== null && n > max) return { kind: 'high', max }
  const step = stepOf(limits.step)
  if (step !== null) {
    const units = (n - (min ?? 0)) / step
    if (Math.abs(units - Math.round(units)) > 1e-9) {
      if (step === 1) return { kind: 'whole' }
      // A step of 0.1, 0.01, ... is a number of decimals ("högst två decimaler").
      const places = -Math.log10(step)
      if (step < 1 && Math.abs(places - Math.round(places)) < 1e-9) return { kind: 'decimals', places: Math.round(places) }
      return { kind: 'step', step }
    }
  }
  return null
}

/**
 * ArrowUp or ArrowDown in the field, as in a native number field: one step
 * (1 for "any") up or down from the value, or from min or 0 when the field
 * holds no number, kept inside min and max. The text to show, with the
 * language's decimal mark.
 */
export function steppedNumberText(text: string, decimal: DecimalMark, direction: 1 | -1, limits: NumberFieldLimits): string {
  const step = stepOf(limits.step) ?? 1
  const min = limit(limits.min)
  const max = limit(limits.max)
  const value = numberFieldValue(text, decimal)
  let n = value === '' ? (min ?? 0) : Number(value) + direction * step
  if (min !== null && n < min) n = min
  if (max !== null && n > max) n = max
  // Rounded to the decimals the step and the value carry, so 0.1 + 0.2 reads 0,3.
  const places = Math.min(10, Math.max(decimalsOf(step), value === '' ? 0 : decimalsOf(Number(value))))
  return numberFieldText(String(Number(n.toFixed(places))), decimal)
}
