import { MapPin, X } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'

import type { Address, AddressLabel } from '@/types/address'

const emptyAddress: Address = {
  id: '',
  label: 'Other',
  customLabel: '',
  fullName: '',
  phone: '',
  street: '',
  area: '',
  city: 'Abuja',
  landmark: '',
  isDefault: false,
}

export function AddressModal({ address, onClose, onSave, onDelete }: {
  address?: Address
  onClose: () => void
  onSave: (address: Address) => Promise<void>
  onDelete?: (id: string) => Promise<void>
}) {
  const isEditing = Boolean(address)
  const [form, setForm] = useState<Address>(address ?? emptyAddress)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [onClose])

  function update<K extends keyof Address>(key: K, value: Address[K]) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError('')
    try {
      await onSave(form)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to save this address.')
      setPending(false)
    }
  }

  async function remove() {
    if (!onDelete) return
    setPending(true)
    setError('')
    try {
      await onDelete(form.id)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to delete this address.')
      setPending(false)
    }
  }

  return createPortal(
    <div className="address-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section className="address-modal" role="dialog" aria-modal="true" aria-labelledby="address-modal-title">
        <div className="address-modal-heading">
          <h2 id="address-modal-title">{isEditing ? 'Edit address' : 'Add a new address'}</h2>
          <button type="button" aria-label="Close address form" onClick={onClose}><X /></button>
        </div>

        <form onSubmit={submit}>
          <div className="address-modal-body">
            {!isEditing && (
              <>
                <button className="location-button" type="button"><MapPin /> Use my current location</button>
                <div className="address-divider"><span>or enter it yourself</span></div>
              </>
            )}

            <fieldset className="address-labels">
              <legend>Label this address</legend>
              <div>{(['Home', 'Work', 'Other'] as AddressLabel[]).map((label) => <button className={form.label === label ? 'selected' : ''} type="button" key={label} onClick={() => update('label', label)}>{label}</button>)}</div>
            </fieldset>

            {form.label === 'Other' && (
              <label className="address-field full"><span>Name this address</span><input value={form.customLabel} onChange={(event) => update('customLabel', event.target.value)} placeholder="For example: Emi’s house, Mum’s place" required /></label>
            )}

            <div className="address-form-grid">
              <label className="address-field"><span>Full name</span><input value={form.fullName} onChange={(event) => update('fullName', event.target.value)} placeholder="For example: Ada Okafor" required /></label>
              <label className="address-field"><span>Phone number</span><div className="phone-input"><b>+234</b><input value={form.phone} onChange={(event) => update('phone', event.target.value)} placeholder="803 123 4567" inputMode="tel" required /></div></label>
              <label className="address-field full"><span>Street address</span><input value={form.street} onChange={(event) => update('street', event.target.value)} placeholder="House number and street name" required /></label>
              <label className="address-field"><span>Area</span><select value={form.area} onChange={(event) => update('area', event.target.value)} required><option value="" disabled>Select area</option><option>Wuse 2</option><option>Central Area</option><option>Garki</option><option>Gwarinpa</option><option>Maitama</option></select></label>
              <label className="address-field"><span>City</span><select value={form.city} onChange={(event) => update('city', event.target.value)}><option>Abuja</option><option>Kaduna</option></select></label>
              <label className="address-field full"><span>Nearest landmark (optional)</span><input value={form.landmark} onChange={(event) => update('landmark', event.target.value)} placeholder="For example: opposite Banex Plaza" /></label>
            </div>

            <label className="default-address"><input type="checkbox" checked={form.isDefault} onChange={(event) => update('isDefault', event.target.checked)} /><span>Make this my default address</span></label>

            {error && <p className="checkout-error" role="alert">{error}</p>}
          </div>

          <div className="address-modal-actions">
            {isEditing && onDelete && <button className="delete-address" type="button" disabled={pending} onClick={() => void remove()}>Delete this address</button>}
            <div><button className="cancel-address" type="button" disabled={pending} onClick={onClose}>Cancel</button><button className="save-address" type="submit" disabled={pending}>{pending ? 'Saving…' : isEditing ? 'Save changes' : 'Save address'}</button></div>
          </div>
        </form>
      </section>
    </div>,
    document.body,
  )
}
