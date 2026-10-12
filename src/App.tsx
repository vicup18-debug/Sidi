import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import type { ReactNode } from 'react'

import { StoreLayout } from '@/components/layout/StoreLayout'
import { AdminLayout } from '@/components/admin/AdminLayout'
import { CatalogProvider } from '@/context/CatalogProvider'
import { useAuth } from '@/context/useAuth'
import { can, canAccessAdmin } from '@/lib/access'
import { AccountPage } from '@/pages/AccountPage'
import { CartPage } from '@/pages/CartPage'
import { CatalogPage } from '@/pages/CatalogPage'
import { CheckoutPage } from '@/pages/CheckoutPage'
import { CheckoutReviewPage } from '@/pages/CheckoutReviewPage'
import { HomePage } from '@/pages/HomePage'
import { OrderTrackingPage } from '@/pages/OrderTrackingPage'
import { OrdersPage } from '@/pages/OrdersPage'
import { PaymentCallbackPage } from '@/pages/PaymentCallbackPage'
import { ProductPage } from '@/pages/ProductPage'
import { SignedOutHomePage } from '@/pages/SignedOutHomePage'
import { AdminOrderDetailPage } from '@/pages/admin/AdminOrderDetailPage'
import { AdminOrdersPage } from '@/pages/admin/AdminOrdersPage'
import { AdminPromotionsPage } from '@/pages/admin/AdminPromotionsPage'
import { AdminRolesPage } from '@/pages/admin/AdminRolesPage'

function HomeRoute() {
  const { user, loading } = useAuth()
  if (loading) return <main className="main-content" aria-busy="true" />
  return user ? <HomePage /> : <SignedOutHomePage />
}

function AccountRoute() {
  const { user, loading } = useAuth()
  if (loading) return <main className="account-page" aria-busy="true" />
  return user ? <AccountPage /> : <Navigate replace to="/signed-out" />
}

function AdminRoute() {
  const { user, loading } = useAuth()
  if (loading) return <main className="admin-loading" aria-busy="true">Loading admin…</main>
  if (!canAccessAdmin(user)) return <Navigate replace to="/" />
  return <AdminLayout />
}

function PermissionRoute({permission,children}:{permission:string;children:ReactNode}) {
  const {user,loading}=useAuth()
  if(loading)return <main className="admin-loading" aria-busy="true">Loading admin…</main>
  return can(user,permission)?children:<Navigate replace to="/admin" />
}

function AdminIndex(){const{user}=useAuth();if(can(user,'orders.view'))return <Navigate replace to="orders"/>;if(can(user,'promotions.view'))return <Navigate replace to="promotions"/>;if(can(user,'roles.manage'))return <Navigate replace to="roles"/>;return <Navigate replace to="/"/>}

function App() {
  return (
    <BrowserRouter>
      <CatalogProvider>
        <Routes>
          <Route element={<StoreLayout />}>
            <Route index element={<HomeRoute />} />
            <Route path="signed-out" element={<SignedOutHomePage />} />
            <Route path="cart" element={<CartPage />} />
            <Route path="catalog" element={<CatalogPage />} />
            <Route path="account" element={<AccountRoute />} />
            <Route path="product/:slug" element={<ProductPage />} />
            <Route path="orders" element={<OrdersPage />} />
            <Route path="orders/:id" element={<OrderTrackingPage />} />
            <Route path="order-confirmed" element={<Navigate replace to="/orders" />} />
          </Route>
          <Route path="checkout" element={<CheckoutPage />} />
          <Route path="checkout/review" element={<CheckoutReviewPage />} />
          <Route path="payment/callback" element={<PaymentCallbackPage />} />
          <Route path="admin" element={<AdminRoute />}>
            <Route index element={<AdminIndex />} />
            <Route path="orders" element={<PermissionRoute permission="orders.view"><AdminOrdersPage /></PermissionRoute>} />
            <Route path="orders/:id" element={<PermissionRoute permission="orders.view"><AdminOrderDetailPage /></PermissionRoute>} />
            <Route path="promotions" element={<PermissionRoute permission="promotions.view"><AdminPromotionsPage /></PermissionRoute>} />
            <Route path="roles" element={<PermissionRoute permission="roles.manage"><AdminRolesPage /></PermissionRoute>} />
          </Route>
          <Route path="*" element={<Navigate replace to="/" />} />
        </Routes>
      </CatalogProvider>
    </BrowserRouter>
  )
}

export default App
