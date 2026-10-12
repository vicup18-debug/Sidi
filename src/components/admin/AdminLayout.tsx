import { Bell, Box, Eye, LayoutGrid, PackageSearch, ShieldCheck, ShoppingCart, Tag, UsersRound } from 'lucide-react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'

import { Brand } from '@/components/layout/Brand'
import { useAuth } from '@/context/useAuth'
import { can } from '@/lib/access'

export function AdminLayout() {
  const { user } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const initials = `${user?.first_name[0] ?? ''}${user?.last_name[0] ?? ''}`.toUpperCase()
  const search = new URLSearchParams(location.search).get('q') ?? ''
  const searchable = location.pathname === '/admin/orders' || location.pathname === '/admin/promotions'

  function updateSearch(value: string) {
    const params = new URLSearchParams(location.search)
    if (value.trim()) params.set('q', value)
    else params.delete('q')
    navigate({ pathname: location.pathname, search: params.toString() }, { replace: true })
  }

  return <div className="admin-shell">
    <aside className="admin-sidebar"><Link className="admin-brand" to="/admin"><Brand /><span>STORE ADMIN</span></Link><div className="admin-branch">Branch<strong>All branches</strong></div><nav><span><LayoutGrid /> Dashboard</span>{can(user,'orders.view')&&<NavLink to="/admin/orders"><ShoppingCart /> Orders</NavLink>}{can(user,'products.view')&&<span><Box /> Products</span>}{can(user,'products.edit')&&<span><PackageSearch /> Inventory</span>}{can(user,'promotions.view')&&<NavLink to="/admin/promotions"><Tag /> Promotions</NavLink>}{can(user,'users.view')&&<span><UsersRound /> Customers</span>}{can(user,'roles.manage')&&<NavLink to="/admin/roles"><ShieldCheck/>Roles & access</NavLink>}</nav><div className="admin-user"><b>{initials}</b><span><strong>{user?.first_name} {user?.last_name}</strong><small>{user?.role==='admin'?'Administrator':user?.custom_roles?.join(', ')||'Staff'}</small></span></div></aside>
    <header className="admin-header">{searchable&&<label><span className="sr-only">Search this admin page</span><input value={search} onChange={event=>updateSearch(event.target.value)} placeholder="Search this admin page" /></label>}<Link to="/"><Eye /> View store</Link><button aria-label="Notifications"><Bell /></button></header>
    <Outlet />
  </div>
}
