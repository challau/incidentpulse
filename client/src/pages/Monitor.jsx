import { useState } from 'react'
import { useParams, Link, useOutletContext } from 'react-router-dom'
import { useData } from '../hooks/useData'
import { Panel, State, Stats, Status, Updated, Range, Paging } from '../components/ui/Core'
import { MonitorActions, Bars } from '../components/monitors/Table'
import { History } from '../components/incidents/History'
import { Trends } from '../components/charts/Trends'
import { Checks } from '../components/dashboard/Checks'
import { duration, ms, percent, date } from '../utils/format'
export default function Monitor() {
  const { id } = useParams(),
    { notify } = useOutletContext()
  const [range, set] = useState('24h'),
    [page, setPage] = useState(1)
  const path = '/monitors/' + id
  const q = useData(
    path,
    path + '/stats?range=' + range,
    path + '/history?range=' + range + '&page=' + page,
  )
  return (
    <>
      <div className="between">
        <Link to="/monitors">← All monitors</Link>
        <Range
          value={range}
          onChange={(v) => {
            set(v)
            setPage(1)
          }}
        />
      </div>
      <State query={q}>
        {(m, d, h) => (
          <>
            <div className="between">
              <div>
                <h2>{m.name}</h2>
                <p>{m.url}</p>
              </div>
              <Status value={m.status} />
            </div>
            <div className="between">
              <MonitorActions
                monitor={m}
                detail
                done={(text) => {
                  notify(text)
                  if (text !== 'Monitor deleted') q.refresh()
                }}
              />
              <Updated query={q} />
            </div>
            <Panel
              title="Availability history"
              action={<Bars results={h.rows.map((c) => c.success).reverse()} />}
            >
              <div className="inset">
                Every {m.intervalSeconds / 60} min · Last checked {date(m.lastCheckedAt)} · HTTP{' '}
                {m.lastStatusCode ?? 'N/A'} · Expected {m.expectedStatusCode}
                {m.lastError && (
                  <p className="failure">
                    Latest failure — {m.lastError} ({m.consecutiveFailures} consecutive)
                  </p>
                )}
                <small>Bars show this page of checks, oldest first.</small>
              </div>
            </Panel>
            <Stats
              items={[
                ['Current response', ms(m.lastResponseTimeMs)],
                ['Avg. response', ms(d.average)],
                ['Check-based uptime', percent(d.uptime)],
                ['Recorded downtime', duration(d.incident.downtime)],
              ]}
            />
            <Stats
              items={[
                ['Total checks', d.total],
                ['Successful', d.successful],
                ['Failed', d.failed],
                ['Incidents', d.incident.total],
              ]}
            />
            <Trends data={d} range={range} />
            <Panel
              title="Incident history"
              action={<Link to={'/incidents?monitorId=' + id}>Full history →</Link>}
            >
              <History rows={d.recent} />
            </Panel>
            <Panel title="Health checks">
              <Checks rows={h.rows} />
              <Paging set={setPage} data={h} />
            </Panel>
          </>
        )}
      </State>
    </>
  )
}
