import type { Address } from '@/types/address'

export const initialAddresses: Address[] = [
  { id: 'home', label: 'Home', customLabel: '', fullName: 'Ada Okafor', phone: '803 123 4567', street: '14 Aminu Kano Crescent', area: 'Wuse 2', city: 'Abuja', landmark: 'Opposite Banex Plaza', isDefault: true },
  { id: 'office', label: 'Work', customLabel: 'Office', fullName: 'Ada Okafor', phone: '803 123 4567', street: 'Plot 5, Ahmadu Bello Way', area: 'Central Area', city: 'Abuja', landmark: '', isDefault: false },
]
