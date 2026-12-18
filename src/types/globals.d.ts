declare module '*.css'

// The Swedish patterns of `hyphen` (a dependency of @react-pdf/textkit),
// used by lib/pdf/hyphenation.ts. The package ships no types.
declare module 'hyphen/sv' {
  export function hyphenateSync(text: string, options?: { hyphenChar?: string; minWordLength?: number }): string
}
