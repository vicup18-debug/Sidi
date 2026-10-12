import { apiRequest } from '@/lib/api'
import type { CatalogCategory, CatalogProduct } from '@/types/catalog'
import type { Product } from '@/types/product'

type CategoriesResponse = { categories: CatalogCategory[] }
export type Pagination = {
  page: number
  limit: number
  total: number
  total_pages: number
  has_more: boolean
}

export type ProductsResponse = { products: CatalogProduct[]; pagination: Pagination }
type ProductsApiResponse = { products?: CatalogProduct[]; pagination?: Pagination }
type ProductResponse = { product: CatalogProduct }
type ResolveProductsResponse = { products: CatalogProduct[] }

export type ProductListParams = {
  category?: string
  query?: string
  page?: number
  limit?: number
}

export async function listCategories(signal?: AbortSignal) {
  const response = await apiRequest<CategoriesResponse>('/categories', { signal })
  return response.categories
}

export async function listProducts(params: ProductListParams = {}, signal?: AbortSignal) {
  const searchParams = new URLSearchParams()
  if (params.category) searchParams.set('category', params.category)
  if (params.query) searchParams.set('q', params.query)
  if (params.page) searchParams.set('page', String(params.page))
  if (params.limit) searchParams.set('limit', String(params.limit))
  const queryString = searchParams.toString()
  const response = await apiRequest<ProductsApiResponse>(`/products${queryString ? `?${queryString}` : ''}`, { signal })
  const allProducts = response.products ?? []
  if (response.pagination) return { products: allProducts, pagination: response.pagination }

  // Compatibility with backend processes started before product pagination was added.
  // Keep the requested UI limit and disable "Load more" until that process is restarted.
  const page = params.page ?? 1
  const limit = params.limit ?? 20
  const products = page === 1 ? allProducts.slice(0, limit) : []
  return {
    products,
    pagination: {
      page,
      limit,
      total: allProducts.length,
      total_pages: allProducts.length > 0 ? 1 : 0,
      has_more: false,
    },
  }
}

export async function getProduct(slug: string, signal?: AbortSignal) {
  const response = await apiRequest<ProductResponse>(`/products/${encodeURIComponent(slug)}`, { signal })
  return response.product
}

export async function resolveProducts(productIDs: string[], signal?: AbortSignal) {
  const response = await apiRequest<ResolveProductsResponse>('/products/resolve', {
    method: 'POST',
    body: JSON.stringify({ product_ids: productIDs }),
    signal,
  })
  return response.products
}

export function formatPrice(priceMinor: number, currency: string) {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(priceMinor / 100)
}

export function toProductCard(product: CatalogProduct): Product {
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    detail: product.categories[0]?.name ?? 'Sidi & Sons',
    price: formatPrice(product.price_minor, product.currency),
    image: product.images[0]?.image_url ?? '/favicon.svg',
  }
}
