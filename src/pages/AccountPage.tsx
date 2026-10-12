import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { AccountHero } from '@/components/account/AccountHero'
import { AccountNavigation } from '@/components/account/AccountNavigation'
import { AddressBook } from '@/components/account/AddressBook'
import { NotificationsCard } from '@/components/account/NotificationsCard'
import { PersonalDetailsCard } from '@/components/account/PersonalDetailsCard'
import { SavedCards } from '@/components/account/SavedCards'
import { AddressModal } from '@/components/checkout/AddressModal'
import { useAuth } from '@/context/useAuth'
import { addressApi } from '@/lib/address-api'
import { orderApi } from '@/lib/order-api'
import type { Address } from '@/types/address'

export function AccountPage() {
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const [addresses, setAddresses] = useState<Address[]>([])
  const [orderCount, setOrderCount] = useState<number | null>(null)
  const [addressModal, setAddressModal] = useState<Address | 'new' | null>(null)

  useEffect(() => {
    if (!user) return
    let active = true
    void orderApi.list().then((response) => { if (active) setOrderCount(response.orders.length) }).catch(() => { if (active) setOrderCount(null) })
    void addressApi.list().then((response) => { if (active) setAddresses(response.addresses) }).catch(() => { if (active) setAddresses([]) })
    return () => { active = false }
  }, [user])

  if (!user) return null
  const name = `${user.first_name} ${user.last_name}`
  const email = user.email

  async function saveAddress(address: Address) {
    const response = await (address.id ? addressApi.update(address) : addressApi.create(address))
    const savedAddress = response.address
    setAddresses((current) => {
      const next = current.some((item) => item.id === savedAddress.id) ? current.map((item) => item.id === savedAddress.id ? savedAddress : item) : [...current, savedAddress]
      return savedAddress.isDefault ? next.map((item) => ({ ...item, isDefault: item.id === savedAddress.id })) : next
    })
    setAddressModal(null)
  }

  async function deleteAddress(id: string) {
    await addressApi.delete(id)
    setAddresses((current) => {
      const remaining = current.filter((address) => address.id !== id)
      return remaining.some((address) => address.isDefault) || remaining.length === 0 ? remaining : remaining.map((address, index) => ({ ...address, isDefault: index === 0 }))
    })
    setAddressModal(null)
  }

  async function setDefaultAddress(id: string) {
    const address = addresses.find((item) => item.id === id)
    if (!address) return
    const response = await addressApi.update({ ...address, isDefault: true })
    setAddresses((current) => current.map((item) => ({ ...item, isDefault: item.id === response.address.id })))
  }

  async function signOut() {
    try { await logout() } finally { navigate('/signed-out') }
  }

  return (
    <main className="account-page">
      <AccountHero name={name} email={email} orderCount={orderCount} addressCount={addresses.length} />
      <div className="account-layout">
        <AccountNavigation onSignOut={() => void signOut()} />
        <div className="account-sections">
          <PersonalDetailsCard name={name} email={email} />
          <AddressBook addresses={addresses} onAdd={() => setAddressModal('new')} onEdit={setAddressModal} onDelete={(id) => void deleteAddress(id)} onSetDefault={(id) => void setDefaultAddress(id)} />
          <SavedCards />
          <NotificationsCard userId={user.id} />
        </div>
      </div>
      {addressModal && <AddressModal address={addressModal === 'new' ? undefined : addressModal} onClose={() => setAddressModal(null)} onSave={saveAddress} onDelete={deleteAddress} />}
    </main>
  )
}
