import { CircleCheck, Heart, Home, MapPin, Minus, Plus, ShoppingCart, Tag, Truck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import { Footer } from '@/components/layout/Footer'
import { CatalogFeedback } from '@/components/product/CatalogFeedback'
import { ProductSection } from '@/components/product/ProductSection'
import { useCart } from '@/context/useCart'
import { formatPrice, getProduct, listProducts, toProductCard } from '@/lib/catalog-api'
import type { CatalogProduct } from '@/types/catalog'

export function ProductPage() {
  const { slug = '' } = useParams()
  const [result, setResult] = useState<{ slug: string; product: CatalogProduct | null; error: string }>({ slug: '', product: null, error: '' })
  const [relatedResult, setRelatedResult] = useState<{ slug: string; products: CatalogProduct[]; error: string }>({ slug: '', products: [], error: '' })
  const [selection, setSelection] = useState<{ productID: string; quantity: number }>({ productID: '', quantity: 1 })
  const [selectedImage, setSelectedImage] = useState(0)
  const [revision, setRevision] = useState(0)
  const { cart, addProduct, updateQuantity, isPending } = useCart()
  const loading = result.slug !== slug
  const product = result.slug === slug ? result.product : null
  const error = result.slug === slug ? result.error : ''

  useEffect(() => {
    const controller = new AbortController()

    async function loadProduct() {
      try {
        const nextProduct = await getProduct(slug, controller.signal)
        setResult({ slug, product: nextProduct, error: '' })

        try {
          const responses = await Promise.all(nextProduct.categories.map((category) => listProducts({ category: category.slug, page: 1, limit: 6 }, controller.signal)))
          const unique = new Map<string, CatalogProduct>()
          for (const response of responses) {
            for (const candidate of response.products) {
              if (candidate.id !== nextProduct.id) unique.set(candidate.id, candidate)
            }
          }
          setRelatedResult({ slug, products: [...unique.values()].slice(0, 5), error: '' })
        } catch (requestError) {
          if (requestError instanceof DOMException && requestError.name === 'AbortError') return
          setRelatedResult({ slug, products: [], error: requestError instanceof Error ? requestError.message : 'Unable to load related products.' })
        }
      } catch (requestError) {
        if (requestError instanceof DOMException && requestError.name === 'AbortError') return
        setResult({ slug, product: null, error: requestError instanceof Error ? requestError.message : 'Unable to load this product.' })
      }
    }

    void loadProduct()

    return () => controller.abort()
  }, [slug, revision])

  const relatedLoading = relatedResult.slug !== slug
  const relatedProducts = relatedResult.slug === slug ? relatedResult.products.map(toProductCard) : []
  const relatedError = relatedResult.slug === slug ? relatedResult.error : ''

  if (loading || error || !product) {
    const message = error || (!loading ? 'Product not found.' : '')
    return <><main className="product-page"><CatalogFeedback loading={loading} error={message} onRetry={() => { setResult({ slug: '', product: null, error: '' }); setRevision((value) => value + 1) }} /></main><Footer /></>
  }

  const productID = product.id
  const image = product.images[selectedImage] ?? product.images[0]
  const cartItem = cart.items.find((item) => item.product.id === productID)
  const quantity = cartItem?.quantity ?? (selection.productID === productID ? selection.quantity : 1)
  const addingToCart = isPending(productID)

  function changeQuantity(nextQuantity: number) {
    const boundedQuantity = Math.max(1, Math.min(100, nextQuantity))
    if (cartItem) void updateQuantity(cartItem, boundedQuantity)
    else setSelection({ productID, quantity: boundedQuantity })
  }

  return (
    <>
      <main className="product-page">
        <nav className="breadcrumbs" aria-label="Breadcrumb">
          <Link to="/">Home</Link><span>/</span>
          {product.categories[0] && <><Link to={`/catalog?category=${encodeURIComponent(product.categories[0].slug)}`}>{product.categories[0].name}</Link><span>/</span></>}
          <span>{product.name}</span>
        </nav>
        <div className="product-top-grid">
          <section className="product-overview">
            <div className="product-gallery">
              <div className="product-thumbnails">
                {product.images.map((item, index) => <button className={selectedImage === index ? 'selected' : ''} onClick={() => setSelectedImage(index)} key={item.id}><img src={item.image_url} alt={item.alt_text || `${product.name} view ${index + 1}`} /></button>)}
              </div>
              <div className="product-main-image"><img src={image?.image_url ?? '/favicon.svg'} alt={image?.alt_text || product.name} /></div>
            </div>
            <div className="product-buy">
              <button className="product-favourite" aria-label="Save product"><Heart /></button>
              <p className="product-category">{product.categories.map((category) => category.name).join(' · ')}</p>
              <h1>{product.name}</h1>
              <div className="product-price-row"><strong>{formatPrice(product.price_minor, product.currency)}</strong></div>
              <span className="in-stock">Available</span>
              <div className="product-actions">
                <div className="detail-quantity"><button disabled={addingToCart || quantity <= 1} onClick={() => changeQuantity(quantity - 1)}><Minus /></button><span>{quantity}</span><button disabled={addingToCart || quantity >= 100} onClick={() => changeQuantity(quantity + 1)}><Plus /></button></div>
                {cartItem
                  ? <Link className="add-cart-detail" to="/cart"><ShoppingCart /> View cart</Link>
                  : <button className="add-cart-detail" disabled={addingToCart} onClick={() => void addProduct(productID, quantity)}><ShoppingCart /> {addingToCart ? 'Adding…' : 'Add to cart'}</button>}
              </div>
              <div className="new-customer-note"><Tag /> New customers get 10% off their first order with SIDI10</div>
            </div>
          </section>
          <aside className="delivery-panel">
            <h2>DELIVERY AND RETURNS</h2>
            <div className="delivery-location"><MapPin /><strong>Home, Wuse 2</strong><button>Change</button></div>
            <div className="delivery-row"><span><Truck /></span><div><strong>Delivery: ₦1,200</strong><p>Arrives in about 45 to 60 minutes after your order is packed.</p></div></div>
            <div className="delivery-row"><span><Home /></span><div><strong>Pickup in store: free</strong><p>Choose a Sidi &amp; Sons branch at checkout. Ready in about 30 minutes.</p></div></div>
            <div className="delivery-row"><span><CircleCheck /></span><div><strong>Returns</strong><p>Eligible items can be returned in line with the store return policy.</p></div></div>
          </aside>
        </div>
        <section className="product-description"><h2>Product details</h2><p>{product.description}</p></section>
        <div className="product-recommendations">
          {relatedLoading && <div className="related-products-status">Loading related products…</div>}
          {!relatedLoading && relatedError && <div className="related-products-status related-products-error">{relatedError}</div>}
          {!relatedLoading && !relatedError && relatedProducts.length > 0 && <ProductSection title="Related products" products={relatedProducts} />}
          {!relatedLoading && !relatedError && relatedProducts.length === 0 && <div className="related-products-status">No related products are available.</div>}
        </div>
      </main>
      <Footer />
    </>
  )
}
