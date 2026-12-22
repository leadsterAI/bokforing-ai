'use client'

import * as React from 'react'
import { useLocale, useTranslations } from 'next-intl'
import type { DecimalMark } from '@/lib/money'
import { retargetEvent } from './typed-date'
import {
  numberFieldIssue,
  numberFieldText,
  numberFieldValue,
  sameNumberValue,
  settledNumberText,
  steppedNumberText,
  type NumberFieldIssue,
} from './number-text'

export type NumberFieldProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'>

/**
 * `<Input type="number">` and `<SettingsInput type="number">` (number-text.ts
 * says why): a text field that shows what is typed, read by the app's
 * language, and hands its caller what a native number field hands over.
 *
 * - Controlled (`value` + `onChange`): the caller hears "349.5" while the
 *   field shows "349,50"; a new value from the caller replaces the text.
 * - Uncontrolled callers, react-hook-form's `register()` among them, are
 *   handed a stand-in for the field whose `value` is the number ("349.5")
 *   and whose writes (setValue, reset) show with the language's mark, so
 *   `valueAsNumber` and `setValueAs` read as before. Its methods (focus,
 *   select) are the field's own.
 * - A form read with FormData (or posted) finds the number under the
 *   field's name: the form's formdata event puts it in place of the text.
 * - min, max and step refuse a submit as the native field did, in the app's
 *   words; ArrowUp and ArrowDown step. The mouse wheel never changes it.
 */
