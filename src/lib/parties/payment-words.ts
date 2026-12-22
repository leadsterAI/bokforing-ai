/**
 * Words a bank's text puts before the counterpart, never its name: how the
 * money moved. A mark's initials skip them, so "BG 5402-7719
 * TRYGGHETSPENSION" is not "B5" and "Swish 0701234567 Anna Lind" not "S0"
 * (components/parties/BrandMark.tsx). Browser-safe leaf module.
 */
export const PAYMENT_WORDS: ReadonlySet<string> = new Set([
  'bg', 'pg', 'bankgiro', 'plusgiro', 'swish', 'kortköp', 'kort', 'autogiro', 'ag', 'ocr',
  'betalning', 'överföring', 'insättning', 'uttag', 'lb', 'girering',
])
