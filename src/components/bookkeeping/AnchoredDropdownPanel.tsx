'use client'

import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  POPOVER_ENTER_CLASS,
  POPOVER_ENTER_UP_CLASS,
  POPOVER_SURFACE_CLASS,
} from '@/components/ui/popover-surface'
import { cn } from '@/lib/utils'
import type { useAnchoredDropdown } from '@/components/bookkeeping/use-anchored-dropdown'

interface AnchoredDropdownPanelProps {
  /** What useAnchoredDropdown returned for the field this list belongs to. */
  dropdown: ReturnType<typeof useAnchoredDropdown>
  id?: string
  role?: 'listbox'
  className?: string
  /**
   * Its rows are still on their way and it holds bars where they come: the
   * panel is not there for its first 300 ms (LateReveal's timing), so an
   * answer in time opens it straight on its rows and nothing unseen takes a
   * press; once shown it stays, and the rows take the bars' place in it.
   */
  late?: boolean
  children: ReactNode
}

/**
 * The list of a combobox, on document.body and glued to its field. A list
 * that is an absolute child of the field is cut off by any ancestor that
 * scrolls: a row table's overflow-x-auto, a dialog's body. Render it only
 * while the list is open, and count `dropdown.panelRef` as inside the field in
 * outside-press and blur checks: the panel is not its DOM descendant.
 */
export function AnchoredDropdownPanel({ dropdown, id, role, className, late = false, children }: AnchoredDropdownPanelProps) {
  const { pos, style, panelRef, attachPanel } = dropdown
  const placed = pos !== null
  // Mounted only while open: whether this opening has waited its 300 ms.
  const [waited, setWaited] = useState(!late)
  useEffect(() => {
    if (waited || !late) return
    const timer = setTimeout(() => setWaited(true), 300)
    return () => clearTimeout(timer)
  }, [late, waited])

  // The first time a list opens it is measured before it is rendered, after
  // useComboboxNavigation looked for the highlighted option to scroll to.
  useEffect(() => {
    if (!placed) return
    panelRef.current?.querySelector('[data-highlighted="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [placed, panelRef])

  if (!pos || (late && !waited)) return null
  return createPortal(
    <div
      ref={attachPanel}
      id={id}
      role={role}
      // DialogContent and SheetContent count a press inside a node carrying
      // this attribute as inside, so it never dismisses the dialog.
      data-dialog-companion=""
      className={cn(
        'fixed z-50 overflow-y-auto overscroll-contain pointer-events-auto',
        POPOVER_SURFACE_CLASS,
        pos.top === undefined ? POPOVER_ENTER_UP_CLASS : POPOVER_ENTER_CLASS,
        className,
      )}
      style={style}
      // A press on the scrollbar, a heading or the padding keeps the focus in
      // the field: the fields close their list on blur.
      onMouseDown={(e) => e.preventDefault()}
    >
      {children}
    </div>,
    document.body,
  )
}
