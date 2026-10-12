import { CircleCheck, CircleUserRound, Clock3, Home, Truck } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'

import { CheckoutHeader } from '@/components/checkout/CheckoutHeader'
import { CheckoutSummary } from '@/components/checkout/CheckoutSummary'
import { useAuth } from '@/context/useAuth'
import { checkoutIdempotencyKey, loadCheckoutDraft } from '@/lib/checkout-session'
import { orderApi } from '@/lib/order-api'
import type { Fulfilment } from '@/types/product'

export function CheckoutReviewPage() {
  const [searchParams] = useSearchParams()
  const { user, loading } = useAuth()
  const draft = loadCheckoutDraft()
  const fulfilment: Fulfilment = draft?.fulfilment ?? (searchParams.get('method') === 'pickup' ? 'pickup' : 'delivery')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  if (!loading && !user) return <Navigate replace to="/signed-out" />
  if (!draft) return <Navigate replace to={`/checkout?method=${fulfilment}`} />

  async function payWithPaystack() {
    if (pending) return
    setPending(true)
    setError('')
    try {
      const { order } = await orderApi.place(draft!.address, fulfilment, checkoutIdempotencyKey())
      const { payment } = await orderApi.initializePaystack(order.id)
      if (!payment.authorization_url) throw new Error('Paystack did not provide a payment page. Please try again.')
      window.location.assign(payment.authorization_url)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to start payment. Please try again.')
      setPending(false)
    }
  }

  const address = draft.address
  return (
    <div className="checkout-shell">
      <CheckoutHeader step={2} />
      <main className="checkout-main review-main">
        <div className="checkout-form-column">
          <h1>Review and pay</h1>
          <section className="review-delivery">
            <div className="review-section-title"><h2>{fulfilment === 'delivery' ? 'Delivery details' : 'Pickup details'}</h2><Link to={`/checkout?method=${fulfilment}`}>Edit</Link></div>
            {fulfilment === 'delivery' ? (
              <div className="review-detail-list">
                <div><span><Truck /></span><p><strong>Deliver to {address.customLabel || address.label}</strong><small>{address.street}, {address.area}, {address.city}</small></p></div>
                <div><span><Clock3 /></span><p><strong>Arrives in about 45 to 60 minutes</strong><small>Counted from when your order is packed</small></p></div>
                <div><span><CircleUserRound /></span><p><strong>{address.fullName}</strong><small>{address.phone}</small></p></div>
              </div>
            ) : (
              <div className="review-detail-list"><div><span><Home /></span><p><strong>Pickup at {draft.branch}, Abuja</strong><small>Ready in about 30 minutes. We will text you when it is packed.</small></p></div></div>
            )}
          </section>
          <section className="payment-card">
            <h2>Payment method</h2>
            <div className="payment-security"><CircleCheck /> You will continue to Paystack to choose card, bank transfer, USSD, or another available payment method. We never store your payment details.</div>
          </section>
        </div>
        <CheckoutSummary fulfilment={fulfilment} review onContinue={payWithPaystack} pending={pending} error={error} />
      </main>
    </div>
  )
}
