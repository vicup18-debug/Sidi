import { Check, CircleX, LoaderCircle } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'

import { useCart } from '@/context/useCart'
import { completeCheckout } from '@/lib/checkout-session'
import { formatPrice } from '@/lib/catalog-api'
import { orderApi, type Payment } from '@/lib/order-api'

type State = { status: 'verifying' | 'success' | 'failed' | 'pending'; payment?: Payment; message?: string }
const verifications = new Map<string, Promise<{ payment: Payment }>>()

function verify(reference: string) {
  const current = verifications.get(reference)
  if (current) return current
  const request = orderApi.verifyPaystack(reference)
  verifications.set(reference, request)
  return request
}

export function PaymentCallbackPage() {
  const [searchParams] = useSearchParams()
  const reference = searchParams.get('reference')?.trim() ?? ''
  const { clearCart } = useCart()
  const [state, setState] = useState<State>({ status: 'verifying' })

  useEffect(() => {
    if (!reference) return
    let active = true
    void verify(reference).then(async ({ payment }) => {
      if (!active) return
      if (payment.status === 'success' && payment.order_payment_status === 'paid') {
        completeCheckout()
        try { await clearCart() } catch { /* payment succeeded; cart refresh is non-critical */ }
        if (active) setState({ status: 'success', payment })
      } else if (payment.status === 'failed') {
        setState({ status: 'failed', payment, message: payment.failure_reason || payment.gateway_response || 'Payment was not completed.' })
      } else {
        setState({ status: 'pending', payment, message: 'Paystack has not confirmed this payment yet.' })
      }
    }).catch((error: unknown) => {
      if (active) setState({ status: 'failed', message: error instanceof Error ? error.message : 'We could not verify this payment.' })
    })
    return () => { active = false }
  }, [clearCart, reference])

  if (!reference) return <Navigate replace to="/checkout/review" />
  const success = state.status === 'success'
  return (
    <main className="confirmed-page">
      <section className="confirmation-card payment-result-card" aria-live="polite">
        <span className={`confirmation-check ${state.status === 'failed' ? 'failed' : ''}`}>
          {state.status === 'verifying' || state.status === 'pending' ? <LoaderCircle className="payment-spinner" /> : success ? <Check /> : <CircleX />}
        </span>
        <h1>{success ? 'Payment successful' : state.status === 'failed' ? 'Payment unsuccessful' : state.status === 'pending' ? 'Payment is processing' : 'Confirming your payment…'}</h1>
        <p>{success ? `Your order ${state.payment?.order_number} is confirmed.` : state.message ?? 'Please wait while we securely verify your transaction with Paystack.'}</p>
        {state.payment && <div className="confirmation-summary"><p><span>Order</span><strong>{state.payment.order_number}</strong></p><p><span>Amount</span><strong>{formatPrice(state.payment.amount_minor, state.payment.currency)}</strong></p><p><span>Reference</span><strong>{state.payment.reference}</strong></p></div>}
        <div className="confirmation-actions">
          <Link to="/">Continue shopping</Link>
          {success ? <Link to="/orders">View orders</Link> : <Link to="/checkout/review">Try again</Link>}
        </div>
      </section>
    </main>
  )
}
