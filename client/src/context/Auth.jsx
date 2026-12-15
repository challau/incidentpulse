import { createContext, useState, useContext, useEffect } from 'react'
import { api } from '../services/api'
const Auth = createContext(null)
export const useAuth = () => useContext(Auth)
export function AuthProvider({ children }) {
  const [{ user, error }, setSession] = useState({})
  function setUser(value) {
    setSession({ user: value })
  }
  useEffect(() => {
    const controller = new AbortController()
    const expired = () => setUser(null)
    function initialize(session) {
      if (!controller.signal.aborted)
        setSession((current) => (current.user === undefined ? session : current))
    }
    window.addEventListener('expired', expired)
    api
      .get('/auth/me', { signal: controller.signal })
      .then((user) => initialize({ user }))
      .catch((e) => initialize({ user: null, error: e.status === 401 ? '' : e.message }))
    return () => {
      controller.abort()
      window.removeEventListener('expired', expired)
    }
  }, [])
  async function logout() {
    await api.post('/auth/logout')
    setUser(null)
  }
  return <Auth.Provider value={{ user, setUser, error, logout }}>{children}</Auth.Provider>
}
