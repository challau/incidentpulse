import { Status } from '../ui/Core'
import { ms, date } from '../../utils/format'
export function Checks({ rows }) {
  if (!rows.length) return <p className="empty">No completed checks yet.</p>
  return rows.map((c) => (
    <div className="item" key={c._id}>
      <div>
        {c.monitorId?.name || c.errorMessage || 'HTTP ' + c.statusCode}
        <small>
          {date(c.checkedAt)} · {ms(c.responseTimeMs)}
        </small>
      </div>
      <Status value={c.success ? 'PASSED' : 'FAILED'} />
    </div>
  ))
}
