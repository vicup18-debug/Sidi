import { useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'

import { CreateAccountModal } from '@/components/auth/CreateAccountModal'
import { SignInModal } from '@/components/auth/SignInModal'
import { useAuth } from '@/context/useAuth'
import { Header } from './Header'
import { Sidebar } from './Sidebar'

export function StoreLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, loading, logout } = useAuth()
  const [sidebarState, setSidebarState] = useState(() => ({ path: location.pathname, collapsed: location.pathname.startsWith('/product/') }))
  const [authModal, setAuthModal] = useState<'sign-in' | 'create-account' | null>(null)
  const collapsed = sidebarState.path === location.pathname ? sidebarState.collapsed : location.pathname.startsWith('/product/')
  const signedOut = location.pathname === '/signed-out' || (!loading && !user)
  const initials = user ? `${user.first_name[0] ?? ''}${user.last_name[0] ?? ''}`.toUpperCase() : 'AO'

  async function signOut() {
    try { await logout() } finally { navigate('/signed-out') }
  }

  return (
    <div className={`store-shell ${location.pathname === '/cart' ? 'cart-shell' : ''} ${collapsed ? 'sidebar-collapsed' : ''}`}>
      <Sidebar signedOut={signedOut} />
      <Header signedOut={signedOut} userInitials={initials} onSignIn={() => setAuthModal('sign-in')} onLogout={() => void signOut()} onToggleSidebar={() => setSidebarState({ path: location.pathname, collapsed: !collapsed })} />
      <Outlet />
      {authModal === 'sign-in' && <SignInModal onClose={() => setAuthModal(null)} onCreateAccount={() => setAuthModal('create-account')} onSuccess={() => navigate('/')} />}
      {authModal === 'create-account' && <CreateAccountModal onClose={() => setAuthModal(null)} onSignIn={() => setAuthModal('sign-in')} onSuccess={() => navigate('/')} />}
    </div>
  )
}
