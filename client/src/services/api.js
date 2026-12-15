import axios from 'axios'
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
  headers: { 'X-IncidentPulse': '1' },
  timeout: 40000,
})
// Ignore authentication failures from requests sent before a session change.
let session = 0
api.interceptors.request.use((config) => {
  config.session = session
  return config
})
api.interceptors.response.use(
  ({ status, data, config }) => {
    if (status !== 204 && (typeof data !== 'object' || !data || !Object.hasOwn(data, 'data')))
      throw new Error('Unexpected API response. Check the API URL and proxy configuration.')
    if (['/auth/login', '/auth/register', '/auth/logout', '/users/password'].includes(config.url))
      session++
    return status === 204 ? undefined : data.data
  },
  (e) => {
    if (
      e.response?.status === 401 &&
      e.config?.session === session &&
      !['/auth/login', '/auth/me'].includes(e.config.url)
    )
      window.dispatchEvent(new Event('expired'))
    const error = new Error(
      e.response?.data?.error?.message || 'API unavailable. Check your connection and retry.',
    )
    error.status = e.response?.status
    return Promise.reject(error)
  },
)
