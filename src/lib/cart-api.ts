import { apiRequest } from '@/lib/api'
import type { Cart, GuestCartEntry } from '@/types/cart'

type CartResponse = { cart: Cart }
export type MergeResponse = { cart: Cart; unavailable_product_ids: string[] }

export const cartApi = {
  get: (signal?: AbortSignal) => apiRequest<CartResponse>('/cart', { signal }),
  add: (productID: string, quantity: number) => apiRequest<CartResponse>('/cart/items', {
    method: 'POST',
    body: JSON.stringify({ product_id: productID, quantity }),
  }),
  update: (itemID: string, quantity: number) => apiRequest<CartResponse>(`/cart/items/${encodeURIComponent(itemID)}`, {
    method: 'PATCH',
    body: JSON.stringify({ quantity }),
  }),
  remove: (itemID: string) => apiRequest<CartResponse>(`/cart/items/${encodeURIComponent(itemID)}`, { method: 'DELETE' }),
  clear: () => apiRequest<void>('/cart', { method: 'DELETE' }),
  merge: (items: GuestCartEntry[]) => apiRequest<MergeResponse>('/cart/merge', {
    method: 'POST',
    body: JSON.stringify({ items }),
  }),
}
