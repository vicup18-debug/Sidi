import { ChevronRight, PackageOpen, ShoppingBag } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'

import { useAuth } from '@/context/useAuth'
import { formatPrice } from '@/lib/catalog-api'
import { orderApi, type Order } from '@/lib/order-api'

const statusLabel: Record<Order['status'], string> = {
  confirmed: 'Confirmed', processing: 'Being prepared', shipped: 'On the way', delivered: 'Delivered', cancelled: 'Cancelled',
}

function orderDate(value: string) {
  return new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

export function OrdersPage() {
  const { user, loading: authLoading } = useAuth()
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (authLoading || !user) return
    let active = true
    void orderApi.list().then((response) => {
      if (active) { setOrders(response.orders); setError('') }
    }).catch((requestError: unknown) => {
      if (active) setError(requestError instanceof Error ? requestError.message : 'Unable to load your orders.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [authLoading, user])

  if (!authLoading && !user) return <Navigate replace to="/signed-out" />

  return (
    <main className="orders-page">
      <div className="orders-heading"><div><h1>Your orders</h1><p>Track current orders and review your order history.</p></div><Link to="/catalog"><ShoppingBag /> Continue shopping</Link></div>
      {loading && <div className="orders-feedback" aria-busy="true">Loading your orders…</div>}
      {!loading && error && <div className="orders-feedback orders-error" role="alert">{error}</div>}
      {!loading && !error && orders.length === 0 && <div className="orders-empty"><PackageOpen /><h2>No orders yet</h2><p>Your orders will appear here after checkout.</p><Link to="/catalog">Start shopping</Link></div>}
      {!loading && !error && orders.length > 0 && <div className="orders-list">
        {orders.map((order) => (
          <Link className="order-list-card" to={`/orders/${order.id}`} key={order.id}>
            <div className="order-list-icon"><ShoppingBag /></div>
            <div className="order-list-main"><div><strong>{order.order_number}</strong><span className={`order-status-pill ${order.status}`}>{statusLabel[order.status]}</span></div><p>Placed {orderDate(order.placed_at)}</p></div>
            <div className="order-list-payment"><strong>{formatPrice(order.total_minor, order.currency)}</strong><span className={`payment-status ${order.payment_status}`}>{order.payment_status}</span></div>
            <ChevronRight className="order-list-arrow" />
          </Link>
        ))}
      </div>}
    </main>
  )
}
