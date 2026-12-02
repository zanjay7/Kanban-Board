import api from './api'
import { User, LoginCredentials, RegisterData, AuthTokens } from '../types/user'

export const authService = {
  async login(credentials: LoginCredentials): Promise<{ user: User; tokens: AuthTokens }> {
    const response = await api.post('/auth/login/', credentials)
    const { user, access, refresh } = response.data
    localStorage.setItem('access_token', access)
    localStorage.setItem('refresh_token', refresh)
    return { user, tokens: { access, refresh } }
  },

  async register(data: RegisterData): Promise<{ user: User; tokens: AuthTokens }> {
    const response = await api.post('/auth/register/', data)
    const { user, access, refresh } = response.data
    localStorage.setItem('access_token', access)
    localStorage.setItem('refresh_token', refresh)
    return { user, tokens: { access, refresh } }
  },

  async logout(): Promise<void> {
    localStorage.removeItem('access_token')
    localStorage.removeItem('refresh_token')
  },

  async getMe(): Promise<User> {
    const response = await api.get('/auth/me/')
    return response.data
  },

  // Alias for AuthContext
  me(): Promise<User> {
    return this.getMe()
  },

  async updateMe(data: Partial<User>): Promise<User> {
    const response = await api.patch('/auth/me/', data)
    return response.data
  },

  getStoredTokens(): AuthTokens | null {
    const access = localStorage.getItem('access_token')
    const refresh = localStorage.getItem('refresh_token')
    if (access && refresh) {
      return { access, refresh }
    }
    return null
  },

  isAuthenticated(): boolean {
    return !!localStorage.getItem('access_token')
  },
}