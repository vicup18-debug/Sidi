import { CircleCheck, Trash2, Truck } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import { CartLine } from '@/components/cart/CartLine'
import { ProductSection } from '@/components/product/ProductSection'
import { useAuth } from '@/context/useAuth'
import { useCart } from '@/context/useCart'
import { useCatalog } from '@/context/useCatalog'
import { formatPrice, toProductCard } from '@/lib/catalog-api'

export function CartPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { cart, loading, error, clearCart } = useCart()
  const { products } = useCatalog()
  const productIDs = new Set(cart.items.map((item) => item.product.id))
  const recommendations = products.filter((product) => !productIDs.has(product.id)).slice(0, 5).map(toProductCard)
  const hasUnavailableItems = cart.items.some((item) => !item.available)
  const primaryTotal = cart.totals[0] ?? { currency: 'NGN', subtotal_minor: 0 }

  function checkout() {
    navigate(user ? '/checkout' : '/signed-out?modal=sign-in')
  }

  return (
    <main className="cart-content">
      <div className="cart-heading">
        <div><h1>Your cart</h1><span>{cart.items.length} products, {cart.item_count} items</span></div>
        <div className="cart-heading-actions">{cart.items.length > 0 && <button onClick={() => void clearCart()}><Trash2 /> Clear cart</button>}<Link to="/catalog">Continue shopping</Link></div>
      </div>
      {error && <p className="cart-error" role="alert">{error}</p>}
      <div className="cart-layout">
        <div className="cart-left">
          <section className="cart-list" aria-label="Cart items" aria-busy={loading}>
            {cart.items.map((item) => <CartLine item={item} key={item.id} />)}
            {!loading && cart.items.length === 0 && <p className="empty-cart">Your cart is empty. <Link to="/catalog">Browse products</Link></p>}
            {loading && cart.items.length === 0 && <p className="empty-cart">Loading your cart…</p>}
          </section>
        </div>
        <aside className="order-summary">
          <h2>Order summary</h2>
          {cart.totals.map((total) => <div className="summary-line" key={total.currency}><span>Subtotal ({cart.item_count} items)</span><strong>{formatPrice(total.subtotal_minor, total.currency)}</strong></div>)}
          {cart.totals.length === 0 && <div className="summary-line"><span>Subtotal</span><strong>{formatPrice(0, primaryTotal.currency)}</strong></div>}
          <div className="summary-line"><span>Delivery fee</span><strong className="muted-total">At checkout</strong></div>
          <div className="summary-total"><span>Estimated total</span><strong>{formatPrice(primaryTotal.subtotal_minor, primaryTotal.currency)}</strong></div>
          <button className="checkout-button" disabled={loading || cart.items.length === 0 || hasUnavailableItems || cart.totals.length > 1} onClick={checkout}>{user ? 'Checkout' : 'Sign in to checkout'}</button>
          {hasUnavailableItems && <p className="cart-checkout-warning">Remove unavailable products before checkout.</p>}
          {cart.totals.length > 1 && <p className="cart-checkout-warning">Items in different currencies cannot be checked out together.</p>}
          <p className="summary-note">Delivery fees are calculated from your address and added at checkout.</p>
          <p className="summary-benefit"><CircleCheck /> Product prices are verified by the server</p>
          <p className="summary-benefit"><Truck /> Choose delivery or store pickup at checkout</p>
        </aside>
      </div>
      {recommendations.length > 0 && <ProductSection title="You might also need" action="View all products" actionHref="/catalog" products={recommendations} />}
    </main>
  )
}
