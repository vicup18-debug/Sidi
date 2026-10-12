import { CircleUserRound, Clock3, CreditCard, MapPin, Truck } from 'lucide-react'
import { Link } from 'react-router-dom'

export function AccountNavigation({ onSignOut }: { onSignOut: () => void }) {
  return (
    <nav className="account-navigation" aria-label="Account sections">
      <a className="active" href="#personal-details"><CircleUserRound /> Personal details</a>
      <a href="#addresses"><MapPin /> Addresses</a>
      <a href="#payment-methods"><CreditCard /> Payment methods</a>
      <a href="#notifications"><Clock3 /> Notifications</a>
      <Link to="/orders"><Truck /> Orders</Link>
      <button type="button" onClick={onSignOut}>Sign out</button>
    </nav>
  )
}
