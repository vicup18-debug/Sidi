import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'

import { AuthContext, type AuthContextValue } from '@/context/auth-context'
import { authApi } from '@/lib/auth-api'
import { ApiError } from '@/lib/api'
import type { User } from '@/types/auth'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    try {
      const response = await authApi.me()
      setUser(response.user)
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 401) console.error('Unable to restore session', error)
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  // Restoring the server-side session is the initial synchronization with the auth API.
  // oxlint-disable-next-line react/set-state-in-effect
  useEffect(() => { void refresh() }, [refresh])

  const value = useMemo<AuthContextValue>(() => ({
    user,
    loading,
    login: async (input) => {
      const response = await authApi.login(input)
      setUser(response.user)
      return response.user
    },
    register: async (input) => {
      const response = await authApi.register(input)
      setUser(response.user)
      return response.user
    },
    logout: async () => {
      await authApi.logout()
      setUser(null)
    },
    logoutAll: async () => {
      await authApi.logoutAll()
      setUser(null)
    },
    refresh,
  }), [loading, refresh, user])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
