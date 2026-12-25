/**
 * Att godkänna's list stands still while the AI adds to it (oldest first,
 * our own design): what arrives after the person's view of the list landed
 * waits behind one "N nya förslag" line at its foot, until they show it.
 * With none of what they had in view left (all approved or rejected), the
 * new ones simply show: there is nothing to hold still.
 */
export function heldArrivals(
  ops: ReadonlyArray<{ id: string }>,
  seen: ReadonlySet<string> | null,
  leaving: ReadonlySet<string>,
): ReadonlySet<string> {
  if (!seen) return new Set()
  const present = ops.filter((op) => !leaving.has(op.id))
  if (!present.some((op) => seen.has(op.id))) return new Set()
  return new Set(present.filter((op) => !seen.has(op.id)).map((op) => op.id))
}
