import type { BokslutChecklist, ChecklistItem } from './checklist'
import type { ReconciliationAccount } from '@/lib/reconciliation/schemas'
import { DOUBLE_CHECK_LOOKS_FOR } from '@/lib/ai-handoff/tasks'

/**
 * bokföring.ai: the year-end as the owner sees it on the Bokslut page, one
 * step at a time, and how the person's AI does each step and checks its own
 * work in a second pass. The page's six steps,
 * each with the checklist items it covers, so the page and the person's AI
 * (get_task kind "next", job year_end) say the same step is the one to do,
 * and what is open in it.
 *
 * For the AI each step carries how it is done right and a second pass that
 * checks the work before the step is called done. Every tool named here
 * exists (owner-steps.test.ts). Pure and browser-safe.
 */
export type OwnerStep = 'preflight' | 'accruals' | 'dispositions' | 'preview' | 'execute' | 'result'

export const OWNER_STEPS: readonly OwnerStep[] = ['preflight', 'accruals', 'dispositions', 'preview', 'execute', 'result']

/** The step names as the page shows them (messages year_end_wizard.step_*, sv; a test keeps them equal). */
export const OWNER_STEP_NAMES_SV: Record<OwnerStep, string> = {
  preflight: 'Kolla böckerna',
  accruals: 'Rätt år',
  dispositions: 'Skatten',
  preview: 'Titta igenom',
  execute: 'Stäng året',
  result: 'Klart',
}

/** Which checklist items each step covers (lib/bokslut/checklist.ts BOKSLUT_CHECKLIST, every key once). */
export const OWNER_STEP_ITEMS: Record<OwnerStep, readonly string[]> = {
  preflight: [
    'no_drafts', 'voucher_gaps_explained', 'bank_signed', 'skattekonto_signed', 'ar_reconciled', 'ap_reconciled',
    'balance_accounts_signed', 'underlag_attached', 'vat_settled', 'trial_balance_balanced',
  ],
  accruals: [
    'accruals_posted', 'vacation_liability', 'inventory_valued', 'doubtful_receivables', 'depreciation_posted',
    'impairment_indications', 'k3_transition', 'depreciation_review', 'component_review', 'finance_leases', 'contracts_in_progress',
  ],
  dispositions: ['deferred_tax', 'dispositions_posted', 'tax_provision'],
  preview: [],
  execute: [],
  result: ['annual_accounts_reviewed'],
}

