export type AddressLabel = 'Home' | 'Work' | 'Other'

export type Address = {
  id: string
  label: AddressLabel
  customLabel: string
  fullName: string
  phone: string
  street: string
  area: string
  city: string
  landmark: string
  isDefault: boolean
}
