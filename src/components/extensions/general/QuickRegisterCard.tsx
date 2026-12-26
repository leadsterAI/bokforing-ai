'use client'

/**
 * Registrera with one yes, for a supplier invoice the inbox read whole
 * (lib/supplier-invoices/quick-register.ts): what is registered in one line,
 * the seller, the sum and its moms, the day to pay and the account, and one
 * button. The supplier is added by the same press when it is not one yet,
 * with the bankgiro or plusgiro the invoice gives and the account as its own,
 * so its next invoice is met at once. The account is the supplier's own, else
 * the one its last invoice was booked on; when neither is known the card is
 * not shown and Skapa leverantörsfaktura's form asks for it, as before.
 *
 * It replaced six presses and an account search (Skapa leverantörsfaktura,
 * Skapa & välj, Skapa leverantör, the account, Granska & registrera, Bekräfta
 * & registrera) for an invoice whose every field was read. The registration
 * is the form's: buildSupplierInvoicePayload to the inbox's convert endpoint,
 * which checks the period, the totals and the number again, and says why when
 * it refuses (said here, under the button; Ändra först opens the form).
 */
import { useEffect, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { WaitText } from '@/components/ui/wait-line'
import { formatKronor } from '@/lib/utils'
import { spokenDate } from '@/lib/dates/spoken'
import { getErrorMessage } from '@/lib/errors/get-error-message'
import { useAccounts } from '@/lib/reference-data/hooks'
import { validateBankgiroNumber } from '@/lib/bankgiro/luhn'
import { buildSupplierInvoicePayload, supplierInvoiceCreateUrl } from '@/lib/supplier-invoices/form-payload'
import type { QuickRegisterFacts } from '@/lib/supplier-invoices/quick-register'
import { historyExpenseAccount } from '@/lib/supplier-invoices/history-expense-account'

type AccountRead = { state: 'reading' } | { state: 'known'; account: string } | { state: 'unknown' }

/** A seller not yet a supplier: the account its earlier payments from the bank were booked on (the form's own fill). */
async function readSellerHistoryAccount(sellerName: string, signal: AbortSignal): Promise<string | null> {
  const res = await fetch(`/api/settings/counterparty-templates?counterparty=${encodeURIComponent(sellerName)}`, { signal })
  if (!res.ok) return null
  return historyExpenseAccount(((await res.json()) as { data?: Parameters<typeof historyExpenseAccount>[0] }).data)
}

/** The account the invoice books on: the supplier's own, else its latest invoice's first row. */
async function readSupplierAccount(supplierId: string, signal: AbortSignal): Promise<string | null> {
  const supplier = await fetch(`/api/suppliers/${supplierId}`, { signal })
  if (!supplier.ok) return null
  const card = ((await supplier.json()) as { data?: { default_expense_account?: string | null } }).data
  if (card?.default_expense_account) return card.default_expense_account
  const list = await fetch(`/api/supplier-invoices?supplier_id=${supplierId}`, { signal })
  if (!list.ok) return null
  const invoices = ((await list.json()) as { data?: Array<{ id: string; invoice_date: string | null; status: string }> }).data ?? []
  const latest = invoices
    .filter((invoice) => invoice.status !== 'cancelled' && invoice.status !== 'credited')
    .sort((a, b) => (b.invoice_date ?? '').localeCompare(a.invoice_date ?? ''))[0]
  if (!latest) return null
  const read = await fetch(`/api/supplier-invoices/${latest.id}`, { signal })
  if (!read.ok) return null
  const items = ((await read.json()) as { data?: { items?: Array<{ account_number?: string | null }> } }).data?.items ?? []
  return items.find((item) => item.account_number)?.account_number ?? null
}

export function QuickRegisterCard({
  inboxItemId,
  facts,
  supplierId,
  onRegistered,
  onEdit,
  onShown,
}: {
  inboxItemId: string
  facts: QuickRegisterFacts
  /** The supplier the inbox matched the invoice to, or null: it is added by the same press. */
  supplierId: string | null
  onRegistered: () => void
  /** Ändra först: the full form, Skapa leverantörsfaktura. */
  onEdit: () => void
  /** Whether the card stands (an account is known): the rail shows the form's button while it does not. */
  onShown?: (shown: boolean) => void
}) {
  const t = useTranslations('inbox_workspace')
  const locale = useLocale()
  const { accounts } = useAccounts()
  const [read, setRead] = useState<AccountRead>({ state: 'reading' })
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    setRead({ state: 'reading' })
    ;(supplierId ? readSupplierAccount(supplierId, controller.signal) : readSellerHistoryAccount(facts.sellerName, controller.signal))
      .then((account) => setRead(account ? { state: 'known', account } : { state: 'unknown' }))
      .catch(() => {
        // An answer that did not come: the account is not known here, and the form asks for it.
        if (!controller.signal.aborted) setRead({ state: 'unknown' })
      })
    return () => controller.abort()
  }, [supplierId, facts.sellerName])

  // Stands while its account is read (most sellers have one), the line's account in its place:
  // without one, the form's account search is the way, as before, and the rail shows its button.
  const shown = read.state !== 'unknown'
  useEffect(() => {
    onShown?.(shown)
  }, [shown, onShown])
  if (read.state === 'unknown') return null
  const account = read.state === 'known' ? read.account : null
  const accountName = account ? (accounts.find((a) => a.account_number === account)?.account_name ?? account) : null

  const register = async () => {
    if (!account) return
    setBusy(true)
    setFailure(null)
    try {
      let supplier = supplierId
      if (!supplier) {
        // Added by the same yes, with what the invoice gives to pay it and the account as its own.
        const bankgiro = facts.bankgiro && validateBankgiroNumber(facts.bankgiro) ? facts.bankgiro : undefined
        const created = await fetch('/api/suppliers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: facts.sellerName,
            supplier_type: 'swedish_business',
            ...(facts.orgNumber ? { org_number: facts.orgNumber } : {}),
            ...(bankgiro ? { bankgiro } : {}),
            ...(facts.plusgiro ? { plusgiro: facts.plusgiro } : {}),
            default_expense_account: account,
          }),
        })
        const body: unknown = await created.json().catch(() => null)
        const id = (body as { data?: { id?: string } } | null)?.data?.id
        if (!created.ok || !id) {
          setFailure(t('quick_register_failed', { reason: getErrorMessage(body, { context: 'supplier' }) }))
          return
        }
        supplier = id
      }
      const payload = buildSupplierInvoicePayload(
        {
          supplier_id: supplier,
          supplier_invoice_number: facts.invoiceNumber,
          invoice_date: facts.invoiceDate,
          due_date: facts.dueDate,
          delivery_date: '',
          currency: 'SEK',
          exchange_rate: '',
          reverse_charge: false,
          reverse_charge_kind: '',
          payment_reference: facts.paymentReference ?? '',
          notes: '',
          payer: 'unpaid',
          claimant_name: '',
          employee_id: '',
          items: [{ description: facts.sellerName, amount: facts.net, account_number: account, vat_rate: facts.vatRate }],
        },
        {
          inboxItemId,
          uploadedDocumentId: undefined,
          oreRounding: false,
          defaultDims: {},
          canUseAccrual: false,
          euSupplier: false,
          // The moms the invoice states is what is booked.
          statedVat: [{ rate: facts.vatRate, vatAmount: facts.vat }],
        },
      )
      const res = await fetch(supplierInvoiceCreateUrl('unpaid', inboxItemId), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        const body: unknown = await res.json().catch(() => null)
        setFailure(t('quick_register_failed', { reason: getErrorMessage(body, { statusCode: res.status }) }))
        return
      }
      onRegistered()
    } catch {
      // No answer came: nothing is known to be registered; the press can be made again.
      setFailure(t('quick_register_failed', { reason: getErrorMessage(null) }))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-2">
      {/* Until the account is read, the line stands in its shape (the seller's name holds the account's place). */}
      {accountName ? (
        <p className="text-[13px] text-strong text-pretty" data-ph-mask="">
          {t('quick_register_line', {
            seller: facts.sellerName,
            total: formatKronor(facts.total),
            vat: formatKronor(facts.vat),
            due: spokenDate(facts.dueDate, locale),
            account: accountName,
          })}
        </p>
      ) : (
        <p className="text-[13px] text-pretty" data-ph-mask="">
          <WaitText>
            {t('quick_register_line', {
              seller: facts.sellerName,
              total: formatKronor(facts.total),
              vat: formatKronor(facts.vat),
              due: spokenDate(facts.dueDate, locale),
              account: facts.sellerName,
            })}
          </WaitText>
        </p>
      )}
      {!supplierId && (
        <p className="text-xs text-muted-foreground" data-ph-mask="">
          {t('quick_register_new_supplier', { seller: facts.sellerName })}
        </p>
      )}
      <Button variant="default" className="w-full" loading={busy} disabled={busy || !account} onClick={() => void register()}>
        {t('quick_register')}
      </Button>
      {failure && (
        <p role="alert" className="text-xs text-destructive text-pretty">
          {failure}
        </p>
      )}
      <button
        type="button"
        onClick={onEdit}
        disabled={busy}
        className="w-full pt-1 text-xs text-muted-foreground hover:text-foreground hover:underline disabled:pointer-events-none disabled:opacity-40"
      >
        {t('quick_register_edit')}
      </button>
    </div>
  )
}
