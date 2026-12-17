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
      <table className="incidents">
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
              <td data-label="Monitor">{i.monitorName}</td>
              <td data-label="Reason">{i.errorMessage}</td>
              <td data-label="Severity">{label(i.severity)}</td>
              <td data-label="Status">
                <Status value={i.status} />
              </td>
              <td data-label="Detected">{date(i.detectedAt)}</td>
              <td data-label="Resolved">{date(i.resolvedAt)}</td>
              <td data-label="Duration">{elapsed(i)}</td>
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
