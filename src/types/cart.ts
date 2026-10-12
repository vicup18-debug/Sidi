export type CartProduct = {
  id: string
  name: string
  slug: string
  status: string
  currency: string
  image_url?: string
  image_alt?: string
}

export type CartItem = {
  id: string
  quantity: number
  product: CartProduct
  unit_price_minor: number
  line_total_minor: number
  available: boolean
  created_at: string
  updated_at: string
}

export type CartSubtotal = {
  currency: string
  subtotal_minor: number
}

export type Cart = {
  id?: string
  items: CartItem[]
  item_count: number
  totals: CartSubtotal[]
  updated_at?: string
}

export type GuestCartEntry = {
  product_id: string
  quantity: number
}
