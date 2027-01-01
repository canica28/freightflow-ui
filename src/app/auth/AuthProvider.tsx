import { useCallback, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { apiGet, apiPost, clearAuthToken, getAuthToken, setAuthToken } from '../../shared/api'
import type { AuthUser } from '../../shared/types'
import { AuthContext } from './authContext'

interface LoginResponse {
  token: string
  user: AuthUser
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(() => Boolean(getAuthToken()))

  useEffect(() => {
    const token = getAuthToken()
    if (!token) return
    let cancelled = false
    apiGet<AuthUser>('/api/auth/me')
      .then((me) => {
        if (!cancelled) setUser(me)
      })
      .catch(() => {
        clearAuthToken()
        if (!cancelled) setUser(null)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const onUnauthorized = () => {
      clearAuthToken()
      setUser(null)
    }
    window.addEventListener('freightflow:unauthorized', onUnauthorized)
    return () => window.removeEventListener('freightflow:unauthorized', onUnauthorized)
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiPost<LoginResponse>('/api/auth/login', { email, password })
    setAuthToken(res.token)
    setUser(res.user)
  }, [])

  const logout = useCallback(() => {
    clearAuthToken()
    setUser(null)
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAdmin: user?.role === 'ADMIN',
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