export const NumberField = React.forwardRef<HTMLInputElement, NumberFieldProps>(function NumberField(
  { value, defaultValue, onChange, onBlur, onKeyDown, min, max, step, inputMode, disabled, ...props },
  ref,
) {
  const t = useTranslations('common')
  const decimal: DecimalMark = useLocale().startsWith('sv') ? ',' : '.'
  const fieldRef = React.useRef<HTMLInputElement | null>(null)
  const controlled = value !== undefined
  const current = controlled && value !== null ? String(value) : ''
  // A controlled field shows the text being typed while the caller holds the
  // number it heard (`base`); a new value from the caller replaces it.
  const [draft, setDraft] = React.useState<{ text: string; base: string } | null>(null)
  const typing = controlled && draft !== null && sameNumberValue(draft.base, current) ? draft.text : null
  // A controlled field without min is never off its step (React keeps the
  // value attribute, where a native field counts from, equal to the value).
  const limits = { min, max, step, stepFrom: controlled ? null : (defaultValue as number | string | undefined) }

  // The stand-in reads these at call time: it is made once per field.
  const live = React.useRef({ decimal })
  live.current = { decimal }
  const standInRef = React.useRef<{ node: HTMLInputElement; proxy: HTMLInputElement } | null>(null)
  const standIn = (node: HTMLInputElement): HTMLInputElement => {
    if (standInRef.current?.node === node) return standInRef.current.proxy
    const proxy = new Proxy(node, {
      get(target, key) {
        if (key === 'value') return numberFieldValue(target.value, live.current.decimal)
        if (key === 'valueAsNumber') {
          const v = numberFieldValue(target.value, live.current.decimal)
          return v === '' ? NaN : Number(v)
        }
        if (key === 'type') return 'number'
        const v: unknown = Reflect.get(target, key, target)
        return typeof v === 'function' ? (v as (...args: unknown[]) => unknown).bind(target) : v
      },
      set(target, key, v) {
        if (key === 'value') {
          // react-hook-form's setValue and reset write the field directly.
          target.value = numberFieldText(v, live.current.decimal)
          return true
        }
        return Reflect.set(target, key, v, target)
      },
    })
    standInRef.current = { node, proxy }
    return proxy
  }

  const setRefs = React.useCallback(
    (node: HTMLInputElement | null) => {
      fieldRef.current = node
      const handed = node ? standIn(node) : null
      if (typeof ref === 'function') ref(handed)
      else if (ref) ref.current = handed
    },
    // standIn reads only refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ref],
  )

  const issueText = (issue: NumberFieldIssue): string => {
    switch (issue.kind) {
      case 'invalid':
        return t('number_invalid')
      case 'low':
        return t('number_too_low', { min: numberFieldText(issue.min, decimal) })
      case 'high':
        return t('number_too_high', { max: numberFieldText(issue.max, decimal) })
      case 'whole':
        return t('number_whole')
      case 'decimals':
        return t('number_decimals', { count: issue.places })
      case 'step':
        return t('number_step', { step: numberFieldText(issue.step, decimal) })
    }
  }

  // Text that is no number, or a number outside min, max or the step, blocks
  // a native submit as the native field did.
  const syncValidity = (node: HTMLInputElement) => {
    const issue = numberFieldIssue(node.value, decimal, limits)
    node.setCustomValidity(issue ? issueText(issue) : '')
  }
  React.useEffect(() => {
    if (fieldRef.current) syncValidity(fieldRef.current)
  })

  // A form read with FormData, or posted, gets the number ("349.5") under the
  // field's name in place of the text shown ("349,50").
  React.useEffect(() => {
    const owner = fieldRef.current?.form
    if (!owner) return
    const putNumber = (event: FormDataEvent) => {
      const node = fieldRef.current
      if (!node || node.disabled || !node.name) return
      const entries = event.formData.getAll(node.name)
      const peers = Array.from(owner.elements).filter(
        (el) => el instanceof HTMLInputElement && el.name === node.name && !el.disabled,
      )
      const at = peers.indexOf(node)
      if (at === -1 || at >= entries.length) return
      entries[at] = numberFieldValue(node.value, live.current.decimal)
      event.formData.delete(node.name)
      for (const entry of entries) event.formData.append(node.name, entry)
    }
    owner.addEventListener('formdata', putNumber)
    return () => owner.removeEventListener('formdata', putNumber)
  })

  /** Show `text` and tell the caller, as a native field's input event does. */
  const take = (source: React.SyntheticEvent<HTMLInputElement>, node: HTMLInputElement, text: string) => {
    const next = numberFieldValue(text, decimal)
    if (controlled) setDraft({ text, base: next })
    else if (node.value !== text) node.value = text
    syncValidity(node)
    onChange?.(retargetEvent(source, 'change', standIn(node)) as React.ChangeEvent<HTMLInputElement>)
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => take(e, e.target, e.target.value)

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    const node = e.currentTarget
    // Left with a number typed with the other mark ("12.5" in Swedish): it
    // shows as the language writes it. Text that is no number stays.
    const settled = settledNumberText(node.value, decimal)
    if (settled !== node.value) {
      if (controlled) setDraft({ text: settled, base: numberFieldValue(settled, decimal) })
      else node.value = settled
    }
    syncValidity(node)
    onBlur?.(retargetEvent(e, e.type, standIn(node)) as React.FocusEvent<HTMLInputElement>)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(e)
    if (e.defaultPrevented || props.readOnly || disabled) return
    if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && !e.altKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault()
      const node = e.currentTarget
      const text = steppedNumberText(node.value, decimal, e.key === 'ArrowUp' ? 1 : -1, limits)
      // Written as typing writes it: the native setter, so React sees a new
      // text, and an input event, so onChange runs (controlled or not) and the
      // form hears the change as it hears typing (a settings save bar, a
      // dialog's unsaved changes).
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(node, text)
      node.dispatchEvent(new Event('input', { bubbles: true }))
    }
  }

  // The keyboard a phone opens: digits and the decimal mark where the value
  // cannot be negative (the pads have no minus key), whole numbers included,
  // since an amount in whole kronor can still be typed with öre; the full
  // keyboard otherwise.
  const nonNegative = min !== undefined && min !== '' && Number(min) >= 0
  const keyboard = inputMode ?? (nonNegative ? 'decimal' : undefined)

  return (
    <input
      autoComplete="off"
      spellCheck={false}
      {...props}
      {...(controlled
        ? { value: typing ?? numberFieldText(current, decimal) }
        : { defaultValue: numberFieldText(defaultValue, decimal) })}
      ref={setRefs}
      type="text"
      inputMode={keyboard}
      disabled={disabled}
      onChange={handleChange}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
    />
  )
})
