import { CircleUserRound, Grid2X2, Heart, Home, Tag, Truck } from 'lucide-react'
import { Link, NavLink, useLocation } from 'react-router-dom'

import { useCatalog } from '@/context/useCatalog'
import { Brand } from './Brand'

const categoryIcons = ['📱', '💻', '🎧', '👕', '👗', '👟', '🍳', '🛋️', '💡', '🧴', '💇', '🌸', '🏋️', '🏕️', '⚽']

export function Sidebar({ signedOut = false }: { signedOut?: boolean }) {
  const location = useLocation()
  const { categories } = useCatalog()
  const browsableCategories = categories.filter((category) => category.is_active && category.parent_id)

  return (
    <aside className="sidebar">
      <Link className="sidebar-logo" to={signedOut ? '/signed-out' : '/'}><Brand /></Link>
      <nav className="side-nav" aria-label="Main navigation">
        <NavLink className={({ isActive }) => `side-link ${isActive ? 'active' : ''}`} end to={signedOut ? '/signed-out' : '/'}><Home /> <span>Home</span></NavLink>
        <Link className="side-link" to="/#deals"><Tag /> <span>Deals</span></Link>
        {!signedOut && <><Link className="side-link" to="/#saved"><Heart /> <span>Saved items</span></Link><Link className={`side-link ${location.pathname.startsWith('/orders') || location.pathname === '/order-confirmed' ? 'active' : ''}`} to="/orders"><Truck /> <span>Orders</span></Link><NavLink className={({ isActive }) => `side-link ${isActive ? 'active' : ''}`} to="/account"><CircleUserRound /> <span>Account</span></NavLink></>}
      </nav>
      <div className="side-divider" />
      <p className="side-title">CATEGORIES</p>
      <nav className="category-nav" aria-label="Product categories">
        {browsableCategories.map((category, index) => (
          <Link to={`/catalog?category=${encodeURIComponent(category.slug)}`} key={category.id}>
            <span className="category-icon">{categoryIcons[index % categoryIcons.length]}</span><span>{category.name}</span>
          </Link>
        ))}
        <Link to="/catalog"><Grid2X2 className="all-icon" /><span>All categories</span></Link>
      </nav>
      <div className="side-legal"><a href="#help">Help</a><a href="#terms">Terms</a><a href="#privacy">Privacy</a></div>
    </aside>
  )
}
