import { House, MapPin, Plus } from 'lucide-react'

import type { Address } from '@/types/address'

export function AddressBook({ addresses, onAdd, onEdit, onDelete, onSetDefault }: { addresses: Address[]; onAdd: () => void; onEdit: (address: Address) => void; onDelete: (id: string) => void; onSetDefault: (id: string) => void }) {
  return (
    <section className="account-card address-book" id="addresses">
      <div className="account-section-heading"><div><h2>Addresses</h2><p>Your default address is used for delivery fees.</p></div><button type="button" onClick={onAdd}><Plus /> Add address</button></div>
      {addresses.length === 0 ? <div className="account-empty-state"><MapPin /><strong>No saved addresses</strong><p>Add an address to use it during checkout.</p></div> : <div className="account-address-grid">
        {addresses.map((address) => (
          <article className={address.isDefault ? 'default' : ''} key={address.id}>
            <div className="account-address-title"><span>{address.label === 'Home' ? <House /> : <MapPin />}</span><strong>{address.customLabel || address.label}</strong>{address.isDefault && <small>Default</small>}</div>
            <p>{address.street}, {address.area}, {address.city}. +234 {address.phone}</p>
            <div><button type="button" onClick={() => onEdit(address)}>Edit</button>{!address.isDefault && <button type="button" onClick={() => onSetDefault(address.id)}>Set as default</button>}<button className="address-delete-link" type="button" onClick={() => onDelete(address.id)}>Delete</button></div>
          </article>
        ))}
      </div>}
    </section>
  )
}
