/**
 * bokföring.ai: which upload placeholders still stand beside a read of the
 * inbox list. An upload shows a placeholder row at once and the stored row
 * takes its place once a list read brings it. A live update can start a list
 * read while the upload is still answering, so the read may hold the stored
 * row before the upload has named it: the placeholder then stood beside it,
 * one receipt listed twice (preview at 390, 25 Dec: 0.7 s).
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
 * The placeholders of `prev` that stay beside the rows `read`: not the one
 * the read was made for (`resolvedPlaceholderId`), not one whose stored row
 * (by its id, or an upload of the same file stored since it started) is in
 * the read.
 */
export function placeholdersBeside<T extends PlaceholderLike>(
  prev: readonly T[],
  read: readonly StoredRowLike[],
  resolvedPlaceholderId?: string,
): T[] {
  const readIds = new Set(read.map((row) => row.id))
  return prev.filter((item) => {
    if (!item.isPlaceholder || item.id === resolvedPlaceholderId) return false
    if (item.storedId && readIds.has(item.storedId)) return false
    const started = Date.parse(item.created_at)
    if (!item.fileName || Number.isNaN(started)) return true
    return !read.some(
      (row) =>
        row.source === 'upload' &&
        row.file_name === item.fileName &&
        Date.parse(row.created_at) >= started - PLACEHOLDER_CLOCK_SLACK_MS,
    )
  })
}
