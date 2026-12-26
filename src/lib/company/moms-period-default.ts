/**
 * bokföring.ai: the moms period a VAT-registered company is set up with when no one has said it, over MCP as
 * on the web way in (lib/register/answers.ts sets it when the register cannot tell): each quarter, the period
 * most companies declare. Never a question of its own: the readback names it, and Inställningar changes it.
 */
export const DEFAULT_MOMS_PERIOD = 'quarterly' as const

/** What the person hears of it in the readback, in plain Swedish, one sentence a line. */
export const MOMS_PERIOD_DEFAULT_NOTE =
  'Momsen redovisas varje kvartal. Säljer företaget för högst 1 miljon kronor om året går det att redovisa den en gång om året. Har Skatteverket sagt något annat ändrar du det under Inställningar.'
