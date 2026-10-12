import { apiRequest } from './api'
import type { LoginInput, RegisterInput, User } from '@/types/auth'

type UserResponse = { user: User }

export const authApi = {
  register: (input: RegisterInput) => apiRequest<UserResponse>('/auth/register', { method: 'POST', body: JSON.stringify(input) }),
  login: (input: LoginInput) => apiRequest<UserResponse>('/auth/login', { method: 'POST', body: JSON.stringify(input) }),
  me: () => apiRequest<UserResponse>('/auth/me'),
  logout: () => apiRequest<void>('/auth/logout', { method: 'POST' }),
  logoutAll: () => apiRequest<void>('/auth/logout-all', { method: 'POST' }),
}
