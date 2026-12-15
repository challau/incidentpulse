import { Link } from 'react-router-dom'
import { Status } from '../ui/Core'
import { date, elapsed, label } from '../../utils/format'
export function History({ rows, compact = false }) {
  if (!rows.length) return <p className="empty">No incidents in this view.</p>
  if (compact)
    return rows.map((i) => (
      <Link className="item" key={i._id} to={'/incidents/' + i._id}>
        <div>
          {i.monitorName}
          <small>{date(i.detectedAt)}</small>
        </div>
        <Status value={i.status} />
      </Link>
    ))
  return (
    <div className="scroller">
      <table>
        <thead>
          <tr>
            {[
              'Incident',
              'Monitor',
              'Reason',
              'Severity',
              'Status',
              'Detected',
              'Resolved',
              'Duration',
              'Actions',
            ].map((v) => (
              <th key={v}>{v}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((i) => (
            <tr key={i._id}>
              <td title={i._id}>#{i._id.slice(-7)}</td>
              <td>{i.monitorName}</td>
              <td>{i.errorMessage}</td>
              <td>{label(i.severity)}</td>
              <td>
                <Status value={i.status} />
              </td>
              <td>{date(i.detectedAt)}</td>
              <td>{date(i.resolvedAt)}</td>
              <td>{elapsed(i)}</td>
              <td>
                <Link to={'/incidents/' + i._id}>View</Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
