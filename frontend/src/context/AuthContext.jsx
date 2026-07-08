import { useEffect, useState, useCallback } from 'react'
import axios from 'axios'
import api, { API_URL, setAuthTokens, getStoredRefreshToken, setLogoutHandler } from '../api/client'
import { AuthContext } from './auth-context'

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  const logout = useCallback(async () => {
    const refresh = getStoredRefreshToken()
    setAuthTokens(null, null)
    setUser(null)
    if (refresh) {
      try { await axios.post(`${API_URL}/auth/logout`, { refresh_token: refresh }) } catch { /* ignore */ }
    }
  }, [])

  useEffect(() => {
    setLogoutHandler(() => setUser(null))
  }, [])

  const applyTokens = useCallback(async (access, refresh) => {
    setAuthTokens(access, refresh)
    const me = await api.get('/auth/me')
    setUser(me.data)
    return me.data
  }, [])

  useEffect(() => {
    async function bootstrap() {
      const refresh = getStoredRefreshToken()
      if (!refresh) { setLoading(false); return }
      try {
        const res = await axios.post(`${API_URL}/auth/refresh`, { refresh_token: refresh })
        await applyTokens(res.data.access_token, res.data.refresh_token)
      } catch {
        setAuthTokens(null, null)
      } finally {
        setLoading(false)
      }
    }
    bootstrap()
  }, [applyTokens])

  async function signup(email, password) {
    const res = await api.post('/auth/signup', { email, password })
    await applyTokens(res.data.access_token, res.data.refresh_token)
    return res.data.user
  }

  async function login(email, password) {
    const res = await api.post('/auth/login', { email, password })
    await applyTokens(res.data.access_token, res.data.refresh_token)
    return res.data.user
  }

  async function loginWithTokens(access, refresh) {
    return applyTokens(access, refresh)
  }

  async function refreshUser() {
    const me = await api.get('/auth/me')
    setUser(me.data)
    return me.data
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, signup, logout, loginWithTokens, refreshUser }}>
      {children}
    </AuthContext.Provider>
  )
}