/** How the AI does each step right, and its second pass. */
export const OWNER_STEP_GUIDE: Record<OwnerStep, { how: readonly string[]; check: readonly string[] }> = {
  preflight: {
    how: [
      `First, once (not again if you did it in this chat): double-check the year's bookings, read only, as the person asks ("dubbelkolla dem"). gnubok_get_income_statement for the year, then gnubok_query_journal for each cost and income account. ${DOUBLE_CHECK_LOOKS_FOR} Tell the person in one line how many bookings you checked and how many need their answer, and ask those in your list at the end, numbered; a fix is a correction staged for their yes.`,
      'Every bank row of the year is booked or left out with the person\'s reason (bookkeep skill). Drafts are booked or cancelled; a gap in the voucher numbers is explained in the person\'s own words (gnubok_list_voucher_gaps).',
      'The bank and the tax account agree with the books on the last day of the year, and each account is signed off (reconcile-month skill, gnubok_get_reconciliation_status).',
      'A tax account read from Skatteverket\'s file has no balance of theirs here (OUTSIDE_UNKNOWN, nothing to fetch): once every event of the file is booked or linked, sign it off with force and a note that says the file\'s closing balance and its date.',
      'Every other balance account (the step names them in `accounts`) is checked against its paper on the last day and signed off with gnubok_reconcile_signoff (its account_key, external_balance from the paper): the VAT account (2650) against the returns Skatteverket has not charged on the tax account yet, as booked here (with the tax account here, usually only the year\'s last); without the tax account here, against the returns not paid yet: an earlier one with no payment to Skatteverket in the bank is late there, so say to the person in kronor what is left to pay, and that it is paid into the tax account, the share capital against the registration, a loan against the lender\'s statement, an enskild firma\'s own withdrawals and deposits (2013, 2018) against the bank and tax account rows they came from. Ask the person for a paper only they have.',
      'The year\'s VAT returns are filed and the VAT accounts settled (quarterly-vat-review skill, gnubok_vat_close_check).',
    ],
    check: [
      'The double check is said: how many bookings, what was wrong, what the person answered and what was corrected.',
      'Second pass: gnubok_year_end_readiness for the year shows no blocker. It does not check the VAT or the bank: you do.',
      'gnubok_get_reconciliation_status for the whole year shows no difference on its last day.',
      'Every VAT period of the year is declared and settled: gnubok_vat_close_check for each shows nothing open, and the VAT accounts (2611 to 2650) stand at what the last return said is to pay or get back.',
    ],
  },
  accruals: {
    how: [
      'gnubok_propose_accruals for the year. Then ask the person, in your list at the end, one plain question each: a cost paid for next year (rent, insurance), work done but not invoiced, a bill that came after the year but belongs to it.',
      'gnubok_list_assets, then gnubok_propose_annual_depreciation and gnubok_post_annual_depreciation. Ask whether anything was bought, sold or thrown away that the list does not show.',
      'A company that keeps goods: the person counts them and gives the value on the last day. Without a count, stop that item and say so.',
    ],
    check: [
      'Second pass: each accrual is dated the last day of the year and has its paper; each asset is depreciated once (gnubok_query_journal on the year\'s last day).',
      'Read gnubok_get_income_statement again and say how the result changed, in kronor.',
    ],
  },
  dispositions: {
    how: [
      'gnubok_propose_dispositioner for the year. A reversal marked required is booked as it is.',
      'An enskild firma books no tax and no fund: gnubok_propose_dispositioner has nothing for it. Its choices (periodiseringsfond, expansionsfond, räntefördelning) go in the NE-bilaga of the owner\'s own tax return: gnubok_preview_ef_declaration for the year gives each one in kronor and every ruta. Say them in plain words, ask which they want, and say they fill them in on skatteverket.se; nothing is booked.',
      'Each choice (periodiseringsfond, överavskrivningar) is the person\'s: say what it means for this year\'s tax and later years, in kronor, and ask. Never choose for them.',
      'There is no poster for them over MCP: book each chosen one with gnubok_create_voucher, dated the year\'s last day, with the lines the proposal gives. The tax is proposed again after each choice, and booked last, the same way. Their underlag is the calculation the proposal shows, not a receipt: once they are approved, mark them in one proposal with gnubok_mark_no_document_required and reason "Bokslutets beräkning", so they never stand among the bookings that miss a receipt.',
      'A choice the person says no to is not booked, and the proposal\'s bolagsskatt line still assumes it: the tax to book is then taxBasis.taxAsBooked, the tax on the result as it is booked.',
      'In this same step, sign off what they leave on the balance sheet against the proposal (gnubok_reconcile_signoff, manual:<account> for the fund account and for 2512, external_balance as booked, the computation named in the note), and mark each of these vouchers with gnubok_mark_no_document_required (a bokslutspost has no receipt by nature). Left undone, a new account such as the fund\'s opens Kolla böckerna again, and the person sees the vouchers as missing receipts. An account already signed through the last day in Kolla böckerna (2512 at 0, before the tax) is signed again the same way: the new sign-off replaces the earlier one, which stays as history.',
    ],
    check: [
      'Second pass: the tax booked equals the latest gnubok_propose_dispositioner proposal, and nothing was booked that the person did not choose.',
      'gnubok_get_task with kind "next" no longer names Kolla böckerna for the year, and the count of bookings without a receipt did not grow.',
    ],
  },
  preview: {
    how: [
      'gnubok_year_end_readiness with include_preview true, and gnubok_preview_arsredovisning. Say the year\'s result in kronor and what stands out, in plain words.',
      'A company with a revisor or an accounting firm stops here until they have looked at it.',
    ],
    check: [
      'Second pass: gnubok_get_trial_balance balances, and the result is the one the person expects.',
    ],
  },
  execute: {
    how: [
      'gnubok_run_year_end on the open year: it closes and locks the year and opens the next. Approve it only on the person\'s clear yes ("Ja, stäng 2025"), after saying that nothing can be booked in the year afterwards.',
      'Stage it only once the year\'s own postings (the tax, a fund, depreciation, accruals) are approved, so the result it shows is the one after them. While they wait for the person\'s yes, put the close in the same list as its own line, with the result after them and that it cannot be undone ("Sedan stänger jag 2025, vinst 89 673 kr. Det går inte att ångra."): on a yes that names the close too, approve those first (each high-risk one by itself, with confirmed), then stage the close, and approve it with confirmed only if the result it shows is the one you said; else say the new result and ask again.',
    ],
    check: [
      'Second pass: gnubok_list_fiscal_periods shows the year closed and the next one open.',
      'The next year starts with this year\'s closing balances (gnubok_get_balance_sheet for both years).',
    ],
  },
  result: {
    how: [
      'Load the arsredovisning skill with gnubok_load_skill and prepare the annual report. Signing it and sending it to Bolagsverket are the person\'s.',
    ],
    check: ['Second pass: gnubok_validate_arsredovisning shows nothing that stops the signing.'],
  },
}

