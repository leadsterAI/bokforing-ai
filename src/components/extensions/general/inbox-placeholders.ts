/**
 * bokföring.ai: which upload placeholders still stand beside a read of the
 * inbox list. An upload shows a placeholder row at once and the stored row
 * takes its place once a list read brings it. A live update can start a list
 * read while the upload is still answering, so the read may hold the stored
 * row before the upload has named it: the placeholder then stood beside it,
 * one receipt listed twice (preview at 390, 25 Dec: 0.7 s).
 *
 * A row the list already held never takes a placeholder's place: an iPhone
 * names every camera photo "image.jpg", so the photo before (still unread, so
 * still named by its file) would have taken the next one's row away while
 * that one went up. Each row takes one placeholder's place at most.
 */

export interface PlaceholderLike {
  id: string
  isPlaceholder?: boolean
  /** The file the placeholder stands for. */
  fileName?: string
  /** The stored row's id, once the upload has answered with it. */
  storedId?: string
  created_at: string
}

export interface StoredRowLike {
  id: string
  source?: string | null
  file_name?: string | null
  created_at: string
}

/** Clocks differ: a stored row counts from this long before its placeholder started. */
export const PLACEHOLDER_CLOCK_SLACK_MS = 2 * 60_000

/**
 * The placeholders of `prev` (the list as it stands, placeholders and stored
 * rows) that stay beside the rows `read`: not the one the read was made for
 * (`resolvedPlaceholderId`), not one whose stored row is in the read (named
 * by its upload's answer, or else an upload of the same file that this read
 * brings for the first time, stored since the placeholder started).
 */
export function placeholdersBeside<T extends PlaceholderLike>(
  prev: readonly T[],
  read: readonly StoredRowLike[],
  resolvedPlaceholderId?: string,
): T[] {
  const held = new Set(prev.filter((item) => !item.isPlaceholder).map((item) => item.id))
  const readIds = new Set(read.map((row) => row.id))
  const placeholders = prev.filter((item) => item.isPlaceholder)
  // Rows this read brings for the first time; a row an upload's answer named is that upload's.
  const named = new Set(placeholders.map((item) => item.storedId).filter((id): id is string => !!id))
  const unclaimed = read.filter((row) => !held.has(row.id) && !named.has(row.id))
  const claimByName = (item: T): boolean => {
    const started = Date.parse(item.created_at)
    if (!item.fileName || Number.isNaN(started)) return false
    const at = unclaimed.findIndex(
      (row) =>
        row.source === 'upload' &&
        row.file_name === item.fileName &&
        Date.parse(row.created_at) >= started - PLACEHOLDER_CLOCK_SLACK_MS,
    )
    if (at < 0) return false
    unclaimed.splice(at, 1)
    return true
  }
  const leaves = new Set<string>()
  // Oldest first, so the oldest upload takes the oldest new row of its name.
  for (const item of [...placeholders].reverse()) {
    if (item.id === resolvedPlaceholderId) {
      // Its row, unnamed, is not left for a later upload of the same name.
      if (!item.storedId) claimByName(item)
      leaves.add(item.id)
    } else if (item.storedId ? readIds.has(item.storedId) : claimByName(item)) {
      leaves.add(item.id)
    }
  }
  return placeholders.filter((item) => !leaves.has(item.id))
}
