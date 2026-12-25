'use client'

import { forwardRef, useCallback, useLayoutEffect, useRef, type TextareaHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

/**
 * A single-line-looking textarea that grows with its content.
 *
 * Invoice line descriptions used to be `<input>`s, so a user could never put
 * a line break where they wanted one; the PDF then wrapped wherever the
 * column ran out. This keeps the dense one-row look of the editor grid while
 * letting Enter insert a newline, and re-measures on every render so a
 * prefilled multi-line description (edit flow) opens at the right height.
 *
 * bokföring.ai, `contentSized` (the invoice rows): where the browser sizes a
 * field to its content by itself (field-sizing: content), it does so from
 * the first paint, also in the server's markup of an edit page, which is
 * drawn before any script runs: a three-line row stood one line high until
 * hydration and the rows under it moved. There the script leaves the height
 * alone; elsewhere it measures the same box, borders included (scrollHeight
 * alone left the last line's box 2 px short, under the overflow). Without it
 * a field is sized as before (an empty one is one line, whatever its
 * placeholder).
 */
export const AutoGrowTextarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement> & {
    /** bokföring.ai: sized to its lines by CSS from the first paint (the invoice rows); see above. */
    contentSized?: boolean
  }
>(
  function AutoGrowTextarea({ className, onInput, contentSized = false, ...props }, ref) {
    const inner = useRef<HTMLTextAreaElement | null>(null)

    const setRef = useCallback(
      (el: HTMLTextAreaElement | null) => {
        inner.current = el
        if (typeof ref === 'function') ref(el)
        else if (ref) ref.current = el
      },
      [ref],
    )

    useLayoutEffect(() => {
      resize(inner.current, contentSized)
    })

    return (
      <textarea
        {...props}
        ref={setRef}
        rows={1}
        onInput={(e) => {
          resize(e.currentTarget, contentSized)
          onInput?.(e)
        }}
        className={cn('block resize-none overflow-hidden leading-5', contentSized && '[field-sizing:content]', className)}
      />
    )
  },
)

let sizesItself: boolean | null = null

function resize(el: HTMLTextAreaElement | null, contentSized: boolean) {
  if (!el) return
  if (!contentSized) {
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
    return
  }
  sizesItself ??= typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('field-sizing', 'content')
  if (sizesItself) return
  el.style.height = 'auto'
  const style = getComputedStyle(el)
  const borders = (parseFloat(style.borderTopWidth) || 0) + (parseFloat(style.borderBottomWidth) || 0)
  el.style.height = `${el.scrollHeight + borders}px`
}
