import { Suspense } from 'react'
import { ListPageSkeleton } from '@/components/common/ListPageSkeleton'
import { PaymentOrdersPage } from '@/components/payments/PaymentOrdersPage'

/**
 * Betalningar: bank payments by where they stand (approve, sign with BankID,
 * follow, cancel, resolve) and the way to the payment files. Took over the
 * Betalfiler menu entry in milestone 1 of the connections plan; the payment
 * files page keeps its URL. The page reads the query string (a return from a
 * bank that signs on its own page); the Suspense boundary keeps the rest of
 * the route server-rendered.
 */
export default function PaymentsPage() {
  // bokföring.ai: the boundary falls back to the page's own list silhouette, as its
  // loading.tsx does, never to nothing: the kept-page cover's early script covers only
  // a page that shows a skeleton, so a reload showed the bars instead of the last
  // picture (our rule: a reload changes nothing on the screen).
  return (
    <Suspense fallback={<ListPageSkeleton route="/payments" />}>
      <PaymentOrdersPage />
    </Suspense>
  )
}
