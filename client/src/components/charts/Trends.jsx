import {
  ResponsiveContainer,
  LineChart,
  BarChart,
  Line,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts'
import { percent, ms, date } from '../../utils/format'
function Graph({ title, field, color, rows, format, range, value, summary }) {
  const bars = field === 'incidents',
    Chart = bars ? BarChart : LineChart
  const time = (v) =>
    new Date(v).toLocaleString(
      undefined,
      range === '24h' ? { hour: 'numeric', minute: '2-digit' } : { month: 'short', day: 'numeric' },
    )
  const count = rows.filter((r) => r[field] != null).length
  return (
    <section className="panel chart">
      <h2>{title}</h2>
      <div className="between">
        <strong>{format(value)}</strong>
        <small>{summary}</small>
      </div>
      <div className="graph">
        {count === 0 || (bars && !rows.some((v) => v.incidents)) ? (
          <p className="empty">
            {bars ? 'No incidents detected.' : 'No measurements in this range.'}
          </p>
        ) : (
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <Chart data={rows} margin={{ top: 10, right: 14, bottom: 0, left: 0 }}>
              <CartesianGrid stroke="var(--line)" vertical={false} strokeDasharray="4 5" />
              <XAxis
                stroke="var(--muted)"
                dataKey="at"
                tickFormatter={time}
                minTickGap={35}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                stroke="var(--muted)"
                width={40}
                tickFormatter={(n) => n.toLocaleString(undefined, { notation: 'compact' })}
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
                domain={field === 'uptime' ? [0, 100] : [0, 'auto']}
              />
              <Tooltip
                cursor={{ stroke: 'var(--border)', fill: 'var(--line)' }}
                labelFormatter={date}
                formatter={(value) => [format(value), title]}
                contentStyle={{
                  background: 'var(--raised)',
                  borderColor: 'var(--border)',
                  borderRadius: 8,
                }}
              />
              {bars ? (
                <Bar dataKey={field} radius={[3, 3, 0, 0]} fill={color} isAnimationActive={false} />
              ) : (
                <Line
                  type="linear"
                  dataKey={field}
                  strokeWidth={2}
                  stroke={color}
                  dot={{ r: 2.5, fill: color }}
                  isAnimationActive={false}
                />
              )}
            </Chart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  )
}
export function Trends({ data, range }) {
  const detections = data.trend.reduce((sum, row) => sum + row.incidents, 0)
  const charts = [
    [
      'Check-based uptime',
      'uptime',
      'var(--mint)',
      percent,
      data.uptime,
      data.total + (data.total === 1 ? ' completed check' : ' completed checks'),
    ],
    [
      'Avg. response',
      'average',
      'var(--blue)',
      ms,
      data.average,
      data.successful + (data.successful === 1 ? ' successful check' : ' successful checks'),
    ],
    [
      'New incidents',
      'incidents',
      'var(--amber)',
      Number,
      detections,
      data.incident.active + ' active',
    ],
  ]
  return (
    <div className="trends">
      {charts.map(([title, field, color, format, value, summary]) => (
        <Graph
          key={field}
          {...{ title, field, color, format, range, value, summary }}
          rows={data.trend}
        />
      ))}
    </div>
  )
}