export interface OwnerStepState {
  step: OwnerStep
  name: string
  /**
   * What the system itself judges open in it (drafts, gaps, sign-offs, tie-outs, the trial balance).
   * A sign-off item names the accounts it waits for (withAccountsToSign), so the AI need not look for them.
   */
  system_open: Array<{ key: string; label: string; accounts?: AccountToSign[] }>
  /** What waits for a person's tick on the Bokslut page: the bookkeeper's label. Ticks never stop the close. */
  to_tick: Array<{ key: string; label: string }>
}

const open = (item: ChecklistItem) => item.effective_state === 'open'
const named = (item: ChecklistItem) => ({ key: item.key, label: item.label_sv })

/**
 * Where the year-end stands, step by step, from the checklist. `now` is the
 * first step with something the system judges open: that is the step to do,
 * and it moves on by itself once the work is done. With none, `now` is null:
 * the steps that take judgement (Rätt år, Skatten) are worked in order, each
 * by its own tools, which say what is left, so asking again never loops on a
 * tick the AI cannot make.
 */
/** An account a sign-off item waits for: its reconciliation key and name ("manual:2081", "Aktiekapital"). */
export interface AccountToSign {
  account_key: string
  name: string
}

/** The account kind each sign-off item of the checklist counts (checklist.ts computeAutoStates). */
const SIGNOFF_KINDS: Readonly<Record<string, ReconciliationAccount['kind']>> = {
  bank_signed: 'bank',
  skattekonto_signed: 'skattekonto',
  balance_accounts_signed: 'manual',
}

/** Whether an open item is a sign-off that names its accounts. */
export const namesAccounts = (key: string): boolean => key in SIGNOFF_KINDS

/**
 * The steps with each open sign-off item naming the accounts it waits for:
 * those of its kind not signed off through the year's last day, as the
 * checklist counts them (a superseded bank account is left out). Pure.
 */
export function withAccountsToSign(
  steps: readonly OwnerStepState[],
  accounts: readonly ReconciliationAccount[],
  periodEnd: string,
): OwnerStepState[] {
  const unsigned = accounts.filter(
    (a) => !(a.signed_off_through != null && a.signed_off_through >= periodEnd) && !(a.kind === 'bank' && a.superseded_by),
  )
  return steps.map((step) => ({
    ...step,
    system_open: step.system_open.map((item) => {
      const kind = SIGNOFF_KINDS[item.key]
      if (!kind) return item
      const named = unsigned.filter((a) => a.kind === kind).map((a) => ({ account_key: a.account_key, name: a.name }))
      return named.length > 0 ? { ...item, accounts: named } : item
    }),
  }))
}

/** An open item as one line for the AI: its label, and the accounts it waits for. */
export function openItemLine(item: OwnerStepState['system_open'][number]): string {
  if (!item.accounts?.length) return item.label
  return `${item.label} (${item.accounts.map((a) => `${a.name}, ${a.account_key}`).join('; ')})`
}

export function ownerSteps(checklist: BokslutChecklist): { steps: OwnerStepState[]; now: OwnerStep | null } {
  const byKey = new Map(checklist.items.map((item) => [item.key, item]))
  const steps: OwnerStepState[] = OWNER_STEPS.map((step) => {
    const items = OWNER_STEP_ITEMS[step].map((key) => byKey.get(key)).filter((item): item is ChecklistItem => !!item && open(item))
    return {
      step,
      name: OWNER_STEP_NAMES_SV[step],
      system_open: items.filter((item) => item.auto && item.stored_state == null).map(named),
      to_tick: items.filter((item) => !(item.auto && item.stored_state == null)).map(named),
    }
  })
  return { steps, now: steps.find((s) => s.system_open.length > 0)?.step ?? null }
}
