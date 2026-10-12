import { Clock3, Plus, Truck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'

import { AddressModal } from '@/components/checkout/AddressModal'
import { CheckoutHeader } from '@/components/checkout/CheckoutHeader'
import { CheckoutSummary } from '@/components/checkout/CheckoutSummary'
import { ChoiceRadio } from '@/components/checkout/ChoiceRadio'
import { useAuth } from '@/context/useAuth'
import { addressApi } from '@/lib/address-api'
import { checkoutIdempotencyKey, saveCheckoutDraft } from '@/lib/checkout-session'
import { orderApi } from '@/lib/order-api'
import type { Address } from '@/types/address'
import type { Fulfilment } from '@/types/product'

export function CheckoutPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { user, loading: authLoading } = useAuth()
  const requestedAddressModal = searchParams.get('addressModal')
  const initialMethod = searchParams.get('method') === 'pickup' ? 'pickup' : 'delivery'
  const [fulfilment, setFulfilment] = useState<Fulfilment>(initialMethod)
  const [addresses, setAddresses] = useState<Address[]>([])
  const [selectedAddress, setSelectedAddress] = useState('')
  const [addressModal, setAddressModal] = useState<Address | 'new' | null>(() => {
    if (requestedAddressModal === 'add') return 'new'
    if (requestedAddressModal === 'edit') return 'new'
    return null
  })
  const [branch, setBranch] = useState('wuse')
  const [paymentPending, setPaymentPending] = useState(false)
  const [paymentError, setPaymentError] = useState('')
  const [addressesLoading, setAddressesLoading] = useState(true)

  useEffect(() => {
    if (authLoading) return
    if (!user) return
    const controller = new AbortController()
    let active = true
    void addressApi.list(controller.signal).then(({ addresses: saved }) => {
      if (!active) return
      setAddresses(saved)
      setSelectedAddress((current) => saved.some((item) => item.id === current) ? current : saved.find((item) => item.isDefault)?.id ?? saved[0]?.id ?? '')
      if (requestedAddressModal === 'edit') setAddressModal(saved[0] ?? 'new')
      setPaymentError('')
    }).catch((requestError: unknown) => {
      if (requestError instanceof DOMException && requestError.name === 'AbortError') return
      if (active) setPaymentError(requestError instanceof Error ? requestError.message : 'Unable to load your addresses.')
    }).finally(() => { if (active) setAddressesLoading(false) })
    return () => { active = false; controller.abort() }
  }, [authLoading, requestedAddressModal, user])

  async function saveAddress(address: Address) {
    const response = address.id ? await addressApi.update(address) : await addressApi.create(address)
    const savedAddress = response.address
    setAddresses((current) => {
      const next = current.some((item) => item.id === savedAddress.id)
        ? current.map((item) => item.id === savedAddress.id ? savedAddress : item)
        : [...current, savedAddress]
      return savedAddress.isDefault ? next.map((item) => ({ ...item, isDefault: item.id === savedAddress.id })) : next
    })
    setSelectedAddress(savedAddress.id)
    setAddressModal(null)
  }

  async function deleteAddress(id: string) {
    await addressApi.delete(id)
    const remaining = addresses.filter((item) => item.id !== id)
    const saved = remaining.some((item) => item.isDefault) || remaining.length === 0 ? remaining : remaining.map((item, index) => ({ ...item, isDefault: index === 0 }))
    setAddresses(saved)
    setSelectedAddress((current) => saved.some((item) => item.id === current) ? current : saved.find((item) => item.isDefault)?.id ?? saved[0]?.id ?? '')
    setAddressModal(null)
  }

  async function continueToPayment() {
    const address = addresses.find((item) => item.id === selectedAddress)
    if (!address) {
      setAddressModal('new')
      return
    }
    saveCheckoutDraft({ fulfilment, address, branch })
    if (!user) {
      navigate('/signed-out')
      return
    }
    setPaymentPending(true)
    setPaymentError('')
    try {
      const { order } = await orderApi.place(address, fulfilment, checkoutIdempotencyKey())
      const { payment } = await orderApi.initializePaystack(order.id)
      if (!payment.authorization_url) throw new Error('Paystack did not provide a payment page. Please try again.')
      window.location.assign(payment.authorization_url)
    } catch (requestError) {
      setPaymentError(requestError instanceof Error ? requestError.message : 'Unable to start payment. Please try again.')
      setPaymentPending(false)
    }
  }

  if (!authLoading && !user) return <Navigate replace to="/signed-out" />

  return (
    <div className="checkout-shell">
      <CheckoutHeader step={1} />
      <main className="checkout-main">
        <div className="checkout-form-column">
          <h1>How would you like to get your order?</h1>
          <section className="fulfilment-card">
            <button className={fulfilment === 'delivery' ? 'selected' : ''} onClick={() => setFulfilment('delivery')}><ChoiceRadio selected={fulfilment === 'delivery'} /><span><strong>Delivery</strong><small>Our riders bring it to your door, usually within the hour.</small></span><b>₦1,200</b></button>
            <button className={fulfilment === 'pickup' ? 'selected' : ''} onClick={() => setFulfilment('pickup')}><ChoiceRadio selected={fulfilment === 'pickup'} /><span><strong>Pickup</strong><small>Collect it from a Sidi &amp; Sons branch. Ready in about 30 minutes.</small></span><b>Free</b></button>
          </section>
          {fulfilment === 'delivery' ? (
            <>
              <section className="checkout-selection-card">
                <h2>Delivery address</h2>
                {addressesLoading && <p>Loading your saved addresses…</p>}
                {addresses.map((address) => (
                  <div className={`address-choice ${selectedAddress === address.id ? 'selected' : ''}`} key={address.id}>
                    <button className="address-select" type="button" onClick={() => setSelectedAddress(address.id)}>
                      <ChoiceRadio selected={selectedAddress === address.id} />
                      <span><strong>{address.customLabel || address.label}</strong><small>{address.street}, {address.area}, {address.city}. +234 {address.phone}</small></span>
                    </button>
                    <button className="address-edit" type="button" onClick={() => setAddressModal(address)}>Edit</button>
                  </div>
                ))}
                <button className="add-checkout-option" type="button" onClick={() => setAddressModal('new')}><Plus /> Add a new address</button>
                <div className="checkout-info"><Truck /> 4.2km from the store. Delivery is ₦1,200 and should arrive in about 45 to 60 minutes.</div>
              </section>
              <section className="delivery-note"><label htmlFor="delivery-note">Delivery note (optional)</label><input id="delivery-note" placeholder="For example: call me when you get to the gate" /></section>
            </>
          ) : (
            <section className="checkout-selection-card branch-card">
              <h2>Choose a branch</h2>
              <button className={branch === 'wuse' ? 'selected' : ''} onClick={() => setBranch('wuse')}><ChoiceRadio selected={branch === 'wuse'} /><span><strong>[Branch name], Wuse 2, Abuja</strong><small>1.2km from your address. Open until 8pm.</small></span><b>Closest</b></button>
              <button className={branch === 'garki' ? 'selected' : ''} onClick={() => setBranch('garki')}><ChoiceRadio selected={branch === 'garki'} /><span><strong>[Branch name], Garki, Abuja</strong><small>4.8km from your address. Open until 8pm.</small></span></button>
              <button className={branch === 'gwarinpa' ? 'selected' : ''} onClick={() => setBranch('gwarinpa')}><ChoiceRadio selected={branch === 'gwarinpa'} /><span><strong>[Branch name], Gwarinpa, Abuja</strong><small>9.6km from your address. Open until 9pm.</small></span></button>
              <div className="checkout-info"><Clock3 /> We will text you when your order is packed and ready. Bring your order number.</div>
            </section>
          )}
        </div>
        <CheckoutSummary fulfilment={fulfilment} onContinue={continueToPayment} pending={paymentPending} error={paymentError} />
      </main>
      {addressModal && <AddressModal address={addressModal === 'new' ? undefined : addressModal} onClose={() => setAddressModal(null)} onSave={saveAddress} onDelete={deleteAddress} />}
    </div>
  )
}
