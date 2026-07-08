import axios from 'axios'

export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

const api = axios.create({ baseURL: API_URL })

let accessToken = null
let refreshToken = null
let onLogout = () => {}

export function setAuthTokens(access, refresh) {
  accessToken = access
  refreshToken = refresh
  if (refresh) localStorage.setItem('refresh_token', refresh)
  else localStorage.removeItem('refresh_token')
}

export function getStoredRefreshToken() {
  return localStorage.getItem('refresh_token')
}

export function setLogoutHandler(fn) {
  onLogout = fn
}

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`
  return config
})

let refreshPromise = null

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config
    if (error.response?.status === 401 && !original._retry && refreshToken) {
      original._retry = true
      try {
        if (!refreshPromise) {
          refreshPromise = axios
            .post(`${API_URL}/auth/refresh`, { refresh_token: refreshToken })
            .finally(() => { refreshPromise = null })
        }
        const res = await refreshPromise
        setAuthTokens(res.data.access_token, res.data.refresh_token)
        original.headers.Authorization = `Bearer ${res.data.access_token}`
        return api(original)
      } catch (refreshError) {
        setAuthTokens(null, null)
        onLogout()
        return Promise.reject(refreshError)
      }
    }
    return Promise.reject(error)
  }
)

export default api
