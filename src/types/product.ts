export type Product = {
  id?: string
  slug?: string
  name: string
  detail: string
  price: string
  oldPrice?: string
  discount?: string
  image: string
  quantity?: number
  outOfStock?: boolean
}

export type Fulfilment = 'delivery' | 'pickup'
