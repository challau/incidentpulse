import { useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import {
  Monitor,
  ArrowUpCircle,
  ArrowDownCircle,
  PauseCircle,
  Clock3,
  TriangleAlert,
} from 'lucide-react'
import { useData } from '../hooks/useData'
import { Panel, State, Stats, Updated, Range, Paging } from '../components/ui/Core'
import { Empty, MonitorTable } from '../components/monitors/Table'
import { History } from '../components/incidents/History'
import { Trends } from '../components/charts/Trends'
import { Checks } from '../components/dashboard/Checks'
import { duration } from '../utils/format'
export default function Dashboard({ analytics = false }) {
  const [range, setRange] = useState('24h'),
    [page, setPage] = useState(1)
  const { add } = useOutletContext()
  const q = useData(
    '/dashboard/stats?range=' + range,
    '/monitors?range=' + range + '&page=' + page + '&limit=' + (analytics ? 10 : 5),
    ...(analytics ? [] : ['/dashboard/activity?range=' + range]),
  )
  return (
    <>
      <div className="between">
        <Updated query={q} />
        <Range value={range} onChange={setRange} />
      </div>
      <State query={q}>
        {(d, list, activity) => {
          const c = d.counts
          if (!c.total && !d.total && !d.incident.total) return <Empty add={add} />
          return (
            <>
              {analytics ? (
                <Stats
                  items={[
                    ['Completed checks', d.total, Monitor, 'blue'],
                    ['Successful checks', d.successful, ArrowUpCircle, 'green'],
                    ['Failed checks', d.failed, ArrowDownCircle, 'red'],
                    ['Recorded downtime', duration(d.incident.downtime), Clock3, 'amber'],
                  ]}
                />
              ) : (
                <>
                  <Stats
                    items={[
                      ['Total monitors', c.total, Monitor, 'blue'],
                      ['Online', c.UP, ArrowUpCircle, 'green'],
                      ['Offline', c.DOWN, ArrowDownCircle, 'red'],
                      ['Paused', c.PAUSED, PauseCircle, 'amber'],
                      ['Pending', c.PENDING, Clock3],
                      ['Active incidents', d.incident.active, TriangleAlert, 'red'],
                    ]}
                  />
                  {(c.DOWN > 0 || d.incident.active > 0) && (
                    <div className="outage between" role="status">
                      <span>
                        <TriangleAlert />
                        {c.DOWN} offline · {d.incident.active} active{' '}
                        {d.incident.active === 1 ? 'incident' : 'incidents'}
                      </span>
                      {d.incident.active > 0 ? (
                        <Link to="/incidents?status=ACTIVE">Review incidents →</Link>
                      ) : (
                        <Link to="/monitors?status=DOWN">Review monitors →</Link>
                      )}
                    </div>
                  )}
                </>
              )}
              <Trends data={d} range={range} />
              <Panel
                title={analytics ? 'Monitor performance' : 'Monitor status'}
                action={<Link to="/monitors">All monitors →</Link>}
              >
                <MonitorTable compact={!analytics} rows={list.rows} refresh={q.refresh} />
                {analytics && <Paging data={list} set={setPage} />}
              </Panel>
              {!analytics && (
                <div className="pair">
                  <Panel title="Recent incidents" action={<Link to="/incidents">View all →</Link>}>
                    <History rows={d.recent} compact />
                  </Panel>
                  <Panel title="Recent activity">
                    <Checks rows={activity} />
                  </Panel>
                </div>
              )}
            </>
          )
        }}
      </State>
    </>
  )
}
