import type { User } from '@/types/auth'

export function can(user: User | null | undefined, permission: string) {
  return Boolean(user && (user.role === 'admin' || user.permissions?.includes('*') || user.permissions?.includes(permission)))
}

export function canAccessAdmin(user: User | null | undefined) {
  return Boolean(user && (user.role === 'admin' || (user.permissions?.length ?? 0) > 0))
}
