import { Heart, Minus, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'

import { useCart } from '@/context/useCart'
import type { Product } from '@/types/product'

export function ProductCard({ product }: { product: Product }) {
  const productPath = product.slug ? `/product/${product.slug}` : '/'
  const { cart, addProduct, updateQuantity, isPending } = useCart()
  const cartItem = product.id ? cart.items.find((item) => item.product.id === product.id) : undefined
  const pending = product.id ? isPending(product.id) : false

  return (
    <article className="product-card">
      <div className="product-image-wrap">
        {product.discount && <span className="discount">{product.discount}</span>}
        <button className="heart-button" aria-label={`Save ${product.name}`}><Heart /></button>
        <Link className="product-image-link" to={productPath}><img src={product.image} alt={product.name} loading="lazy" /></Link>
        {product.outOfStock && <span className="stock-label">Out of stock</span>}
      </div>
      <div className="product-info">
        <h3><Link to={productPath}>{product.name}</Link></h3>
        <p title={product.detail}>{product.detail}</p>
        <div className="product-bottom">
          <div className="prices"><strong className={product.oldPrice ? 'sale-price' : ''}>{product.price}</strong>{product.oldPrice && <del>{product.oldPrice}</del>}</div>
          {product.outOfStock ? (
            <button className="add-button disabled" disabled aria-label="Unavailable"><Plus /></button>
          ) : cartItem ? (
            <div className="quantity"><button aria-label={`Decrease ${product.name} quantity`} disabled={pending} onClick={() => void updateQuantity(cartItem, cartItem.quantity - 1)}><Minus /></button><span>{cartItem.quantity}</span><button aria-label={`Increase ${product.name} quantity`} disabled={pending || cartItem.quantity >= 100} onClick={() => void updateQuantity(cartItem, cartItem.quantity + 1)}><Plus /></button></div>
          ) : (
            <button className="add-button" disabled={!product.id || pending} aria-label={`Add ${product.name}`} onClick={() => product.id && void addProduct(product.id)}><Plus /></button>
          )}
        </div>
      </div>
    </article>
  )
}
