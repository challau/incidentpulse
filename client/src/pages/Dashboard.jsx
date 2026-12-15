import { useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import {
  Monitor,
  ArrowUpCircle,
  ArrowDownCircle,
  PauseCircle,
  Activity,
  Timer,
  TriangleAlert,
} from 'lucide-react'
import { useData } from '../hooks/useData'
import { Panel, State, Stats, Updated, Range, Paging } from '../components/ui/Core'
import { Empty, MonitorTable } from '../components/monitors/Table'
import { History } from '../components/incidents/History'
import { Trends } from '../components/charts/Trends'
import { Checks } from '../components/dashboard/Checks'
import { duration, ms, percent } from '../utils/format'
export default function Dashboard({ analytics = false }) {
  const [range, setRange] = useState('24h'),
    [page, setPage] = useState(1)
  const { add, notify } = useOutletContext()
  const q = useData(
    '/dashboard/stats?range=' + range,
    '/monitors?range=' + range + '&page=' + page + '&limit=' + (analytics ? 10 : 5),
    ...(analytics ? [] : ['/dashboard/activity?range=' + range]),
  )
  const done = (text) => {
    notify(text)
    if (page > 1 && text === 'Monitor deleted') setPage(1)
    else q.refresh()
  }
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
              {!analytics && (
                <Stats
                  items={[
                    ['Total monitors', c.total, Monitor, '#999bff'],
                    ['Online', c.UP, ArrowUpCircle, '#22c55e'],
                    ['Offline', c.DOWN, ArrowDownCircle, '#ef4444'],
                    ['Paused', c.PAUSED, PauseCircle, '#f59e0b'],
                    ['Active incidents', d.incident.active, TriangleAlert, '#f97316'],
                  ]}
                />
              )}
              <Stats
                items={[
                  ['Check-based uptime', percent(d.uptime), Activity, '#34d399'],
                  ['Avg. response', ms(d.average), Timer, '#9799ff'],
                  ...(analytics
                    ? [
                        ['Successful checks', d.successful],
                        ['Failed checks', d.failed],
                        ['Recorded downtime', duration(d.incident.downtime)],
                      ]
                    : [['Completed checks', d.total]]),
                ]}
              />
              <Trends data={d} range={range} />
              <Panel
                title={analytics ? 'Monitor performance' : 'Monitor status'}
                action={<Link to="/monitors">All monitors →</Link>}
              >
                <MonitorTable compact={!analytics} rows={list.rows} done={done} />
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
