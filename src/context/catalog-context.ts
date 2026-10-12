import { createContext } from 'react'

import type { CatalogCategory, CatalogProduct } from '@/types/catalog'

export type CatalogContextValue = {
  categories: CatalogCategory[]
  products: CatalogProduct[]
  totalProducts: number
  loading: boolean
  error: string
  reload: () => void
}

export const CatalogContext = createContext<CatalogContextValue | null>(null)
