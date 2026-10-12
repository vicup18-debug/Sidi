import type { Address } from '@/types/address'
import type { Fulfilment } from '@/types/product'

export type CheckoutDraft = { fulfilment: Fulfilment; address: Address; branch: string }

const draftKey = 'sidi-sons-checkout-draft'
const idempotencyKey = 'sidi-sons-checkout-idempotency-key'

export function saveCheckoutDraft(draft: CheckoutDraft) {
  sessionStorage.setItem(draftKey, JSON.stringify(draft))
}

export function loadCheckoutDraft(): CheckoutDraft | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(draftKey) ?? 'null') as CheckoutDraft | null
    if (!value?.address?.id || !['delivery', 'pickup'].includes(value.fulfilment)) return null
    return value
  } catch {
    return null
  }
}

export function checkoutIdempotencyKey() {
  const existing = sessionStorage.getItem(idempotencyKey)
  if (existing) return existing
  const next = `checkout:${crypto.randomUUID()}`
  sessionStorage.setItem(idempotencyKey, next)
  return next
}

export function completeCheckout() {
  sessionStorage.removeItem(idempotencyKey)
  sessionStorage.removeItem(draftKey)
}
