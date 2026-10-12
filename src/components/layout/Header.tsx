import { ChevronDown, MapPin, Menu, Search, ShoppingCart, UserRound } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useCart } from '@/context/useCart'

export function Header({ onToggleSidebar, signedOut = false, userInitials = 'AO', onSignIn, onLogout }: { onToggleSidebar: () => void; signedOut?: boolean; userInitials?: string; onSignIn?: () => void; onLogout?: () => void }) {
  const [profileOpen, setProfileOpen] = useState(false)
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { cart } = useCart()

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const query = new FormData(event.currentTarget).get('query')?.toString().trim() ?? ''
    const params = new URLSearchParams()
    if (query) params.set('q', query)
    navigate({ pathname: '/catalog', search: params.toString() })
  }

  return (
    <header className="topbar" id="top">
      <button className="icon-button menu-button" aria-label="Toggle navigation" onClick={onToggleSidebar}><Menu /></button>
      <form className="search-box" role="search" onSubmit={search}>
        <Search />
        <input aria-label="Search products" defaultValue={searchParams.get('q') ?? ''} key={searchParams.get('q') ?? ''} name="query" placeholder="Search products" />
      </form>
      <button className="delivery-button">
        <span className="delivery-pin"><MapPin /></span>
        <span><small>Deliver to</small><strong>{signedOut ? 'Set your location' : 'Home, Wuse 2'}</strong></span>
        <ChevronDown />
      </button>
      <Link className="cart-button" aria-label={`Shopping cart with ${cart.item_count} items`} to="/cart"><ShoppingCart />{cart.item_count > 0 && <span>{cart.item_count > 99 ? '99+' : cart.item_count}</span>}</Link>
      {signedOut ? <button className="sign-in-button" onClick={onSignIn}><UserRound /> Sign in</button> : <div className="profile-control"><button className="profile-button" onClick={() => setProfileOpen((value) => !value)}>{userInitials}</button><ChevronDown className="profile-chevron" />{profileOpen && <button className="profile-logout" onClick={onLogout}>Sign out</button>}</div>}
    </header>
  )
}
