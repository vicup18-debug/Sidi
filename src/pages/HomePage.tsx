import { useState } from 'react'

import { Footer } from '@/components/layout/Footer'
import { CatalogFeedback } from '@/components/product/CatalogFeedback'
import { ProductSection } from '@/components/product/ProductSection'
import { useCatalog } from '@/context/useCatalog'
import { useAuth } from '@/context/useAuth'
import { toProductCard } from '@/lib/catalog-api'

export function HomePage() {
  const { categories, products, totalProducts, loading, error, reload } = useCatalog()
  const { user } = useAuth()
  const cards = products.map(toProductCard)
  const [greeting] = useState(() => {
    const hour = new Date().getHours()
    return hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'
  })
  const firstName = user?.first_name.trim() || user?.email || 'there'
  const activeCategoryCount = categories.filter((category) => category.is_active).length

  return (
    <>
      <main className="main-content">
        <section className="welcome">
          <h1>{greeting}, {firstName}</h1>
          {!loading && !error && <p>Explore {totalProducts} products across {activeCategoryCount} categories.</p>}
        </section>
        <CatalogFeedback loading={loading} error={error} onRetry={reload} />
        {!loading && !error && cards.length > 0 && <>
          <ProductSection title="Featured products" action="View all products" actionHref="/catalog" products={cards} id="products" />
        </>}
        {!loading && !error && cards.length === 0 && <div className="catalog-feedback">No products match your selection.</div>}
      </main>
      <Footer />
    </>
  )
}
