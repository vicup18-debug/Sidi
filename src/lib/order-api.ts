import { apiRequest } from '@/lib/api'
import type { Address } from '@/types/address'
import type { Fulfilment } from '@/types/product'

export type Order = {
  id: string
  order_number: string
  user_id: string
  status: 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled'
  payment_method: 'cash_on_delivery' | 'paystack'
  payment_status: 'unpaid' | 'paid' | 'failed' | 'refunded'
  currency: string
  subtotal_minor: number
  shipping_minor: number
  tax_minor: number
  discount_minor: number
  total_minor: number
  customer_email: string
  customer_first_name: string
  customer_last_name: string
  shipping_address: ShippingAddress
  items: OrderItem[]
  item_count: number
  history: OrderHistory[]
  placed_at: string
  updated_at: string
}

export type ShippingAddress = {
  recipient_name: string
  phone: string
  address_line_1: string
  address_line_2: string
  city: string
  state: string
  postal_code: string
  country_code: string
}

export type OrderItem = {
  id: string
  product_id?: string
  product_name: string
  product_slug: string
  image_url?: string
  quantity: number
  unit_price_minor: number
  line_total_minor: number
  currency: string
  fulfilment_status: 'pending' | 'picked' | 'unavailable'
}

export type OrderHistory = {
  id: string
  previous_status?: string
  new_status: string
  previous_payment_status?: string
  new_payment_status: string
  note: string
  created_at: string
}

export type Payment = {
  id: string
  order_id: string
  order_number: string
  reference: string
  status: 'pending' | 'success' | 'failed'
  amount_minor: number
  currency: string
  authorization_url?: string
  gateway_response?: string
  failure_reason?: string
  order_payment_status: Order['payment_status']
}

function shippingAddress(address: Address) {
  return {
    recipient_name: address.fullName,
    phone: address.phone.startsWith('+') ? address.phone : `+234 ${address.phone}`,
    address_line_1: address.street,
    address_line_2: [address.area, address.landmark].filter(Boolean).join(', '),
    city: address.city,
    state: address.city,
    postal_code: '',
    country_code: 'NG',
  }
}

export const orderApi = {
  list: () => apiRequest<{ orders: Order[] }>('/orders'),
  get: (id: string, signal?: AbortSignal) => apiRequest<{ order: Order }>(`/orders/${id}`, { signal }),
  cancel: (id: string) => apiRequest<{ order: Order }>(`/orders/${id}/cancel`, { method: 'POST' }),
  place: (address: Address, fulfilment: Fulfilment, idempotencyKey: string) => apiRequest<{ order: Order }>('/orders', {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey },
    body: JSON.stringify({ shipping_address: shippingAddress(address), payment_method: 'paystack', fulfilment }),
  }),
  initializePaystack: (orderID: string) => apiRequest<{ payment: Payment }>(`/orders/${orderID}/payments/paystack`, { method: 'POST' }),
  verifyPaystack: (reference: string) => apiRequest<{ payment: Payment }>('/payments/paystack/verify', {
    method: 'POST', body: JSON.stringify({ reference }),
  }),
}
