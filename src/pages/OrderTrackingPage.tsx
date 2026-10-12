import { MapPin, PackageOpen, Truck } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'

import { OrderProgress } from '@/components/order/OrderProgress'
import { useAuth } from '@/context/useAuth'
import { useCart } from '@/context/useCart'
import { formatPrice } from '@/lib/catalog-api'
import { orderApi, type Order } from '@/lib/order-api'

const statusLabel: Record<Order['status'], string> = {
  confirmed: 'Confirmed', processing: 'Being prepared', shipped: 'On the way', delivered: 'Delivered', cancelled: 'Cancelled',
}

const stageByStatus: Record<Order['status'], number> = { confirmed: 0, processing: 1, shipped: 4, delivered: 5, cancelled: 0 }

function dateTime(value: string) {
  return new Intl.DateTimeFormat('en-NG', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

export function OrderTrackingPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { user, loading: authLoading } = useAuth()
  const { addProduct } = useCart()
  const [order, setOrder] = useState<Order | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionPending, setActionPending] = useState(false)

  useEffect(() => {
    if (authLoading || !user || !id) return
    const controller = new AbortController()
    let active = true
    void orderApi.get(id, controller.signal).then((response) => {
      if (active) { setOrder(response.order); setError('') }
    }).catch((requestError: unknown) => {
      if (requestError instanceof DOMException && requestError.name === 'AbortError') return
      if (active) setError(requestError instanceof Error ? requestError.message : 'Unable to load this order.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false; controller.abort() }
  }, [authLoading, id, user])

  const progressDetails = useMemo(() => {
    if (!order) return []
    const detail = ['', '', '', '', '', '']
    detail[0] = dateTime(order.placed_at)
    for (const event of order.history) {
      if (event.new_status === 'processing') detail[1] = dateTime(event.created_at)
      if (event.new_status === 'shipped') { detail[3] = dateTime(event.created_at); detail[4] = 'In transit' }
      if (event.new_status === 'delivered') detail[5] = dateTime(event.created_at)
    }
    return detail
  }, [order])

  if (!authLoading && !user) return <Navigate replace to="/signed-out" />
  if (loading) return <main className="tracking-page"><div className="orders-feedback" aria-busy="true">Loading order…</div></main>
  if (error || !order) return <main className="tracking-page"><div className="orders-feedback orders-error" role="alert">{error || 'Order not found.'}<Link to="/orders">Back to orders</Link></div></main>

  const itemCount = order.items.reduce((total, item) => total + item.quantity, 0)
  const address = order.shipping_address
  const canCancel = order.status === 'confirmed' && (order.payment_status === 'unpaid' || order.payment_status === 'failed')

  async function cancelOrder() {
    if (!order || actionPending) return
    setActionPending(true)
    setError('')
    try { setOrder((await orderApi.cancel(order.id)).order) }
    catch (requestError) { setError(requestError instanceof Error ? requestError.message : 'Unable to cancel this order.') }
    finally { setActionPending(false) }
  }

  async function reorder() {
    if (!order || actionPending) return
    setActionPending(true)
    for (const item of order.items) {
      if (item.product_id) await addProduct(item.product_id, item.quantity)
    }
    navigate('/cart')
  }

  return (
    <main className="tracking-page">
      <div className="tracking-heading"><p><Link to="/orders">Orders</Link>&nbsp; / &nbsp;{order.order_number}</p><div><h1>Order {order.order_number}</h1><span className={`order-status-pill ${order.status}`}>{statusLabel[order.status]}</span></div><small>Placed {dateTime(order.placed_at)} · {itemCount} {itemCount === 1 ? 'item' : 'items'}</small></div>
      {error && <p className="cart-error" role="alert">{error}</p>}
      <div className="tracking-grid">
        <section className="tracking-progress-card">
          <div className="tracking-card-title"><h2>Order progress</h2><strong>{statusLabel[order.status]}</strong></div>
          {order.status === 'cancelled' ? <div className="cancelled-order-state"><PackageOpen /><strong>This order was cancelled</strong><p>No further fulfilment updates will be added.</p></div> : <OrderProgress currentStage={stageByStatus[order.status]} detailed details={progressDetails} />}
        </section>
        <aside className="tracking-items-card">
          <h2>Items</h2>
          <div>{order.items.map((item) => <article key={item.id}><span><img src={item.image_url || '/favicon.svg'} alt="" /></span><div><strong>{item.product_name}</strong><small>Qty {item.quantity}</small></div><b>{formatPrice(item.line_total_minor, item.currency)}</b></article>)}</div>
          <div className="tracking-totals"><p><span>Subtotal</span><strong>{formatPrice(order.subtotal_minor, order.currency)}</strong></p><p><span>Delivery</span><strong>{order.shipping_minor ? formatPrice(order.shipping_minor, order.currency) : 'Free'}</strong></p>{order.discount_minor > 0 && <p><span>Discount</span><strong>−{formatPrice(order.discount_minor, order.currency)}</strong></p>}<p><span>{order.payment_status === 'paid' ? 'Paid' : 'Total'}</span><strong>{formatPrice(order.total_minor, order.currency)}</strong></p></div>
        </aside>
        <section className="rider-card"><span>{order.status === 'shipped' ? <Truck /> : <MapPin />}</span><div><strong>{order.status === 'shipped' ? 'Your order is on the way' : 'Delivery address'}</strong><small>{address.address_line_1}{address.address_line_2 ? `, ${address.address_line_2}` : ''}, {address.city}, {address.state}</small></div></section>
        <section className="tracking-help"><button disabled={actionPending} onClick={() => void reorder()}>Reorder available items</button><a href="#help">Need help with this order?</a>{canCancel && <button className="cancel-order-button" disabled={actionPending} onClick={() => void cancelOrder()}>Cancel order</button>}<p>Payment status: {order.payment_status}</p></section>
      </div>
    </main>
  )
}
