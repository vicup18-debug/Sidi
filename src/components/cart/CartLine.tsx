import { Minus, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'

import { useCart } from '@/context/useCart'
import { formatPrice } from '@/lib/catalog-api'
import type { CartItem } from '@/types/cart'

export function CartLine({ item }: { item: CartItem }) {
  const { updateQuantity, removeItem, isPending } = useCart()
  const pending = isPending(item.product.id)

  return (
    <article className={`cart-line ${!item.available ? 'cart-line-unavailable' : ''}`}>
      <Link className="cart-item-image" to={`/product/${item.product.slug}`}><img src={item.product.image_url ?? '/favicon.svg'} alt={item.product.image_alt || item.product.name} /></Link>
      <div className="cart-item-copy">
        <div className="cart-name-line"><h2><Link to={`/product/${item.product.slug}`}>{item.product.name}</Link></h2>{!item.available && <span>Unavailable</span>}</div>
        <p>{item.available ? 'Available' : 'Remove this item before checkout'}</p>
        <small>{formatPrice(item.unit_price_minor, item.product.currency)} each</small>
        <div><button disabled={pending} onClick={() => void removeItem(item)}>Remove</button></div>
      </div>
      <div className="cart-quantity">
        <button aria-label={`Decrease ${item.product.name} quantity`} disabled={pending} onClick={() => void updateQuantity(item, item.quantity - 1)}><Minus /></button>
        <span>{item.quantity}</span>
        <button aria-label={`Increase ${item.product.name} quantity`} disabled={pending || item.quantity >= 100} onClick={() => void updateQuantity(item, item.quantity + 1)}><Plus /></button>
      </div>
      <strong className="cart-line-total">{formatPrice(item.line_total_minor, item.product.currency)}</strong>
    </article>
  )
}
