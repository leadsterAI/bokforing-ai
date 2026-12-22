/**
 * The list table's cell classes, in a module without 'use client', so a
 * server component can read them as plain strings. Imported from the client
 * module dry-table.tsx a server component would get a reference, not the
 * string, and cn() around it drops the class. dry-table.tsx re-exports them.
 */
export const LIST_BLEED_CLASS = '-mx-2'
export const TH_CLASS =
  'h-8 px-2 text-left align-middle text-[12px] font-medium leading-4 text-muted-foreground border-b-hairline whitespace-nowrap'
export const TD_CLASS = 'h-11 px-2 py-3 border-b-hairline align-top'

// A text in a narrow cell that reads in full, wrapped, never cut with "..."
// (Safari pops its own box over a truncated text). Give the element
// lang="sv": a long word splits where the browser knows Swedish hyphenation,
// only in words of 10+ letters with 4 on each side, and anywhere as a last
// resort.
export const WRAP_WHOLE_CLASS =
  'hyphens-auto [hyphenate-limit-chars:10_4_4] [-webkit-hyphenate-limit-before:4] [-webkit-hyphenate-limit-after:4] [overflow-wrap:anywhere]'

// A name in a list's narrow column (a customer, a supplier): it breaks
// between words only, never hyphenated inside one ("Aktie- / bolag" read as
// two words on a phone); a single word longer than the whole line breaks as
// the last resort. Order F item 23.
export const WRAP_WORDS_CLASS = 'hyphens-manual [overflow-wrap:anywhere]'

// A small text action's tap area on a touch screen (a 16-20 px line): an
// ::after 12 px above and below makes it 40 px tall without moving anything
// or showing anything. Only for an action with nothing else tappable within
// 12 px above or below it (where the later one in the page would win).
export const TAP_AREA_CLASS =
  'relative pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:-inset-y-3'
