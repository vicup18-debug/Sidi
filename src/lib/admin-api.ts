import { apiRequest } from '@/lib/api'
import type { Order } from '@/lib/order-api'

export type Promotion = {
  id: string; code: string; discount_type: 'percentage' | 'fixed_amount' | 'free_delivery'; discount_value: number
  minimum_order_minor: number; category_id?: string; category_name?: string; eligibility: 'everyone' | 'first_order'
  total_use_limit: number | null; uses_per_customer: number; usage_count: number; discount_given_minor: number
  starts_at: string; ends_at: string; show_on_home: boolean; is_enabled: boolean; status: 'active' | 'scheduled' | 'expired'; created_at: string
}

export type PromotionInput = {
  code: string; discount_type: Promotion['discount_type']; discount_value: number; minimum_order_minor: number
  category_id: string; eligibility: Promotion['eligibility']; total_use_limit: number | null; uses_per_customer: number
  starts_at: string; ends_at: string; show_on_home: boolean
}
export type Rider = { id:string; name:string; phone:string; status:'available'|'on_delivery'|'off_duty'; deliveries_today:number }
export type DeliveryAssignment = { order_id:string; mode:'in_house'|'third_party'; rider_id?:string; rider_name?:string; rider_phone?:string; partner_name?:string; partner_reference?:string }
export type Permission = { code:string; resource:string; action:string; description:string }
export type CustomRole = { id:string; name:string; description:string; permissions:string[]; user_count:number; created_at:string; updated_at:string }
export type AccessUser = { id:string; email:string; first_name:string; last_name:string; base_role:string; custom_roles:{id:string;name:string}[] }
export type RoleInput = { name:string; description:string; permissions:string[] }

export const adminApi = {
  orders: () => apiRequest<{ orders: Order[] }>('/admin/orders'),
  order: (id: string) => apiRequest<{ order: Order }>(`/admin/orders/${id}`),
  updateOrder: (id: string, status: Order['status']) => apiRequest<{ order: Order }>(`/admin/orders/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status, note: `Order marked ${status} by admin` }) }),
  cancelOrder: (id:string) => apiRequest<{order:Order}>(`/admin/orders/${id}`, {method:'DELETE'}),
  updateOrderItem: (orderId:string, itemId:string, status:'pending'|'picked'|'unavailable') => apiRequest<{ order:Order }>(`/admin/orders/${orderId}/items/${itemId}`, { method:'PATCH', body:JSON.stringify({status}) }),
  promotions: () => apiRequest<{ promotions: Promotion[] }>('/admin/promotions'),
  createPromotion: (input: PromotionInput) => apiRequest<{ promotion: Promotion }>('/admin/promotions', { method: 'POST', body: JSON.stringify(input) }),
  riders: () => apiRequest<{ riders: Rider[] }>('/admin/riders'),
  delivery: (id:string) => apiRequest<{ assignment: DeliveryAssignment | null }>(`/admin/orders/${id}/delivery`),
  assignDelivery: (id:string, input: Record<string,string>) => apiRequest<{ assignment: DeliveryAssignment }>(`/admin/orders/${id}/delivery`, { method:'PUT', body:JSON.stringify(input) }),
  permissions: () => apiRequest<{permissions:Permission[]}>('/admin/permissions'),
  roles: () => apiRequest<{roles:CustomRole[]}>('/admin/roles'),
  createRole: (input:RoleInput) => apiRequest<{role:CustomRole}>('/admin/roles',{method:'POST',body:JSON.stringify(input)}),
  updateRole: (id:string,input:RoleInput) => apiRequest<{role:CustomRole}>(`/admin/roles/${id}`,{method:'PUT',body:JSON.stringify(input)}),
  deleteRole: (id:string) => apiRequest<void>(`/admin/roles/${id}`,{method:'DELETE'}),
  accessUsers: () => apiRequest<{users:AccessUser[]}>('/admin/access/users'),
  assignRoles: (userId:string,roleIds:string[]) => apiRequest<{user:AccessUser}>(`/admin/access/users/${userId}/roles`,{method:'PUT',body:JSON.stringify({role_ids:roleIds})}),
}
