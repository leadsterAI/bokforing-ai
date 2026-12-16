/**
 * Column templates for KonteringLinesEditor.
 *
 * The column heads, every line, the sum and the rows a line generates are
 * separate CSS grids that share one template string. They line up only while
 * every track resolves without looking at a row's content: fixed widths and
 * `minmax(0,1fr)`. A content-sized (`auto`) track is resolved per grid, so a
 * line showing more icon buttons than the heads (which show none) gets a
 * wider last column, and the two flexible columns and the amounts shift away
 * from their heads (crm#1309).
 *
 * The last column is counted in icon buttons, `--kontering-icon` wide
 * (28px, 40px on a touch screen, as `components/ui/button.tsx` sizes them;
 * KONTERING_ICON_WIDTH_CLASS sets it on the editor): remove alone, or the
 * caller's row actions, at most two, plus remove.
 *
 * The saldo column (an extra column; JournalEntryForm's) takes a track only
 * when the editor itself is 48rem or wider, a container query on the editor
 * (KONTERING_EXTRA_CONTAINER_CLASS). Narrower, debit and credit narrow to
 * 104px and the saldo moves to a line of its own under the row, so the
 * account and the description keep room to be read: beside a document the
 * form is about 580px wide, and the wide tracks alone took 476.
 */

/** The most row actions a caller may render before the remove button. */
export const KONTERING_MAX_ROW_ACTIONS = 2

/** Sets the icon button width the last column is counted in. */
export const KONTERING_ICON_WIDTH_CLASS = '[--kontering-icon:28px] pointer-coarse:[--kontering-icon:40px]'

// Literal class names: Tailwind only generates the classes it finds in source.
// The `*3` is KONTERING_MAX_ROW_ACTIONS plus the remove button.
export const KONTERING_GRID_COLUMNS = {
  plain: '@min-[34rem]:grid-cols-[minmax(0,1fr)_120px_120px_var(--kontering-icon)]',
  plainActions: '@min-[34rem]:grid-cols-[minmax(0,1fr)_120px_120px_calc(var(--kontering-icon)*3)]',
  plainExtra:
    '@min-[34rem]:grid-cols-[minmax(0,1fr)_104px_104px_var(--kontering-icon)] @3xl:grid-cols-[minmax(0,1fr)_120px_120px_112px_var(--kontering-icon)]',
  plainExtraActions:
    '@min-[34rem]:grid-cols-[minmax(0,1fr)_104px_104px_calc(var(--kontering-icon)*3)] @3xl:grid-cols-[minmax(0,1fr)_120px_120px_112px_calc(var(--kontering-icon)*3)]',
  described: '@min-[34rem]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_120px_120px_var(--kontering-icon)]',
  describedActions: '@min-[34rem]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_120px_120px_calc(var(--kontering-icon)*3)]',
  describedExtra:
    '@min-[34rem]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_104px_104px_var(--kontering-icon)] @3xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_120px_120px_112px_var(--kontering-icon)]',
  describedExtraActions:
    '@min-[34rem]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_104px_104px_calc(var(--kontering-icon)*3)] @3xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_120px_120px_112px_calc(var(--kontering-icon)*3)]',
} as const

export type KonteringGridVariant = keyof typeof KONTERING_GRID_COLUMNS

/**
 * The query container the templates read their width off: every editor is
 * one. The rows go into columns from a 34rem editor (@min-[34rem]), not from a
 * wide window (sm): beside both menus an iPad (768px) is a wide window but
 * leaves the editor about 354px, where the account and description columns
 * shrank to slivers. Narrower, an editor stacks its rows as on a phone.
 */
export const KONTERING_EXTRA_CONTAINER_CLASS = '@container'

/** The column template (from a 34rem editor) for an editor with these columns. */
export function konteringGridColumns(described: boolean, extra: boolean, actions: boolean): string {
  const key = `${described ? 'described' : 'plain'}${extra ? 'Extra' : ''}${actions ? 'Actions' : ''}`
  return KONTERING_GRID_COLUMNS[key as KonteringGridVariant]
}
