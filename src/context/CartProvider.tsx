import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'

import { useAuth } from '@/context/useAuth'
import { cartApi, type MergeResponse } from '@/lib/cart-api'
import { resolveProducts } from '@/lib/catalog-api'
import type { CatalogProduct } from '@/types/catalog'
import type { Cart, CartItem, GuestCartEntry } from '@/types/cart'
import { CartContext } from './cart-context'

const guestCartKey = 'sidi-sons-guest-cart'
let activeGuestMerge: Promise<MergeResponse> | null = null

function emptyCart(): Cart {
  return { items: [], item_count: 0, totals: [] }
}

function readGuestCart(): GuestCartEntry[] {
  try {
    const value = JSON.parse(localStorage.getItem(guestCartKey) ?? '[]') as unknown
    if (!Array.isArray(value)) return []
    return value.filter((item): item is GuestCartEntry => {
      if (!item || typeof item !== 'object') return false
      const entry = item as Partial<GuestCartEntry>
      return typeof entry.product_id === 'string' && Number.isInteger(entry.quantity) && Number(entry.quantity) >= 1 && Number(entry.quantity) <= 100
    })
  } catch {
    return []
  }
}

function writeGuestCart(items: GuestCartEntry[]) {
  if (items.length === 0) localStorage.removeItem(guestCartKey)
  else localStorage.setItem(guestCartKey, JSON.stringify(items))
}

function buildGuestCart(products: CatalogProduct[], entries: GuestCartEntry[]): Cart {
  const quantities = new Map(entries.map((entry) => [entry.product_id, entry.quantity]))
  const now = new Date().toISOString()
  const items: CartItem[] = products.map((product) => {
    const quantity = quantities.get(product.id) ?? 1
    return {
      id: `guest-${product.id}`,
      quantity,
      product: {
        id: product.id,
        name: product.name,
        slug: product.slug,
        status: product.status,
        currency: product.currency,
        image_url: product.images[0]?.image_url,
        image_alt: product.images[0]?.alt_text,
      },
      unit_price_minor: product.price_minor,
      line_total_minor: product.price_minor * quantity,
      available: product.status === 'active',
      created_at: now,
      updated_at: now,
    }
  })

  const totals = new Map<string, number>()
  for (const item of items) {
    if (item.available) totals.set(item.product.currency, (totals.get(item.product.currency) ?? 0) + item.line_total_minor)
  }
  return {
    items,
    item_count: items.reduce((total, item) => total + item.quantity, 0),
    totals: [...totals].map(([currency, subtotal_minor]) => ({ currency, subtotal_minor })),
    updated_at: now,
  }
}

async function hydrateGuestCart(entries: GuestCartEntry[], signal?: AbortSignal) {
  if (entries.length === 0) return emptyCart()
  const products = await resolveProducts(entries.map((entry) => entry.product_id), signal)
  const availableIDs = new Set(products.map((product) => product.id))
  const availableEntries = entries.filter((entry) => availableIDs.has(entry.product_id))
  writeGuestCart(availableEntries)
  return buildGuestCart(products, availableEntries)
}

async function mergeStoredGuestCart() {
  const entries = readGuestCart()
  if (entries.length === 0) return null
  if (!activeGuestMerge) {
    activeGuestMerge = cartApi.merge(entries).finally(() => { activeGuestMerge = null })
  }
  const response = await activeGuestMerge
  writeGuestCart([])
  return response
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth()
  const [cart, setCart] = useState<Cart>(emptyCart)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [pendingProducts, setPendingProducts] = useState<Set<string>>(() => new Set())

  useEffect(() => {
    if (authLoading) return
    const controller = new AbortController()
    let cancelled = false

    async function loadCart() {
      try {
        const nextCart = user
          ? (await mergeStoredGuestCart())?.cart ?? (await cartApi.get(controller.signal)).cart
          : await hydrateGuestCart(readGuestCart(), controller.signal)
        if (!cancelled) {
          setCart(nextCart)
          setError('')
        }
      } catch (requestError) {
        if (requestError instanceof DOMException && requestError.name === 'AbortError') return
        if (!cancelled) setError(requestError instanceof Error ? requestError.message : 'Unable to load your cart.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void loadCart()
    return () => {
      cancelled = true
      controller.abort()
    }
  }, [authLoading, user])

  const withPending = useCallback(async (productID: string, operation: () => Promise<void>) => {
    setPendingProducts((current) => new Set(current).add(productID))
    setError('')
    try {
      await operation()
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to update your cart.')
    } finally {
      setPendingProducts((current) => {
        const next = new Set(current)
        next.delete(productID)
        return next
      })
    }
  }, [])

  const addProduct = useCallback(async (productID: string, quantity = 1) => withPending(productID, async () => {
    if (user) {
      setCart((await cartApi.add(productID, quantity)).cart)
      return
    }
    const entries = readGuestCart()
    const existing = entries.find((entry) => entry.product_id === productID)
    if (existing) existing.quantity = Math.min(100, existing.quantity + quantity)
    else entries.push({ product_id: productID, quantity: Math.min(100, quantity) })
    writeGuestCart(entries)
    setCart(await hydrateGuestCart(entries))
  }), [user, withPending])

  const updateQuantity = useCallback(async (item: CartItem, quantity: number) => withPending(item.product.id, async () => {
    if (quantity < 1) {
      if (user) setCart((await cartApi.remove(item.id)).cart)
      else {
        const entries = readGuestCart().filter((entry) => entry.product_id !== item.product.id)
        writeGuestCart(entries)
        setCart(await hydrateGuestCart(entries))
      }
      return
    }
    const nextQuantity = Math.min(100, quantity)
    if (user) setCart((await cartApi.update(item.id, nextQuantity)).cart)
    else {
      const entries = readGuestCart().map((entry) => entry.product_id === item.product.id ? { ...entry, quantity: nextQuantity } : entry)
      writeGuestCart(entries)
      setCart(await hydrateGuestCart(entries))
    }
  }), [user, withPending])

  const removeItem = useCallback(async (item: CartItem) => updateQuantity(item, 0), [updateQuantity])

  const clearCart = useCallback(async () => {
    setError('')
    try {
      if (user) await cartApi.clear()
      else writeGuestCart([])
      setCart(emptyCart())
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to clear your cart.')
    }
  }, [user])

  const value = useMemo(() => ({
    cart,
    loading,
    error,
    addProduct,
    updateQuantity,
    removeItem,
    clearCart,
    isPending: (productID: string) => pendingProducts.has(productID),
  }), [addProduct, cart, clearCart, error, loading, pendingProducts, removeItem, updateQuantity])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}
