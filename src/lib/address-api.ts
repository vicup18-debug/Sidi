import { apiRequest } from '@/lib/api'
import type { Address } from '@/types/address'

type AddressInput = Omit<Address, 'id'>

function input(address: Address): AddressInput {
  const { id: _id, ...fields } = address
  return fields
}

export const addressApi = {
  list: (signal?: AbortSignal) => apiRequest<{ addresses: Address[] }>('/addresses', { signal }),
  create: (address: Address) => apiRequest<{ address: Address }>('/addresses', {
    method: 'POST', body: JSON.stringify(input(address)),
  }),
  update: (address: Address) => apiRequest<{ address: Address }>(`/addresses/${address.id}`, {
    method: 'PUT', body: JSON.stringify(input(address)),
  }),
  delete: (id: string) => apiRequest<void>(`/addresses/${id}`, { method: 'DELETE' }),
}
