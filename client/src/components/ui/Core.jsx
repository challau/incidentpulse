import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight, RefreshCw, Eye, EyeOff, TriangleAlert } from 'lucide-react'
import { cloneElement, useId, useState } from 'react'
import { label } from '../../utils/format'
export function Brand() {
  return (
    <Link to="/" className="brand" aria-label="IncidentPulse">
      <img width="32" height="32" src="/mark.svg" alt="" />
      <span>IncidentPulse</span>
    </Link>
  )
}
export function Button({ variant = '', className = '', ...props }) {
  return <button className={'btn ' + variant + ' ' + className} {...props} />
}
export function Field({ title, error, type = 'text', hint, children, ...props }) {
  const [visible, set] = useState(false)
  const id = useId()
  const describedBy = [hint && id + '-hint', error && id + '-error'].filter(Boolean)
  const attributes = {
    id,
    'aria-invalid': Boolean(error),
    'aria-describedby': describedBy.join(' ') || undefined,
  }
  return (
    <div className="field">
      <label htmlFor={id}>{title}</label>
      {children ? (
        cloneElement(children, attributes)
      ) : (
        <span className="input-wrap">
          <input {...attributes} type={visible ? 'text' : type} {...props} />
          {type === 'password' && (
            <button
              className="icon"
              type="button"
              onClick={() => set(!visible)}
              aria-label={visible ? 'Hide password' : 'Show password'}
            >
              {visible ? <EyeOff /> : <Eye />}
            </button>
          )}
        </span>
      )}
      {hint && <small id={id + '-hint'}>{hint}</small>}
      {error && (
        <small id={id + '-error'} role="alert">
          {error.message}
        </small>
      )}
    </div>
  )
}
export function Status({ value }) {
  return (
    <span className={'status ' + value}>
      <i />
      {label(value)}
    </span>
  )
}
export function Paging({ data, set }) {
  if (data.page > 1 && data.page > data.pages)
    return (
      <div className="paging">
        <Button onClick={() => set(Math.max(1, data.pages))}>Return to available results</Button>
      </div>
    )
  return (
    data.pages > 1 && (
      <div className="paging">
        <Button
          aria-label="Previous page"
          disabled={data.page === 1}
          onClick={() => set(data.page - 1)}
        >
          <ChevronLeft />
        </Button>
        {data.page} / {data.pages}
        <Button
          aria-label="Next page"
          disabled={data.page >= data.pages}
          onClick={() => set(data.page + 1)}
        >
          <ChevronRight />
        </Button>
      </div>
    )
  )
}
export function State({ query, children }) {
  if (query.error)
    return (
      <div className="empty" role="alert">
        <TriangleAlert />
        {query.error.message}
        <Button onClick={query.refresh}>Retry</Button>
      </div>
    )
  if (!query.values)
    return (
      <div className="skeleton" role="status" aria-busy="true">
        <span className="sr-only">Loading…</span>
        <i />
        <i />
        <i />
      </div>
    )
  return children(...query.values)
}
export function Range({ value, onChange }) {
  return (
    <select aria-label="Date range" value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="24h">Last 24 hours</option>
      <option value="7d">Last 7 days</option>
      <option value="30d">Last 30 days</option>
    </select>
  )
}
export function Updated({ query }) {
  return (
    <button className="updated" aria-label="Refresh" title="Refresh" onClick={query.refresh}>
      <RefreshCw size={14} />{' '}
      {query.time
        ? 'Updated ' +
          query.time.toLocaleTimeString(undefined, {
            hour: 'numeric',
            minute: '2-digit',
            second: '2-digit',
          })
        : 'Refresh'}
    </button>
  )
}
export function Panel({ title, action, children, className = '' }) {
  return (
    <section className={'panel ' + className}>
      <div className="between heading">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  )
}
export function Stats({ items }) {
  return (
    <div className="stats">
      {items.map(([key, value, Icon, tone]) => (
        <div key={key}>
          <span>
            {Icon && <Icon className={tone} />}
            {key}
          </span>
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  )
}
export function Notice({ message }) {
  return message ? (
    <p className="notice" role="alert">
      {message}
    </p>
  ) : null
}
