import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios'
import Cookies from 'js-cookie'

const API_URL = import.meta.env.VITE_API_URL || '/api/v1'

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true, // For httpOnly cookies
})

// Request interceptor - add auth token
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const accessToken = Cookies.get('access_token')
    if (accessToken && config.headers) {
      config.headers.Authorization = `Bearer ${accessToken}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

// Response interceptor - handle token refresh
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean }

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true

      try {
        const refreshToken = Cookies.get('refresh_token')
        if (!refreshToken) throw new Error('No refresh token')

        const response = await axios.post(
          `${API_URL}/auth/refresh`,
          { refresh_token: refreshToken },
          { withCredentials: true }
        )

        const { access_token, refresh_token } = response.data
        Cookies.set('access_token', access_token, { secure: true, sameSite: 'lax' })
        Cookies.set('refresh_token', refresh_token, { secure: true, sameSite: 'lax' })

        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${access_token}`
        }
        return api(originalRequest)
      } catch {
        // Refresh failed - clear cookies and redirect to login
        Cookies.remove('access_token')
        Cookies.remove('refresh_token')
        window.location.href = '/login'
        return Promise.reject(error)
      }
    }

    return Promise.reject(error)
  }
)

// API functions
export const authApi = {
  register: (data: { email: string; password: string; full_name?: string }) =>
    api.post('/auth/register', data),
  login: (data: { email: string; password: string }) =>
    api.post('/auth/login', data),
  refresh: (refresh_token: string) =>
    api.post('/auth/refresh', { refresh_token }),
  me: () => api.get('/auth/me'),
  updateMe: (data: { full_name?: string; avatar_url?: string }) =>
    api.patch('/auth/me', data),
  createApiKey: (data: { name?: string; expires_days?: number }) =>
    api.post('/auth/api-keys', data),
  listApiKeys: () => api.get('/auth/api-keys'),
  deleteApiKey: (keyId: string) => api.delete(`/auth/api-keys/${keyId}`),
}

export const documentsApi = {
  upload: (file: File, onProgress?: (progress: number) => void) => {
    const formData = new FormData()
    formData.append('file', file)
    return api.post('/documents/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (progressEvent) => {
        if (progressEvent.total && onProgress) {
          onProgress(Math.round((progressEvent.loaded * 100) / progressEvent.total))
        }
      },
    })
  },
  list: (params?: { page?: number; page_size?: number; status?: string }) =>
    api.get('/documents', { params }),
  get: (docId: string) => api.get(`/documents/${docId}`),
  update: (docId: string, data: { title?: string; status?: string; doc_metadata?: Record<string, any> }) =>
    api.patch(`/documents/${docId}`, data),
  delete: (docId: string) => api.delete(`/documents/${docId}`),
  reindex: (docId: string) => api.post(`/documents/${docId}/reindex`),
  download: (docId: string) => api.get(`/documents/${docId}/download`),
}

export const conversationsApi = {
  create: (data: { title: string; document_ids?: string[]; model_config?: Record<string, any> }) =>
    api.post('/conversations', data),
  list: (params?: { page?: number; page_size?: number }) =>
    api.get('/conversations', { params }),
  get: (convId: string) => api.get(`/conversations/${convId}`),
  update: (convId: string, data: { title?: string; document_ids?: string[]; model_config?: Record<string, any> }) =>
    api.patch(`/conversations/${convId}`, data),
  delete: (convId: string) => api.delete(`/conversations/${convId}`),
  messages: (convId: string, params?: { page?: number; page_size?: number }) =>
    api.get(`/conversations/${convId}/messages`, { params }),
}

export const chatApi = {
  send: (data: { message: string; conversation_id?: string; document_ids?: string[]; model_config?: Record<string, any>; stream?: boolean }) =>
    api.post('/chat', data),
  stream: (data: { message: string; conversation_id?: string; document_ids?: string[]; model_config?: Record<string, any> }) => {
    // Returns EventSource for SSE
    const params = new URLSearchParams()
    params.append('message', data.message)
    if (data.conversation_id) params.append('conversation_id', data.conversation_id)
    if (data.document_ids?.length) params.append('document_ids', data.document_ids.join(','))
    if (data.model_config) params.append('model_config', JSON.stringify(data.model_config))

    const accessToken = Cookies.get('access_token')
    const url = `${API_URL}/chat/stream?${params.toString()}`

    return new EventSource(url, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      } as any,
    })
  },
}

export const searchApi = {
  search: (data: { query: string; document_ids?: string[]; top_k?: number; use_reranker?: boolean; use_hybrid?: boolean }) =>
    api.post('/search', data),
}

export const healthApi = {
  check: () => api.get('/health'),
  ready: () => api.get('/health/ready'),
  live: () => api.get('/health/live'),
}