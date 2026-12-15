export const ms = (n) => (n == null ? 'N/A' : n + ' ms')
export const percent = (n) => (n == null ? 'N/A' : n.toFixed(2) + '%')
export const date = (v) =>
  v
    ? new Date(v).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        second: '2-digit',
      })
    : '—'
export function duration(n) {
  if (n == null) return 'N/A'
  const seconds = Math.max(0, Math.floor(n / 1000))
  return [
    Math.floor(seconds / 3600) + 'h',
    (Math.floor(seconds / 60) % 60) + 'm',
    (seconds % 60) + 's',
  ]
    .slice(seconds >= 3600 ? 0 : seconds >= 60 ? 1 : 2)
    .join(' ')
}
export const elapsed = (i) => duration(i.durationMs ?? Date.now() - new Date(i.detectedAt))
export const label = (s) => s.charAt(0) + s.slice(1).toLowerCase()
