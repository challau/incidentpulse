import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { useData } from '../hooks/useData'
import { Panel, State, Paging, Updated } from '../components/ui/Core'
import { History } from '../components/incidents/History'
import { MonitorTable, Empty } from '../components/monitors/Table'
import { label } from '../utils/format'
export default function Lists({ incidents = false }) {
  const [page, setPage] = useState(1),
    [filters, set] = useState(() =>
      incidents && new URLSearchParams(location.search).has('monitorId')
        ? { monitorId: new URLSearchParams(location.search).get('monitorId') }
        : {},
    )
  const { add, notify } = useOutletContext()
  const kind = incidents ? 'incidents' : 'monitors'
  const q = useData('/' + kind + '?' + new URLSearchParams({ ...filters, page }))
  const statuses = incidents
    ? ['ACTIVE', 'OPEN', 'ACKNOWLEDGED', 'RESOLVED']
    : ['PENDING', 'UP', 'DOWN', 'PAUSED']
  function field(key) {
    return {
      value: filters[key] || '',
      onChange: (e) => {
        const next = { ...filters, [key]: e.target.value }
        if (!next[key]) delete next[key]
        set(next)
        setPage(1)
      },
    }
  }
  function done(value) {
    notify(value)
    if (value === 'Monitor deleted' && page > 1) setPage(1)
    else q.refresh()
  }
  return (
    <>
      <div className="toolbar">
        <input
          type="search"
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
        {filters.monitorId && <button onClick={() => set({})}>Clear monitor filter</button>}
        <Updated query={q} />
      </div>
      <State query={q}>
        {(data) =>
          !incidents && !data.total && !filters.search && !filters.status ? (
            <Empty add={add} />
          ) : (
            <Panel
              title={label(kind) + ' (' + data.total + ')'}
              action={!incidents && <small>Check-based uptime · 24h</small>}
            >
              {incidents ? (
                <History rows={data.rows} />
              ) : (
                <MonitorTable rows={data.rows} done={done} />
              )}
              <Paging set={setPage} data={data} />
            </Panel>
          )
        }
      </State>
    </>
  )
}
