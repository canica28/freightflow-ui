import { useContext } from 'react'
import { AuthContext } from './authContext'

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    return {
      user: null,
      loading: false,
      isAdmin: false,
      login: async () => {},
      logout: () => {},
    }
  }
  return ctx
}
