import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router-dom'

import type { Product } from '@/types/product'
import { ProductCard } from './ProductCard'

export function ProductSection({ title, action, actionHref = '#shop', products, id }: { title: string; action?: string; actionHref?: string; products: Product[]; id?: string }) {
  return (
    <section className="product-section" id={id}>
      <div className="section-heading"><h2>{title}</h2>{action && <Link to={actionHref}>{action}<ChevronRight /></Link>}</div>
      <div className="product-grid">{products.map((product) => <ProductCard key={product.id ?? product.name} product={product} />)}</div>
    </section>
  )
}
