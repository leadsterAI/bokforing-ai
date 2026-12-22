export function AccountNub({ account }: { account: string | null }) {
  // An empty account is the caller's to say in words (PartyDossier: "Saknas"); never a lone "·".
  if (!account) return null
  return <span className="rounded-sm bg-secondary px-1 py-px font-mono text-xs tabular-nums">{account}</span>
}
