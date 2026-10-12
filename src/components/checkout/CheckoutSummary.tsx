import { Link } from 'react-router-dom'

import { useCart } from '@/context/useCart'
import { formatPrice } from '@/lib/catalog-api'
import type { Fulfilment } from '@/types/product'

type Props = { fulfilment: Fulfilment; review?: boolean; onContinue: () => void | Promise<void>; pending?: boolean; error?: string }

export function CheckoutSummary({ fulfilment, review = false, onContinue, pending = false, error = '' }: Props) {
  const { cart } = useCart()
  const subtotal = cart.totals[0]?.subtotal_minor ?? 0
  const currency = cart.totals[0]?.currency ?? 'NGN'
  const deliveryFee = fulfilment === 'delivery' ? 120000 : 0
  const total = subtotal + deliveryFee

  return (
    <aside className="checkout-summary">
      <div className="checkout-summary-title"><h2>Order summary</h2><Link to="/cart">Edit cart</Link></div>
      <div className="checkout-items">
        {cart.items.map((item) => (
          <div className="checkout-item" key={item.id}>
            <span><img src={item.product.image_url ?? '/favicon.svg'} alt={item.product.image_alt || item.product.name} /></span>
            <div><strong>{item.product.name}</strong><small>Qty {item.quantity}</small></div>
            <b>{formatPrice(item.line_total_minor, item.product.currency)}</b>
          </div>
        ))}
      </div>
      <div className="checkout-totals">
        <p><span>Subtotal</span><strong>{formatPrice(subtotal, currency)}</strong></p>
        <p className={fulfilment === 'pickup' ? 'green' : ''}><span>{fulfilment === 'delivery' ? 'Delivery' : 'Pickup'}</span><strong>{fulfilment === 'delivery' ? formatPrice(deliveryFee, currency) : 'Free'}</strong></p>
        <div><span>Total</span><strong>{formatPrice(total, currency)}</strong></div>
      </div>
      <p className="checkout-weight-note">Items sold by weight are priced at packing. If they weigh less, we refund the difference.</p>
      {error && <p className="checkout-error" role="alert">{error}</p>}
      <button className="checkout-primary" disabled={cart.items.length === 0 || pending} onClick={() => void onContinue()}>
        {pending ? 'Please wait…' : review ? `Continue to Paystack — ${formatPrice(total, currency)}` : 'Continue to payment'}
      </button>
      {review && <p className="checkout-terms">By paying, you agree to our Terms and Refund policy.</p>}
    </aside>
  )
}
