import { Modal } from '../ui/Modal'
import * as Dropdown from '@radix-ui/react-dropdown-menu'
import { useState } from 'react'
import { Link, useNavigate, useOutletContext } from 'react-router-dom'
import {
  MoreHorizontal,
  Play,
  Pause,
  Pencil,
  Trash2,
  RefreshCw,
  Plus,
  Monitor as Screen,
} from 'lucide-react'
import { api } from '../../services/api'
import { date, ms, percent } from '../../utils/format'
import { Button, Status, Notice } from '../ui/Core'
import { Editor } from './Editor'
export function MonitorActions({ monitor: m, refresh, detail = false }) {
  const { notify } = useOutletContext()
  const [modal, set] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  const navigate = useNavigate(),
    paused = m.status === 'PAUSED'
  const close = () => {
    set('')
    setError('')
  }
  function done(message, action) {
    notify(message)
    if (detail && action === 'delete') navigate('/monitors', { replace: true })
    else refresh()
  }
  async function run(action) {
    setBusy(true)
    setError('')
    const path = '/monitors/' + m._id
    try {
      if (action === 'delete') await api.delete(path)
      else await api.post(path + '/' + action)
      close()
      done(
        {
          pause: 'Monitoring paused',
          resume: 'Monitoring resumed',
          delete: 'Monitor deleted',
          check: 'Check completed',
        }[action],
        action,
      )
    } catch (e) {
      setError(e.message)
      if (action !== 'delete') set('error')
    } finally {
      setBusy(false)
    }
  }
  const actions = [
    ['Check now', RefreshCw, () => run('check'), paused],
    [paused ? 'Resume' : 'Pause', paused ? Play : Pause, () => run(paused ? 'resume' : 'pause')],
    ['Edit', Pencil, () => set('edit')],
    ['Delete', Trash2, () => set('delete')],
  ]
  return (
    <>
      {detail ? (
        <div className="actions monitor-actions">
          {actions.map(([text, Icon, onClick, disabled]) => (
            <Button
              variant={text === 'Delete' ? 'danger-outline' : ''}
              key={text}
              onClick={onClick}
              disabled={busy || disabled}
            >
              <Icon />
              {text}
            </Button>
          ))}
        </div>
      ) : (
        <Dropdown.Root>
          <Dropdown.Trigger className="icon" disabled={busy} aria-label={'Actions for ' + m.name}>
            <MoreHorizontal />
          </Dropdown.Trigger>
          <Dropdown.Portal>
            <Dropdown.Content align="end" className="dropdown">
              {actions.map(([text, Icon, fn, disabled]) => (
                <Dropdown.Item
                  className={text === 'Delete' ? 'danger-outline' : ''}
                  key={text}
                  disabled={disabled}
                  onSelect={fn}
                >
                  <Icon />
                  {text}
                </Dropdown.Item>
              ))}
            </Dropdown.Content>
          </Dropdown.Portal>
        </Dropdown.Root>
      )}
      {modal === 'edit' && <Editor monitor={m} done={done} close={close} />}
      {modal === 'delete' && (
        <Modal close={close} title="Delete monitor?">
          <p>Checks for {m.name} will stop. Historical reports and incidents will be retained.</p>
          <Notice message={error} />
          <div className="actions">
            <Button data-cancel onClick={close}>
              Cancel
            </Button>
            <Button variant="danger" disabled={busy} onClick={() => run('delete')}>
              Delete monitor
            </Button>
          </div>
        </Modal>
      )}
      {modal === 'error' && (
        <Modal title="Action unavailable" close={close}>
          <Notice message={error} />
        </Modal>
      )}
    </>
  )
}
export function Bars({ results }) {
  if (!results.length) return <small>No checks yet</small>
  const passed = results.filter(Boolean).length
  return (
    <div
      className="bars"
      role="img"
      aria-label={passed + ' of ' + results.length + ' checks passed, oldest first'}
    >
      {results.map((ok, i) => (
        <span title={ok ? 'Passed' : 'Failed'} key={i} className={ok ? 'ok' : 'bad'} />
      ))}
    </div>
  )
}
export function MonitorTable({ rows, refresh, compact = false }) {
  if (!rows.length) return <p className="empty">No matching monitors.</p>
  return (
    <div className="scroller">
      <table className="monitors">
        <thead>
          <tr>
            <th>Monitor</th>
            <th>Status</th>
            <th>HTTP</th>
            <th>Response</th>
            <th>Uptime</th>
            {!compact && <th>Latest checks</th>}
            <th>Last checked</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((m) => (
            <tr key={m._id}>
              <td>
                <Link to={'/monitors/' + m._id}>{m.name}</Link>
                <small title={m.url}>{m.url}</small>
              </td>
              <td data-label="Status">
                <Status value={m.status} />
                {m.lastError && (
                  <small className="failure" title={m.lastError}>
                    Last check failed
                  </small>
                )}
              </td>
              <td data-label="HTTP">{m.lastStatusCode ?? '—'}</td>
              <td data-label="Response">{ms(m.lastResponseTimeMs)}</td>
              <td data-label="Uptime">{percent(m.metrics.uptime)}</td>
              {!compact && (
                <td data-label="Recent checks">
                  <Bars results={m.recent} />
                </td>
              )}
              <td data-label="Last checked">{date(m.lastCheckedAt)}</td>
              <td>
                <MonitorActions monitor={m} refresh={refresh} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
export function Empty({ add }) {
  return (
    <section className="panel empty">
      <Screen />
      <h2>No monitors yet</h2>
      <p>Add an approved website or API to start tracking availability and response times.</p>
      <Button variant="primary" onClick={add}>
        <Plus />
        Add monitor
      </Button>
    </section>
  )
}
