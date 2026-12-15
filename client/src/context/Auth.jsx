import { createContext, useState, useContext, useEffect } from 'react'
import { api } from '../services/api'
const Auth = createContext(null)
export const useAuth = () => useContext(Auth)
export function AuthProvider({ children }) {
  const [user, updateUser] = useState(),
    [error, setError] = useState('')
  function setUser(value) {
    updateUser(value)
    setError('')
  }
  useEffect(() => {
    const expired = () => updateUser(null)
    window.addEventListener('expired', expired)
    api
      .get('/auth/me')
      .then((value) => updateUser((current) => (current === undefined ? value : current)))
      .catch((e) => {
        if (e.status !== 401) setError(e.message)
        updateUser((current) => (current === undefined ? null : current))
      })
    return () => window.removeEventListener('expired', expired)
  }, [])
  async function logout() {
    await api.post('/auth/logout')
    setUser(null)
  }
  return <Auth.Provider value={{ user, setUser, error, logout }}>{children}</Auth.Provider>
}
