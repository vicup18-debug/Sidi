import { useCallback, useEffect, useState, type ReactNode } from 'react'

import { listCategories, listProducts } from '@/lib/catalog-api'
import type { CatalogCategory, CatalogProduct } from '@/types/catalog'
import { CatalogContext } from './catalog-context'

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [categories, setCategories] = useState<CatalogCategory[]>([])
  const [products, setProducts] = useState<CatalogProduct[]>([])
  const [totalProducts, setTotalProducts] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  const reload = useCallback(() => {
    setLoading(true)
    setError('')
    setRevision((value) => value + 1)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    Promise.all([listCategories(controller.signal), listProducts({ page: 1, limit: 10 }, controller.signal)])
      .then(([nextCategories, productResponse]) => {
        setCategories(nextCategories)
        setProducts(productResponse.products)
        setTotalProducts(productResponse.pagination.total)
      })
      .catch((requestError: unknown) => {
        if (requestError instanceof DOMException && requestError.name === 'AbortError') return
        setError(requestError instanceof Error ? requestError.message : 'Unable to load the catalog.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [revision])

  return (
    <CatalogContext.Provider value={{ categories, products, totalProducts, loading, error, reload }}>
      {children}
    </CatalogContext.Provider>
  )
}
