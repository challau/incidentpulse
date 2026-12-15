import axios from 'axios'
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
  headers: { 'X-IncidentPulse': '1' },
  timeout: 40000,
})
api.interceptors.response.use(
  (r) => r.data.data,
  (e) => {
    if (e.response?.status === 401 && !['/auth/login', '/auth/me'].includes(e.config?.url))
      window.dispatchEvent(new Event('expired'))
    const error = new Error(
      e.response?.data?.error?.message || 'API unavailable. Check your connection and retry.',
    )
    error.status = e.response?.status
    return Promise.reject(error)
  },
)
