import { useEffect, useState, useReducer } from 'react'
import { useOutletContext } from 'react-router-dom'
import { api } from '../services/api'
// Fetch related views together and discard late responses after navigation.
export function useData(...paths) {
  const { monitorRevision } = useOutletContext()
  const key = JSON.stringify(paths)
  const [revision, refresh] = useReducer((n) => n + 1, 0)
  const [result, setResult] = useState({})
  useEffect(() => {
    let cancelled = false,
      timer
    let controller
    async function load() {
      controller = new AbortController()
      try {
        const values = await Promise.all(
          JSON.parse(key).map((p) => api.get(p, { signal: controller.signal })),
        )
        if (!cancelled) setResult({ key, values, time: new Date() })
      } catch (error) {
        controller.abort()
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
  }, [key, revision, monitorRevision])
  return { ...(result.key === key ? result : {}), refresh }
}
