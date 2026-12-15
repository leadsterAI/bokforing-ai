// What sending a faktura needs before its dialogs: the number it gets, the day it books, why a send is
// refused, the attachments' type and sizes, and the loader of the dialogs themselves (views/invsend.tsx,
// a file of its own). Kept in the demo's first file, apart from views/invkit.ts so the store does not
// import back from here.
import { TODAY, type Invoice } from '../model'
import { invNo, lockRefusal, nextInvoiceNo, type Books } from '../store'
import { booksOnSend } from './invkit'

/** What a send does: by e-mail, marked as sent by hand, issued as already paid, or made without sending. */
export type SendHow = 'email' | 'manual' | 'paid' | 'create'

/** The part of an invoice a confirm reads: the saved draft, or the editor's form as it stands. */
export type SendDoc = Pick<Invoice, 'cust' | 'date' | 'due' | 'net' | 'vat' | 'total' | 'lateInterest'> & { no?: number | null; pre?: string }

/** The day a send books on: the invoice date, never a day still to come (as the store books it). */
export const bookDay = (d: Pick<Invoice, 'date'>) => (d.date > TODAY ? TODAY : d.date)

/** The number a draft gets on its send: the next in the series (Fakturaprefix and Nästa fakturanummer). */
export function numberFor(b: Books, d: SendDoc): string {
  if (d.no) return invNo({ no: d.no, pre: d.pre })
  const next = nextInvoiceNo(b)
  return invNo({ no: next.no, pre: next.pre || undefined })
}

/**
 * Why this send cannot book: the date lock, as the app's editor says it in a toast before any confirm
 * opens (status_date_company_lock). Null when it may go. Made without sending, nothing books.
 */
export function sendRefusal(b: Books, d: SendDoc, how: SendHow): string | null {
  if (how === 'create' || (how !== 'paid' && !booksOnSend(b))) return null
  return lockRefusal(b, bookDay(d)) ? 'Fakturadatumet ligger före bokföringens låsdatum, så fakturan kan inte bokföras med det.' : null
}

/** A file sent with the faktura's mail (the app's invoice attachments): its name and size, and the
 *  archive document it points to when it was picked from Arkivet. */
export type Attach = { name: string; size: number; arkiv?: string }

/** 1,2 MB or 340 kB, as the app's formatSize. */
export const fileSize = (n: number) => (n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1).replace('.', ',')} MB` : `${Math.max(1, Math.round(n / 1024))} kB`)


/** The send dialogs' file (views/invsend.tsx): fetched when the demo is idle, or when a send opens. */
export const loadSendKit = () => import('./invsend')
