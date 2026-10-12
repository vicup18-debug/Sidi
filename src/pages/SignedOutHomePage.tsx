import { ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'

import { CreateAccountModal } from '@/components/auth/CreateAccountModal'
import { SignInModal } from '@/components/auth/SignInModal'
import { Footer } from '@/components/layout/Footer'
import { CatalogFeedback } from '@/components/product/CatalogFeedback'
import { ProductSection } from '@/components/product/ProductSection'
import { useCatalog } from '@/context/useCatalog'
import { groceryImage, mugImage } from '@/data/catalog'
import { toProductCard } from '@/lib/catalog-api'

export function SignedOutHomePage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [authModal, setAuthModal] = useState<'sign-in' | 'signup-entry' | 'create-account' | null>(searchParams.get('modal') === 'create-account' ? 'signup-entry' : searchParams.get('modal') === 'sign-in' ? 'sign-in' : null)
  const { categories, products, loading, error, reload } = useCatalog()
  const browsableCategories = categories.filter((category) => category.is_active && category.parent_id)
  const cards = products.map(toProductCard)

  return (
    <>
      <main className="signed-out-home">
        <section className="signed-out-hero">
          <div><small>WELCOME TO SIDI &amp; SONS</small><h1>Everything you need.<br />Under one roof.</h1><p>Food, household, fashion, electronics and more, packed by<br />our team and delivered to your door.</p><div><button onClick={() => setAuthModal('signup-entry')}>Create an account</button><span>10% off your first order</span></div></div>
          <div className="signed-out-hero-image"><img src={groceryImage} alt="Fresh groceries" /></div>
        </section>

        <section className="shop-categories" id="all-categories">
          <div className="section-heading"><h2>Shop by category</h2><a href="#all-categories">All categories <ChevronRight /></a></div>
          <div className="category-card-grid">
            {browsableCategories.slice(0, 8).map((category, index) => {
              const productImage = products.find((product) => product.categories.some((assigned) => assigned.id === category.id))?.images[0]?.image_url
              return <button onClick={() => navigate(`/catalog?category=${encodeURIComponent(category.slug)}`)} key={category.id}><span><img src={productImage ?? (index % 2 === 0 ? groceryImage : mugImage)} alt="" /></span><strong>{category.name}</strong></button>
            })}
          </div>
        </section>

        <CatalogFeedback loading={loading} error={error} onRetry={reload} />
        {!loading && !error && cards.length > 0 && <>
          <ProductSection title="Featured products" action="View all products" actionHref="/catalog" products={cards} id="products" />
        </>}
        {!loading && !error && cards.length === 0 && <div className="catalog-feedback">No products match your selection.</div>}
      </main>
      <Footer />
      {authModal === 'sign-in' && <SignInModal onClose={() => setAuthModal(null)} onCreateAccount={() => setAuthModal('create-account')} onSuccess={() => navigate('/')} />}
      {authModal === 'signup-entry' && <SignInModal intent="create-account" onClose={() => setAuthModal(null)} onCreateAccount={() => setAuthModal('create-account')} />}
      {authModal === 'create-account' && <CreateAccountModal onClose={() => setAuthModal(null)} onSignIn={() => setAuthModal('sign-in')} onSuccess={() => navigate('/')} />}
    </>
  )
}
