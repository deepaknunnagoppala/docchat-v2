import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { authApi } from '../utils/api'
import Cookies from 'js-cookie'
import { useRouter } from 'react-router-dom'

interface User {
  id: string
  email: string
  full_name?: string
  avatar_url?: string
  is_active: boolean
  is_superuser: boolean
  created_at: string
  updated_at: string
}

interface AuthState {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
  error: string | null
  login: (email: string, password: string) => Promise<void>
  register: (email: string, password: string, fullName?: string) => Promise<void>
  logout: () => void
  refreshUser: () => Promise<void>
  clearError: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      isAuthenticated: false,
      isLoading: true,
      error: null,

      clearError: () => set({ error: null }),

      login: async (email: string, password: string) => {
        set({ isLoading: true, error: null })
        try {
          const response = await authApi.login({ email, password })
          const { access_token, refresh_token } = response.data
          Cookies.set('access_token', access_token, { secure: true, sameSite: 'lax', expires: 1/96 }) // 15 min
          Cookies.set('refresh_token', refresh_token, { secure: true, sameSite: 'lax', expires: 30 })
          await get().refreshUser()
        } catch (error: any) {
          set({ error: error.response?.data?.detail || 'Login failed' })
          throw error
        } finally {
          set({ isLoading: false })
        }
      },

      register: async (email: string, password: string, fullName?: string) => {
        set({ isLoading: true, error: null })
        try {
          await authApi.register({ email, password, full_name: fullName })
          await get().login(email, password)
        } catch (error: any) {
          set({ error: error.response?.data?.detail || 'Registration failed' })
          throw error
        } finally {
          set({ isLoading: false })
        }
      },

      logout: () => {
        Cookies.remove('access_token')
        Cookies.remove('refresh_token')
        set({ user: null, isAuthenticated: false })
      },

      refreshUser: async () => {
        try {
          const response = await authApi.me()
          set({ user: response.data, isAuthenticated: true, isLoading: false })
        } catch {
          set({ user: null, isAuthenticated: false, isLoading: false })
        }
      },
    }),
    {
      name: 'auth-storage',
      partialize: (state) => ({ user: state.user, isAuthenticated: state.isAuthenticated }),
    }
  )
)

// Initialize auth on app start
export function useAuthInit() {
  const refreshUser = useAuthStore((state) => state.refreshUser)
  const isLoading = useAuthStore((state) => state.isLoading)

  // This runs once on mount via a component
  return { refreshUser, isLoading }
}