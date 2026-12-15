import { useEffect, useState, useReducer } from 'react'
import { api } from '../services/api'
// Fetch related views together and discard late responses after navigation.
export function useData(...paths) {
  const key = JSON.stringify(paths)
  const [revision, refresh] = useReducer((n) => n + 1, 0)
  const [result, setResult] = useState({})
  useEffect(() => {
    let cancelled = false,
      timer
    const controller = new AbortController()
    async function load() {
      try {
        const values = await Promise.all(
          JSON.parse(key).map((p) => api.get(p, { signal: controller.signal })),
        )
        if (!cancelled) setResult({ key, values, time: new Date() })
      } catch (error) {
        if (!cancelled) setResult({ key, error })
      }
      if (!cancelled) timer = setTimeout(load, 20000)
    }
    load()
    return () => {
      cancelled = true
      clearTimeout(timer)
      controller.abort()
    }
  }, [key, revision])
  return { ...(result.key === key ? result : {}), refresh }
}
