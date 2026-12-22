import { ACCOUNT_NAME_CLASS } from './list-widths'

/**
 * A row's account in the Konto column, "Länsförsäkringar Bank ••1234" (a bank
 * and its tail, lib/cash-accounts/labels.ts). In a narrow list the bank's name
 * wraps and the tail never does: it tells two accounts at one bank apart.
 * bokföring.ai: the name reads in full (it was clamped to a line): our rule.
 */
export function AccountName({ label }: { label: string | null }) {
  if (!label) return null
  const tailAt = label.lastIndexOf(' ') + 1
  return (
    <span className={ACCOUNT_NAME_CLASS}>
      {tailAt > 0 && <span className="min-w-0 [overflow-wrap:anywhere]">{label.slice(0, tailAt)}</span>}
      <span className="shrink-0">{label.slice(tailAt)}</span>
    </span>
  )
}
