import { useOutletContext, useSearchParams } from 'react-router-dom'
import { useData } from '../hooks/useData'
import { Panel, State, Paging, Updated } from '../components/ui/Core'
import { History } from '../components/incidents/History'
import { MonitorTable, Empty } from '../components/monitors/Table'
import { label } from '../utils/format'
export default function Lists({ incidents = false }) {
  const [filters, setFilters] = useSearchParams()
  const { add } = useOutletContext()
  const kind = incidents ? 'incidents' : 'monitors'
  const q = useData('/' + kind + '?' + filters)
  const statuses = incidents
    ? ['ACTIVE', 'OPEN', 'ACKNOWLEDGED', 'RESOLVED']
    : ['PENDING', 'UP', 'DOWN', 'PAUSED']
  function update(key, value) {
    const next = new URLSearchParams(filters)
    if (key !== 'page') next.delete('page')
    if (value) next.set(key, value)
    else next.delete(key)
    setFilters(next, { replace: key === 'search' })
  }
  function field(key) {
    return {
      value: filters.get(key) || '',
      onChange: (e) => update(key, e.target.value),
    }
  }
  return (
    <>
      <div className="toolbar">
        <input
          type="search"
          maxLength={100}
          placeholder={'Search ' + kind}
          aria-label={'Search ' + kind}
          {...field('search')}
        />
        <select aria-label="Status" {...field('status')}>
          <option value="">All statuses</option>
          {statuses.map((v) => (
            <option key={v} value={v}>
              {label(v)}
            </option>
          ))}
        </select>
        {incidents ? (
          <select aria-label="Detection date" {...field('range')}>
            <option value="">All dates</option>
            <option value="24h">Last 24 hours</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
          </select>
        ) : (
          <select aria-label="Sort" {...field('sort')}>
            <option value="">Name A–Z</option>
            <option value="response">Slowest first</option>
            <option value="recent">Recently checked</option>
          </select>
        )}
        {incidents && filters.has('monitorId') && (
          <button className="btn" onClick={() => update('monitorId', '')}>
            Clear monitor filter
          </button>
        )}
        <Updated query={q} />
      </div>
      <State query={q}>
        {(data) =>
          !incidents && !data.total && !filters.get('search') && !filters.get('status') ? (
            <Empty add={add} />
          ) : (
            <Panel
              title={label(kind) + ' (' + data.total + ')'}
              action={!incidents && <small>Check-based uptime · 24h</small>}
            >
              {incidents ? (
                <History rows={data.rows} />
              ) : (
                <MonitorTable rows={data.rows} refresh={q.refresh} />
              )}
              <Paging set={(page) => update('page', page)} data={data} />
            </Panel>
          )
        }
      </State>
    </>
  )
}
