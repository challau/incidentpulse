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
import { Panel } from '../ui/Core'
import { percent, ms, date } from '../../utils/format'
function Graph({ title, field, color, rows, format, range }) {
  const bars = field === 'incidents',
    Chart = bars ? BarChart : LineChart
  const time = (v) =>
    new Date(v).toLocaleString(
      undefined,
      range === '24h' ? { hour: 'numeric', minute: '2-digit' } : { month: 'short', day: 'numeric' },
    )
  const count = rows.filter((r) => r[field] != null).length
  return (
    <Panel title={title} action={count === 1 && <small>1 sample period</small>}>
      <div className="graph">
        {count === 0 || (bars && !rows.some((v) => v.incidents)) ? (
          <p className="empty">
            {bars ? 'No incidents detected.' : 'No measurements in this range.'}
          </p>
        ) : (
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <Chart data={rows} margin={{ top: 10, right: 20, bottom: 0, left: 0 }}>
              <CartesianGrid stroke="#303035" vertical={false} strokeDasharray="4 5" />
              <XAxis
                stroke="#a1a1aa"
                dataKey="at"
                tickFormatter={time}
                minTickGap={35}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                stroke="#a1a1aa"
                width={45}
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
                domain={field === 'uptime' ? [0, 100] : [0, 'auto']}
              />
              <Tooltip
                labelFormatter={date}
                formatter={(value) => [format(value), title]}
                contentStyle={{ background: '#111114', borderColor: '#38383d', borderRadius: 8 }}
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
    </Panel>
  )
}
export function Trends({ data, range }) {
  const charts = [
    ['Response time (ms)', 'average', '#9395ff', ms],
    ['Check-based uptime (%)', 'uptime', '#34d399', percent],
    ['New incidents', 'incidents', '#f59e0b', Number],
  ]
  return (
    <div className="trends">
      {charts.map(([title, field, color, format]) => (
        <Graph key={field} {...{ title, field, color, format, range }} rows={data.trend} />
      ))}
    </div>
  )
}
