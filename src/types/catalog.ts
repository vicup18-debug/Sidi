export type CatalogCategory = {
  id: string
  parent_id: string | null
  name: string
  slug: string
  description: string
  is_active: boolean
  sort_order: number
  created_at: string
  updated_at: string
}

export type CatalogImage = {
  id: string
  image_url: string
  alt_text: string
  sort_order: number
  created_at: string
}

export type CatalogProduct = {
  id: string
  name: string
  slug: string
  description: string
  status: 'draft' | 'active' | 'archived'
  price_minor: number
  currency: string
  categories: CatalogCategory[]
  images: CatalogImage[]
  created_at: string
  updated_at: string
}
