import { createContext } from 'react'

import type { Cart, CartItem } from '@/types/cart'

export type CartContextValue = {
  cart: Cart
  loading: boolean
  error: string
  addProduct: (productID: string, quantity?: number) => Promise<void>
  updateQuantity: (item: CartItem, quantity: number) => Promise<void>
  removeItem: (item: CartItem) => Promise<void>
  clearCart: () => Promise<void>
  isPending: (productID: string) => boolean
}

export const CartContext = createContext<CartContextValue | null>(null)
