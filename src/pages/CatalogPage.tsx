import { SlidersHorizontal } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import { Footer } from '@/components/layout/Footer'
import { CatalogFeedback } from '@/components/product/CatalogFeedback'
import { ProductCard } from '@/components/product/ProductCard'
import { useCatalog } from '@/context/useCatalog'
import { listProducts, toProductCard, type Pagination } from '@/lib/catalog-api'
import type { CatalogProduct } from '@/types/catalog'

const pageSize = 20

type CatalogResult = {
  key: string
  products: CatalogProduct[]
  pagination: Pagination | null
  error: string
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Unable to load products.'
}

export function CatalogPage() {
  const { categories } = useCatalog()
  const [searchParams, setSearchParams] = useSearchParams()
  const category = searchParams.get('category') ?? ''
  const query = (searchParams.get('q') ?? '').trim()
  const filterKey = `${category}\u0000${query}`
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState<CatalogResult>({ key: '', products: [], pagination: null, error: '' })
  const [loadingMore, setLoadingMore] = useState(false)
  const [loadMoreError, setLoadMoreError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    listProducts({ category, query, page: 1, limit: pageSize }, controller.signal)
      .then((response) => setResult({ key: filterKey, products: response.products, pagination: response.pagination, error: '' }))
      .catch((requestError: unknown) => {
        if (requestError instanceof DOMException && requestError.name === 'AbortError') return
        setResult({ key: filterKey, products: [], pagination: null, error: errorMessage(requestError) })
      })
    return () => controller.abort()
  }, [category, filterKey, query, revision])

  const loading = result.key !== filterKey
  const currentResult = result.key === filterKey ? result : null
  const selectedCategory = categories.find((item) => item.slug === category)
  const title = query ? `Results for “${query}”` : selectedCategory?.name ?? 'All products'

  function selectCategory(value: string) {
    setLoadMoreError('')
    const next = new URLSearchParams(searchParams)
    if (value) next.set('category', value)
    else next.delete('category')
    setSearchParams(next)
  }

  async function loadMore() {
    if (!currentResult?.pagination?.has_more || loadingMore) return
    setLoadingMore(true)
    setLoadMoreError('')
    try {
      const response = await listProducts({ category, query, page: currentResult.pagination.page + 1, limit: pageSize })
      setResult((current) => current.key === filterKey
        ? { key: filterKey, products: [...current.products, ...response.products], pagination: response.pagination, error: '' }
        : current)
    } catch (requestError) {
      setLoadMoreError(errorMessage(requestError))
    } finally {
      setLoadingMore(false)
    }
  }

  return (
    <>
      <main className="catalog-page">
        <header className="catalog-heading">
          <div><p>STORE CATALOG</p><h1>{title}</h1>{currentResult?.pagination && <span>Showing {currentResult.products.length} of {currentResult.pagination.total} products</span>}</div>
          <div className="catalog-filters">
            <label><SlidersHorizontal /><span>Category</span><select aria-label="Filter by category" value={category} onChange={(event) => selectCategory(event.target.value)}><option value="">All categories</option>{categories.filter((item) => item.is_active).map((item) => <option value={item.slug} key={item.id}>{item.name}</option>)}</select></label>
          </div>
        </header>

        <CatalogFeedback loading={loading} error={currentResult?.error ?? ''} onRetry={() => { setResult((current) => ({ ...current, key: '' })); setRevision((value) => value + 1) }} />
        {!loading && currentResult && !currentResult.error && <>
          {currentResult.products.length > 0
            ? <div className="product-grid catalog-product-grid">{currentResult.products.map((product) => <ProductCard product={toProductCard(product)} key={product.id} />)}</div>
            : <div className="catalog-feedback">No products match these filters.</div>}
          {currentResult.pagination?.has_more && <div className="load-more-wrap"><button disabled={loadingMore} onClick={() => void loadMore()}>{loadingMore ? 'Loading…' : 'Load more products'}</button></div>}
          {loadMoreError && <p className="load-more-error" role="alert">{loadMoreError}</p>}
        </>}
      </main>
      <Footer />
    </>
  )
}
