/**
 * The same seller several times in Att godkänna is one row with one Godkänn
 * (our own design): proposals of one kind for the same who, staged in the
 * same run, that each approve on the row's own button, stand as one row in
 * the place of the first of them. The row opens to show each one, with its
 * own buttons; nothing is approved that the person cannot see by opening it.
 *
 * Pure: the page says which proposals may be grouped (`groupable`) and what
 * each is called (`whoOf`).
 */
export interface SellerGroup<T extends { id: string; operation_type: string }> {
  key: string
  ops: T[]
  /** One kind, each member its own who (new customers): the row says how many and names them. */
  byKind: boolean
}

/**
 * Kinds that add a record and move no money, a new customer or supplier:
 * several in one run stand as one row whoever each is ("5 nya kunder"), as
 * an AI that reads in a customer list stages one proposal for each.
 */
export const ONE_ROW_PER_KIND: ReadonlySet<string> = new Set(['create_customer', 'create_supplier'])

/**
 * The groups of two or more among `ops`, keyed by each member's id. `byKind`
 * says which proposals group by their kind alone (ONE_ROW_PER_KIND).
 */
export function sellerGroups<T extends { id: string; operation_type: string }>(
  runs: ReadonlyArray<{ key: string; ops: readonly T[] }>,
  whoOf: (op: T) => string | null,
  groupable: (op: T) => boolean,
  byKind: (op: T) => boolean = () => false,
): Map<string, SellerGroup<T>> {
  const byMember = new Map<string, SellerGroup<T>>()
  for (const run of runs) {
    const byKey = new Map<string, SellerGroup<T>>()
    for (const op of run.ops) {
      const who = whoOf(op)
      if (!who || !groupable(op)) continue
      const kindOnly = byKind(op)
      const key = `${run.key}|${op.operation_type}|${kindOnly ? '*' : who.trim().toLocaleLowerCase('sv-SE')}`
      const group = byKey.get(key)
      if (group) group.ops.push(op)
      else byKey.set(key, { key, ops: [op], byKind: kindOnly })
    }
    for (const group of byKey.values()) {
      if (group.ops.length < 2) continue
      for (const op of group.ops) byMember.set(op.id, group)
    }
  }
  return byMember
}

/**
 * The list in the order it shows: a group's members right under the first of
 * them, where the group's row stands, so an opened group shows its own one
 * after another with nothing of another seller between them. Everything else
 * keeps its place, and the order of the members is the order staged.
 */
export function inGroupOrder<T extends { id: string }>(
  ops: readonly T[],
  groupOf: ReadonlyMap<string, { ops: readonly T[] }>,
): T[] {
  const inList = new Set(ops.map((op) => op.id))
  const placed = new Set<string>()
  const out: T[] = []
  for (const op of ops) {
    if (placed.has(op.id)) continue
    for (const member of groupOf.get(op.id)?.ops ?? [op]) {
      if (placed.has(member.id) || !inList.has(member.id)) continue
      placed.add(member.id)
      out.push(member)
    }
  }
  return out
}
